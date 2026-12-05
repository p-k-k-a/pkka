package pl.edu.agh.backend.notifications;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import pl.edu.agh.backend.event.registration.EventRegistration;
import pl.edu.agh.backend.event.registration.EventRegistrationRepository;

/**
 * Reminds people signed up for an event shortly before it starts, by mail and by push, tracked apart:
 *
 * <ul>
 *   <li>The mail goes out once, as soon as the reminder is due, whatever happens to the push. It is marked in a
 *       short transaction and sent after the commit.
 *   <li>A push Expo refused for every device of a person stays due and is tried again on the next sweep, until
 *       the event starts. Each event's pushes run in a transaction of their own, so a slow or unreachable Expo
 *       does not hold one transaction (and its connection) across all of them.
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class EventReminderScheduler {

    private final EventRegistrationRepository eventRegistrationRepository;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;
    private final TransactionTemplate transactionTemplate;

    @Scheduled(cron = "${app.notifications.reminder-cron:0 * * * * *}")
    public void sendDueReminders() {
        transactionTemplate.executeWithoutResult(status -> markMailsAsSent());
        List<UUID> eventsToPush = transactionTemplate.execute(
                status -> byEvent(eventRegistrationRepository.findDueForReminder()).keySet().stream()
                        .toList());
        for (UUID eventId : eventsToPush) {
            transactionTemplate.executeWithoutResult(status -> pushReminders(eventId));
        }
    }

    private void markMailsAsSent() {
        Instant mailedAt = Instant.now();
        byEvent(eventRegistrationRepository.findDueForReminderMail()).forEach((eventId, group) -> {
            group.forEach(registration -> registration.setReminderMailedAt(mailedAt));
            eventPublisher.publishEvent(new RemindersSentEvent(eventId, userIds(group)));
        });
    }

    private void pushReminders(UUID eventId) {
        List<EventRegistration> group =
                byEvent(eventRegistrationRepository.findDueForReminder()).getOrDefault(eventId, List.of());
        if (group.isEmpty()) {
            return;
        }
        Set<UUID> unreached = notificationService.pushReminder(group.getFirst().getEvent(), userIds(group));
        Instant sentAt = Instant.now();
        group.stream()
                .filter(registration ->
                        !unreached.contains(registration.getUser().getId()))
                .forEach(registration -> registration.setReminderSentAt(sentAt));
    }

    private static Map<UUID, List<EventRegistration>> byEvent(List<EventRegistration> registrations) {
        return registrations.stream()
                .collect(Collectors.groupingBy(
                        registration -> registration.getEvent().getId()));
    }

    private static List<UUID> userIds(List<EventRegistration> group) {
        return group.stream()
                .map(registration -> registration.getUser().getId())
                .toList();
    }
}
