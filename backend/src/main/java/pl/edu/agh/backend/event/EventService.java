package pl.edu.agh.backend.event;

import static pl.edu.agh.backend.event.EventSpecifications.*;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.event.dto.EventDetailsResponse;
import pl.edu.agh.backend.event.dto.EventListItemResponse;
import pl.edu.agh.backend.event.registration.EventRegistrationService;
import pl.edu.agh.backend.event.registration.EventRegistrationStatus;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.storage.AdminUploadPurpose;
import pl.edu.agh.backend.storage.StorageService;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EventService {

    private final EventRepository eventRepository;
    private final EventLookup eventLookup;
    private final EventRegistrationService eventRegistrationService;
    private final StorageService storageService;

    public Page<EventListItemResponse> list(
            Caller caller,
            Collection<String> tagNames,
            EventTimeframe timeframe,
            Audience audience,
            Pageable pageable) {
        Set<Audience> visible = EventVisibility.audiencesOf(caller);
        if (audience != null && !visible.contains(audience)) {
            return Page.empty(pageable);
        }
        Set<Audience> audiences = audience == null ? visible : Set.of(audience);
        Specification<Event> spec =
                Specification.allOf(inTimeframe(timeframe), audienceIn(audiences), hasAnyTag(tagNames));

        Page<Event> events = eventRepository.findAll(spec, pageable);
        List<UUID> ids = events.getContent().stream().map(Event::getId).toList();
        Map<UUID, Long> seatsTaken = eventRegistrationService.seatsTakenByEvent(ids);
        Map<UUID, EventRegistrationStatus> ownStatus = eventRegistrationService.ownStatusByEvent(caller, ids);

        return events.map(event -> EventListItemResponse.from(
                event,
                seatsTaken.getOrDefault(event.getId(), 0L),
                ownStatus.get(event.getId()),
                storageService.resolveUrl(event.getCoverImageUrl())));
    }

    public EventDetailsResponse getDetails(String slug, Caller caller) {
        Event event = eventLookup.findVisibleBySlug(slug, caller);
        UUID id = event.getId();
        EventRegistrationStatus registrationStatus =
                eventRegistrationService.findOwnStatus(id, caller).orElse(null);
        return EventDetailsResponse.from(
                event,
                storageService.resolveContent(AdminUploadPurpose.EVENT_IMAGE, event.getFullDescription()),
                eventRegistrationService.seatsTaken(id),
                registrationStatus,
                transmissionUrlFor(event, registrationStatus),
                storageService.resolveUrl(event.getCoverImageUrl()));
    }

    /**
     * The meeting link is for those holding a seat. A hybrid event's limit is the room's, so its
     * waitlist gets the link too; an online event's waitlist would otherwise join a full meeting.
     */
    private String transmissionUrlFor(Event event, EventRegistrationStatus registrationStatus) {
        boolean seated = registrationStatus == EventRegistrationStatus.REGISTERED;
        boolean waitingForTheRoom =
                registrationStatus == EventRegistrationStatus.WAITLISTED && event.getType() == EventType.HYBRID;
        return seated || waitingForTheRoom ? event.getTransmissionUrl() : null;
    }

    private Specification<Event> inTimeframe(EventTimeframe timeframe) {
        Instant now = Instant.now();
        return switch (timeframe == null ? EventTimeframe.UPCOMING : timeframe) {
            case UPCOMING -> endsAfter(now);
            case PAST -> endsBeforeOrEqual(now);
            case ALL -> Specification.unrestricted();
        };
    }
}
