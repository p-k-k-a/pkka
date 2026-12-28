package pl.edu.agh.backend.event;

import static pl.edu.agh.backend.event.EventSpecifications.*;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.event.registration.EventRegistrationService;
import pl.edu.agh.backend.event.tag.Tag;
import pl.edu.agh.backend.event.tag.TagRepository;
import pl.edu.agh.backend.infrastructure.slug.SlugUtils;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.storage.AdminUploadPurpose;
import pl.edu.agh.backend.storage.InvalidFileException;
import pl.edu.agh.backend.storage.StorageService;
import pl.edu.agh.backend.survey.EventSurveyService;
import pl.edu.agh.backend.user.CallerUserService;

@Service
@RequiredArgsConstructor
public class AdminEventService {

    // Static pages that sit next to /events/{slug}, so a slug must never take these names.
    private static final Set<String> ROUTE_SEGMENTS = Set.of("archive", "new");

    /** Length of the {@code cover_image_url} column. */
    private static final int MAX_STORED_COVER_LENGTH = 500;

    private final EventRepository eventRepository;
    private final TagRepository tagRepository;
    private final EventRegistrationService eventRegistrationService;
    private final CallerUserService callerUserService;
    private final ApplicationEventPublisher eventPublisher;
    private final StorageService storageService;
    private final EventSurveyService eventSurveyService;

    @Transactional(readOnly = true)
    public Page<AdminEventSummaryResponse> list(EventTimeframe timeframe, Pageable pageable) {
        Specification<Event> spec = Specification.unrestricted();
        Instant now = Instant.now();
        if (timeframe == EventTimeframe.UPCOMING) {
            spec = spec.and(endsAfter(now));
        } else if (timeframe == EventTimeframe.PAST) {
            spec = spec.and(endsBeforeOrEqual(now));
        }
        return eventRepository
                .findAll(spec, pageable)
                .map(event ->
                        AdminEventSummaryResponse.from(event, storageService.resolveUrl(event.getCoverImageUrl())));
    }

    @Transactional(readOnly = true)
    public AdminEventResponse getBySlug(String slug) {
        return respond(eventRepository.findBySlug(slug).orElseThrow(() -> new EventNotFoundException(slug)));
    }

    @Transactional
    public AdminEventResponse create(Caller caller, EventRequest request) {
        String fullDescription =
                storageService.toStoredContent(AdminUploadPurpose.EVENT_IMAGE, request.fullDescription(), null);
        Event event = Event.builder()
                .author(callerUserService.getOrCreate(caller))
                .slug(SlugUtils.uniqueSlug(
                        request.title(), slug -> ROUTE_SEGMENTS.contains(slug) || eventRepository.existsBySlug(slug)))
                .title(request.title())
                .fullDescription(fullDescription)
                .type(request.type())
                .startsAt(request.startsAt())
                .endsAt(request.endsAt())
                .transmissionUrl(request.transmissionUrl())
                .location(request.location())
                .seatLimit(request.seatLimit())
                .registrationClosesAt(request.registrationClosesAt())
                .audience(request.audience())
                .coverImageUrl(coverImageReference(request, null))
                .reminderLeadTimeMinutes(request.reminderLeadTimeMinutes())
                .tags(new HashSet<>(findOrCreateTags(request.tags())))
                .build();

        Event created = eventRepository.saveAndFlush(event);
        eventSurveyService.sync(created, request.feedbackSurvey(), null);
        eventPublisher.publishEvent(new EventCreatedEvent(created.getId()));
        return respond(created);
    }

    /**
     * Locks the event row like a sign-up does, because a raised seat limit hands seats to the waitlist and
     * that must not interleave with sign-ups and cancellations counting the same seats.
     */
    @Transactional
    public AdminEventResponse update(UUID id, EventRequest request) {
        Event event = eventRepository.findForUpdateById(id).orElseThrow(() -> new EventNotFoundException(id));
        Instant previousEndsAt = event.getEndsAt();
        // Resolved before the event is touched: it can reject the request.
        String fullDescription = storageService.toStoredContent(
                AdminUploadPurpose.EVENT_IMAGE, request.fullDescription(), event.getFullDescription());
        EventScheduleChangedEvent before = EventScheduleChangedEvent.before(event);
        Audience previousAudience = event.getAudience();
        event.setTitle(request.title());
        event.setFullDescription(fullDescription);
        event.setType(request.type());
        event.setStartsAt(request.startsAt());
        event.setEndsAt(request.endsAt());
        event.setTransmissionUrl(request.transmissionUrl());
        event.setLocation(request.location());
        event.setSeatLimit(request.seatLimit());
        event.setRegistrationClosesAt(request.registrationClosesAt());
        event.setAudience(request.audience());
        event.setCoverImageUrl(coverImageReference(request, event.getCoverImageUrl()));
        event.setReminderLeadTimeMinutes(request.reminderLeadTimeMinutes());
        Set<Tag> tags = event.getTags();
        if (tags == null) {
            tags = new HashSet<>();
            event.setTags(tags);
        }
        tags.clear();
        tags.addAll(findOrCreateTags(request.tags()));
        Event saved = eventRepository.saveAndFlush(event);
        if (narrowedToAlumni(previousAudience, saved)) {
            eventRegistrationService.revokeRegistrationsWithoutApprovedApplication(saved);
        }
        eventRegistrationService.fillFreeSeats(saved);
        eventSurveyService.sync(saved, request.feedbackSurvey(), previousEndsAt);
        eventPublisher.publishEvent(new EventUpdatedEvent(saved.getId()));
        if (before.anyChange(saved) && isUpcoming(saved.getStartsAt())) {
            eventPublisher.publishEvent(before);
        }
        return respond(saved);
    }

    @Transactional
    public void delete(UUID id) {
        Event event = findOrThrow(id);
        eventRepository.delete(event);
        eventPublisher.publishEvent(new EventDeletedEvent(id));
        if (isUpcoming(event.getStartsAt())) {
            eventPublisher.publishEvent(
                    new EventCancelledEvent(id, event.getTitle(), event.getSlug(), event.getStartsAt()));
        }
    }

    /**
     * A public event made alumni-only while it is not over: whoever signed up without being an alumn loses the
     * seat they can no longer see. Narrowing to a topic group is left to group events, which decide who may join.
     */
    private static boolean narrowedToAlumni(Audience previous, Event event) {
        return previous == Audience.PUBLIC
                && event.getAudience() == Audience.ALL_ALUMNI
                && event.getEndsAt().isAfter(Instant.now());
    }

    /**
     * Only an event still ahead is worth telling people about. An edit that leaves it in the past is a fix of the
     * record (or a typo in the date), and a mail about it would only confuse.
     */
    private static boolean isUpcoming(Instant startsAt) {
        return startsAt.isAfter(Instant.now());
    }

    private AdminEventResponse respond(Event event) {
        return AdminEventResponse.from(
                event,
                eventRegistrationService.seatsTaken(event.getId()),
                storageService.resolveContent(AdminUploadPurpose.EVENT_IMAGE, event.getFullDescription()),
                storageService.resolveForEditing(event.getCoverImageUrl()),
                eventSurveyService.findForEvent(event.getId()).orElse(null));
    }

    /** External URL as is, or the key of an uploaded cover; a signed URL echoed back from a read is reduced to its key. */
    private String coverImageReference(EventRequest request, String current) {
        String reference =
                storageService.toStoredReference(AdminUploadPurpose.EVENT_COVER, request.coverImageUrl(), current);
        if (reference != null && reference.length() > MAX_STORED_COVER_LENGTH) {
            throw new InvalidFileException("coverImageUrl is too long");
        }
        return reference;
    }

    private Event findOrThrow(UUID id) {
        return eventRepository.findById(id).orElseThrow(() -> new EventNotFoundException(id));
    }

    private Set<Tag> findOrCreateTags(Set<String> names) {
        if (names.isEmpty()) {
            return Set.of();
        }
        names.forEach(name -> tagRepository.insertIfAbsent(UUID.randomUUID(), name));
        return tagRepository.findByNameIn(names);
    }
}
