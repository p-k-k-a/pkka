package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opens the surveys after events that have just ended. A survey only waits on the clock here, so like the event
 * reminders this looks every minute: one query over the scheduled surveys, which is usually empty.
 */
@Component
@RequiredArgsConstructor
public class SurveyActivationScheduler {

    private final SurveyRepository surveyRepository;
    private final SurveyStatusChange surveyStatusChange;
    private final Clock clock;

    @Scheduled(cron = "${app.notifications.survey-cron:30 * * * * *}")
    @Transactional
    public void openSurveysOfEndedEvents() {
        Instant now = Instant.now(clock);
        for (Survey survey : surveyRepository.findScheduledWithEndedEvent(now)) {
            if (!survey.getEndsAt().isAfter(now)) {
                // Its whole window went by while it waited (the event was moved far back): nothing to open.
                survey.setStatus(SurveyStatus.CLOSED);
                continue;
            }
            boolean activated = surveyStatusChange.apply(survey, SurveyStatus.ACTIVE, now);
            surveyStatusChange.announce(activated, survey);
        }
    }
}
