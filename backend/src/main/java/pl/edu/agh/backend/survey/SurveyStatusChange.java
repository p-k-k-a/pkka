package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * The one place a survey's status is set, so every way of opening a survey ends in the same
 * {@link SurveyActivatedEvent}. A survey after an event can't be open before the event ends: asking to open
 * it then schedules it instead, and {@link SurveyActivationScheduler} opens it at the end.
 */
@Component
@RequiredArgsConstructor
class SurveyStatusChange {

    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    /**
     * Returns whether the survey has just turned ACTIVE; call {@link #announce} once it is saved.
     *
     * @param eventEndsAt the end of the survey's event; null for a standalone survey, and for one whose event
     *     was deleted, which can no longer be opened
     */
    boolean apply(Survey survey, SurveyStatus requested, Instant eventEndsAt) {
        SurveyStatus status = requested;
        boolean opening = requested == SurveyStatus.ACTIVE || requested == SurveyStatus.SCHEDULED;
        if (survey.getEventId() != null && opening) {
            if (eventEndsAt == null) {
                throw new InvalidSurveyException("The event of this survey was deleted, so it can't be opened");
            }
            status = eventEndsAt.isAfter(Instant.now(clock)) ? SurveyStatus.SCHEDULED : SurveyStatus.ACTIVE;
        } else if (requested == SurveyStatus.SCHEDULED) {
            throw new InvalidSurveyException("Only a survey after an event waits for its event to end");
        }
        // A survey not saved yet opens now, whatever its status starts as.
        boolean activated =
                status == SurveyStatus.ACTIVE && (survey.getId() == null || survey.getStatus() != SurveyStatus.ACTIVE);
        survey.setStatus(status);
        return activated;
    }

    void announce(boolean activated, Survey saved) {
        if (activated) {
            eventPublisher.publishEvent(new SurveyActivatedEvent(saved.getId()));
        }
    }
}
