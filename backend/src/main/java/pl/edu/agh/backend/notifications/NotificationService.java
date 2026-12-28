package pl.edu.agh.backend.notifications;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventCancelledEvent;
import pl.edu.agh.backend.event.EventScheduleChangedEvent;
import pl.edu.agh.backend.event.registration.RegistrationsRevokedEvent;
import pl.edu.agh.backend.notifications.expo.ExpoPushClient;
import pl.edu.agh.backend.notifications.expo.ExpoPushMessage;
import pl.edu.agh.backend.notifications.expo.SendOutcome;
import pl.edu.agh.backend.post.Post;
import pl.edu.agh.backend.survey.Survey;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private static final ZoneId POLAND = ZoneId.of("Europe/Warsaw");
    private static final DateTimeFormatter STARTS_AT = DateTimeFormatter.ofPattern("dd.MM 'o' HH:mm");
    /** The app opens nothing for an empty target; a cancelled event's page no longer exists. */
    private static final String NO_TARGET = "";
    /** Application decisions open the app's profile tab, where the status and any rejection reason are shown. */
    private static final String PROFILE_TARGET = "profile";

    private final DeviceTokenRepository deviceTokenRepository;
    private final ExpoPushClient expoPushClient;
    private final PushTicketRepository pushTicketRepository;

    public void pushAnnouncement(Event event) {
        List<DeviceToken> devices =
                switch (event.getAudience()) {
                    case PUBLIC -> deviceTokenRepository.findAll();
                    case ALL_ALUMNI -> alumniDevices();
                    case SPECIFIC_GROUP -> List.of();
                };
        push(devices, NotificationType.EVENT_ANNOUNCEMENT, "Nowe wydarzenie", event.getTitle(), event.getSlug());
    }

    public void pushPostPublished(Post post) {
        List<DeviceToken> devices =
                switch (post.getAudience()) {
                    case PUBLIC -> deviceTokenRepository.findAll();
                    case ALUMNI -> alumniDevices();
                };
        push(devices, NotificationType.POST_PUBLISHED, "Nowy wpis", post.getTitle(), post.getSlug());
    }

    /** Signed-up users who lost access to the event when its audience was narrowed. */
    public void pushRegistrationsRevoked(RegistrationsRevokedEvent revoked) {
        pushToSignedUp(
                revoked.userIds(),
                NotificationType.EVENT_CANCELLED,
                "Zapis anulowany",
                "„%s” (%s) nie jest już publicznie dostępne, więc Twój zapis został anulowany."
                        .formatted(
                                revoked.title(),
                                STARTS_AT.format(revoked.startsAt().atZone(POLAND))),
                NO_TARGET);
    }

    private List<DeviceToken> alumniDevices() {
        return deviceTokenRepository.findAllForApprovedAlumni();
    }

    public Set<UUID> pushReminder(Event event, Collection<UUID> userIds) {
        String startsAt = STARTS_AT.format(event.getStartsAt().atZone(POLAND));
        List<DeviceToken> devices = deviceTokenRepository.findByUserIdIn(userIds);
        Set<String> refusedTokens = push(
                devices,
                NotificationType.EVENT_REMINDER,
                "Przypomnienie",
                "%s - %s".formatted(event.getTitle(), startsAt),
                event.getSlug());
        Map<UUID, List<DeviceToken>> devicesByUser = devices.stream()
                .collect(Collectors.groupingBy(device -> device.getUser().getId()));
        return devicesByUser.entrySet().stream()
                .filter(entry ->
                        entry.getValue().stream().allMatch(device -> refusedTokens.contains(device.getToken())))
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());
    }

    public void pushPromotion(Event event, UUID userId) {
        String startsAt = STARTS_AT.format(event.getStartsAt().atZone(POLAND));
        push(
                deviceTokenRepository.findByUserIdIn(List.of(userId)),
                NotificationType.REGISTRATION_PROMOTED,
                "Zwolniło się miejsce",
                "Zwolniło się miejsce i masz zapis na wydarzenie „%s”, %s".formatted(event.getTitle(), startsAt),
                event.getSlug());
    }

    /** Names what changed, e.g. "„Warsztaty”: nowy termin 02.12 o 18:00; nowe miejsce: D17, sala 2.41". */
    public void pushScheduleChange(Event event, EventScheduleChangedEvent before, Collection<UUID> userIds) {
        pushToSignedUp(
                userIds,
                NotificationType.EVENT_CHANGED,
                "Zmiana w wydarzeniu",
                "„%s”: %s".formatted(event.getTitle(), String.join("; ", describeChange(event, before))),
                event.getSlug());
    }

    static List<String> describeChange(Event event, EventScheduleChangedEvent before) {
        List<String> changes = new ArrayList<>();
        if (before.timeChanged(event)) {
            changes.add("nowy termin " + STARTS_AT.format(event.getStartsAt().atZone(POLAND)));
        }
        if (before.typeChanged(event)) {
            changes.add("forma: " + EventMailService.typeLabel(event.getType()));
        }
        if (before.locationChanged(event)) {
            changes.add(
                    StringUtils.hasText(event.getLocation())
                            ? "nowe miejsce: " + event.getLocation().strip()
                            : "miejsce do potwierdzenia");
        }
        if (before.transmissionUrlChanged(event)) {
            changes.add(
                    before.transmissionUrlRemoved(event) ? "link do transmisji usunięty" : "nowy link do transmisji");
        }
        return changes;
    }

    public void pushCancellation(EventCancelledEvent cancelled, Collection<UUID> userIds) {
        pushToSignedUp(
                userIds,
                NotificationType.EVENT_CANCELLED,
                "Wydarzenie odwołane",
                "„%s” (%s) zostało odwołane"
                        .formatted(
                                cancelled.title(),
                                STARTS_AT.format(cancelled.startsAt().atZone(POLAND))),
                NO_TARGET);
    }

    public void pushMessage(Event event, String title, String text, Collection<UUID> userIds) {
        pushToSignedUp(
                userIds,
                NotificationType.EVENT_MESSAGE,
                title == null ? event.getTitle() : title,
                text,
                event.getSlug());
    }

    public void pushApplicationApproved(UUID userId) {
        push(
                deviceTokenRepository.findByUserIdIn(List.of(userId)),
                NotificationType.APPLICATION_APPROVED,
                "Wniosek zaakceptowany",
                "Witamy w Klubie! Uzupełnij profil, żeby inni absolwenci mogli Cię znaleźć.",
                PROFILE_TARGET);
    }

    public void pushApplicationRejected(UUID userId) {
        push(
                deviceTokenRepository.findByUserIdIn(List.of(userId)),
                NotificationType.APPLICATION_REJECTED,
                "Wniosek odrzucony",
                "Sprawdź powód w profilu i złóż wniosek ponownie.",
                PROFILE_TARGET);
    }

    /** For a survey after an event, a nudge to rate it; for any other, the news that it is there to fill in. */
    public void pushSurvey(Survey survey, Event event, Collection<UUID> userIds) {
        if (userIds.isEmpty()) {
            return;
        }
        String title = event == null ? "Nowa ankieta" : "Jak było?";
        String body = event == null
                ? "Dostępna jest nowa ankieta „%s”.".formatted(survey.getTitle())
                : "Oceń wydarzenie „%s”, to zajmie chwilę.".formatted(event.getTitle());
        push(
                deviceTokenRepository.findByUserIdIn(userIds),
                NotificationType.SURVEY_OPENED,
                title,
                body,
                survey.getId().toString());
    }

    public void pushToUser(UUID userId, NotificationType type, String title, String body, String target) {
        push(deviceTokenRepository.findByUserIdIn(List.of(userId)), type, title, body, target);
    }

    private void pushToSignedUp(
            Collection<UUID> userIds, NotificationType type, String title, String body, String eventSlug) {
        if (!userIds.isEmpty()) {
            push(deviceTokenRepository.findByUserIdIn(userIds), type, title, body, eventSlug);
        }
    }

    private Set<String> push(
            List<DeviceToken> devices, NotificationType type, String title, String body, String target) {
        if (devices.isEmpty()) {
            return Set.of();
        }
        List<ExpoPushMessage> messages = devices.stream()
                .map(device -> new ExpoPushMessage(
                        device.getToken(),
                        title,
                        body,
                        type.getChannelId(),
                        new NotificationPayload(type, target).toData()))
                .toList();

        SendOutcome outcome = expoPushClient.send(messages);
        Instant sentAt = Instant.now();
        pushTicketRepository.saveAll(outcome.tickets().entrySet().stream()
                .map(ticket -> PushTicket.builder()
                        .ticketId(ticket.getKey())
                        .device(deviceTokenRepository.getReferenceById(ticket.getValue()))
                        .createdAt(sentAt)
                        .build())
                .toList());
        if (!outcome.goneTokens().isEmpty()) {
            // Uninstalled apps: Expo will never deliver to these again, so stop sending to them.
            deviceTokenRepository.deleteByTokenIn(outcome.goneTokens());
        }
        return outcome.refusedTokens();
    }
}
