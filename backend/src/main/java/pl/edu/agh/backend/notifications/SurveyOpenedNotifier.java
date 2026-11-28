package pl.edu.agh.backend.notifications;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import pl.edu.agh.backend.event.EventRepository;
import pl.edu.agh.backend.survey.Survey;
import pl.edu.agh.backend.survey.SurveyRepository;

/**
 * Tells the participants of an event that its survey has opened, once the event ends. A survey only opens by
 * the clock, so like the reminders this looks for due ones every minute; the survey is marked in the same
 * transaction as the push, and the mail goes out after commit, so nobody hears about it twice.
 */
@Component
@RequiredArgsConstructor
public class SurveyOpenedNotifier {

    private final SurveyRepository surveyRepository;
    private final EventRepository eventRepository;
    private final NotificationService notificationService;
    private final EventMailService eventMailService;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Scheduled(cron = "${app.notifications.survey-cron:30 * * * * *}")
    @Transactional
    public void notifyOpenedSurveys() {
        Instant now = Instant.now(clock);
        for (Survey survey : surveyRepository.findOpenedWithoutNotice(now)) {
            survey.setParticipantsNotifiedAt(now);
            List<UUID> userIds = surveyRepository.findParticipantIds(survey.getEventId());
            if (userIds.isEmpty()) {
                continue;
            }
            eventRepository.findById(survey.getEventId()).ifPresent(event -> {
                notificationService.pushSurveyOpened(event, survey.getId(), userIds);
                eventPublisher.publishEvent(
                        new SurveyOpenedEvent(survey.getId(), event.getId(), survey.getEndsAt(), userIds));
            });
        }
    }

    /** No transaction around it: the SMTP calls should not hold a database connection. */
    @Async
    @TransactionalEventListener
    public void mailOpenedSurvey(SurveyOpenedEvent opened) {
        eventRepository
                .findById(opened.eventId())
                .ifPresent(event -> eventMailService.mailSurveyOpened(
                        event, opened.surveyId(), opened.surveyEndsAt(), opened.userIds()));
    }
}
