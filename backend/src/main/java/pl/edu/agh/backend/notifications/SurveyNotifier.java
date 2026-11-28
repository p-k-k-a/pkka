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
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

/**
 * Pushes and mails a survey's audience when it becomes ACTIVE, whatever opened it: an admin publishing it, or
 * the end of the event it follows. The survey is claimed first, so reopening it later tells nobody again.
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

    /** No transaction around it: the SMTP calls should not hold a database connection. */
    @Async
    @TransactionalEventListener
    public void onSurveyActivated(SurveyActivatedEvent activated) {
        UUID surveyId = activated.surveyId();
        if (surveyRepository.claimAnnouncement(surveyId, Instant.now(clock)) == 0) {
            return;
        }
        Survey survey = surveyRepository.findById(surveyId).orElse(null);
        if (survey == null) {
            return;
        }
        Event event = survey.getEventId() == null
                ? null
                : eventRepository.findById(survey.getEventId()).orElse(null);
        if (survey.getAudience() == SurveyAudience.EVENT_PARTICIPANTS && event == null) {
            return;
        }
        List<UUID> userIds = recipients(survey);
        if (userIds.isEmpty()) {
            return;
        }
        // Apart from the mail, so a failed push does not cost it.
        try {
            notificationService.pushSurvey(survey, event, userIds);
        } catch (RuntimeException ex) {
            log.warn("Could not push survey {}: {}", surveyId, ex.toString());
        }
        eventMailService.mailSurvey(survey, event, userIds);
    }

    private List<UUID> recipients(Survey survey) {
        return switch (survey.getAudience()) {
            case EVENT_PARTICIPANTS -> surveyRepository.findParticipantIds(survey.getEventId());
            case VERIFIED_ALUMNI -> ids(userRepository.findApprovedAlumni());
            case ALL_USERS -> ids(userRepository.findAll());
        };
    }

    private static List<UUID> ids(List<User> users) {
        return users.stream().map(User::getId).toList();
    }
}
