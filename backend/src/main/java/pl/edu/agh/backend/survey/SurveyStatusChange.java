package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventRepository;

/**
 * The one place a survey's status is set, so every way of opening a survey ends in the same
 * {@link SurveyActivatedEvent}. A survey after an event can't be open before the event ends: asking to open
 * it then schedules it instead, and {@link SurveyActivationScheduler} opens it at the end.
 */
@Component
@RequiredArgsConstructor
class SurveyStatusChange {

    private final EventRepository eventRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    /** Returns whether the survey has just turned ACTIVE; call {@link #announce} once it is saved. */
    boolean apply(Survey survey, SurveyStatus requested) {
        Instant eventEndsAt = survey.getEventId() == null
                ? null
                : eventRepository
                        .findById(survey.getEventId())
                        .map(Event::getEndsAt)
                        .orElse(null);
        return apply(survey, requested, eventEndsAt);
    }

    /** @param eventEndsAt the end of the survey's event; null for a standalone survey or a deleted event */
    boolean apply(Survey survey, SurveyStatus requested, Instant eventEndsAt) {
        SurveyStatus status = requested;
        boolean opening = requested == SurveyStatus.ACTIVE || requested == SurveyStatus.SCHEDULED;
        if (survey.getEventId() != null && opening) {
            boolean ended = eventEndsAt == null || !eventEndsAt.isAfter(Instant.now(clock));
            status = ended ? SurveyStatus.ACTIVE : SurveyStatus.SCHEDULED;
        } else if (requested == SurveyStatus.SCHEDULED) {
            throw new InvalidSurveyException("Only a survey after an event waits for its event to end");
        }
        boolean activated = status == SurveyStatus.ACTIVE && survey.getStatus() != SurveyStatus.ACTIVE;
        survey.setStatus(status);
        return activated;
    }

    void announce(boolean activated, Survey saved) {
        if (activated) {
            eventPublisher.publishEvent(new SurveyActivatedEvent(saved.getId()));
        }
    }
}
