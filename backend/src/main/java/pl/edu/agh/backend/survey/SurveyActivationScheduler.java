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
        for (Survey survey : surveyRepository.findScheduledWithEndedEvent(Instant.now(clock))) {
            boolean activated = surveyStatusChange.apply(survey, SurveyStatus.ACTIVE, null);
            surveyStatusChange.announce(activated, survey);
        }
    }
}
