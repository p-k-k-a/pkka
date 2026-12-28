package pl.edu.agh.backend.notifications;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventRepository;
import pl.edu.agh.backend.survey.Survey;
import pl.edu.agh.backend.survey.SurveyActivatedEvent;
import pl.edu.agh.backend.survey.SurveyAudience;
import pl.edu.agh.backend.survey.SurveyRepository;
import pl.edu.agh.backend.survey.SurveyStatus;
import pl.edu.agh.backend.user.UserRepository;

/**
 * Pushes and mails a survey's audience when it becomes ACTIVE, whatever opened it: an admin publishing it, or
 * the end of the event it follows. The survey is claimed before anyone is told, so reopening it later tells nobody
 * again; a failed announcement gives the claim back.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SurveyNotifier {

    private final SurveyRepository surveyRepository;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final EventMailService eventMailService;
    private final Clock clock;

    /**
     * No transaction around it: the SMTP calls should not hold a database connection. A survey closed or expired
     * again by the time this runs is not announced, and stays unclaimed, so opening it later still tells people.
     */
    @Async
    @TransactionalEventListener
    public void onSurveyActivated(SurveyActivatedEvent activated) {
        UUID surveyId = activated.surveyId();
        Instant now = Instant.now(clock);
        Survey survey = surveyRepository.findById(surveyId).orElse(null);
        if (survey == null
                || survey.getStatus() != SurveyStatus.ACTIVE
                || !survey.getEndsAt().isAfter(now)) {
            return;
        }
        Event event = survey.getEventId() == null
                ? null
                : eventRepository.findById(survey.getEventId()).orElse(null);
        if (survey.getAudience() == SurveyAudience.EVENT_PARTICIPANTS && event == null) {
            return;
        }
        if (surveyRepository.claimAnnouncement(surveyId, now) == 0) {
            return;
        }
        try {
            announce(survey, event);
        } catch (RuntimeException ex) {
            // Nobody was told, or not everyone: let the next opening of the survey try again.
            surveyRepository.releaseAnnouncement(surveyId);
            log.error("Could not announce survey {}", surveyId, ex);
        }
    }

    private void announce(Survey survey, Event event) {
        List<UUID> userIds = recipients(survey);
        if (userIds.isEmpty()) {
            return;
        }
        // Apart from the mail, so a failed push does not cost it.
        try {
            notificationService.pushSurvey(survey, event, userIds);
        } catch (RuntimeException ex) {
            log.warn("Could not push survey {}: {}", survey.getId(), ex.toString());
        }
        eventMailService.mailSurvey(survey, event, userIds);
    }

    private List<UUID> recipients(Survey survey) {
        return switch (survey.getAudience()) {
            case EVENT_PARTICIPANTS -> surveyRepository.findParticipantIds(survey.getEventId());
            case VERIFIED_ALUMNI -> userRepository.findApprovedAlumniIds();
            case ALL_USERS -> userRepository.findAllIds();
        };
    }
}
