package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventDeletedEvent;

/**
 * The survey after an event, edited together with the event in its form. It waits as SCHEDULED until the event
 * ends, then opens to the event's participants for {@link #ANSWER_WINDOW}; it is listed with the other surveys and
 * can be managed there too.
 */
@Service
@RequiredArgsConstructor
public class EventSurveyService {

    static final Duration ANSWER_WINDOW = Duration.ofDays(7);
    static final String TITLE_PREFIX = "Ocena wydarzenia: ";

    private final SurveyRepository surveyRepository;
    private final SurveySubmissionRepository surveySubmissionRepository;
    private final SurveyStatusChange surveyStatusChange;
    private final SurveyQuestionEditor surveyQuestionEditor;
    private final Clock clock;

    /**
     * Brings the event's survey in line with the event form, inside the event's own transaction: a request adds
     * the survey or edits its questions, none removes it. The questions can change at any time, as in the survey
     * editor (see {@link SurveyQuestionEditor}), but once someone has answered the survey can no longer be
     * removed. A kept survey moves with the event's end, so its answering window
     * stays as long as it was.
     *
     * @param previousEndsAt the event's end before this save, null for a new event
     */
    @Transactional
    public void sync(Event event, EventFeedbackSurveyRequest request, Instant previousEndsAt) {
        Optional<Survey> existing = surveyRepository.findForUpdateByEventId(event.getId());
        if (existing.isEmpty()) {
            if (request != null) {
                Survey survey = newSurvey(event, request);
                boolean activated = surveyStatusChange.apply(survey, SurveyStatus.ACTIVE, event.getEndsAt());
                surveyStatusChange.announce(activated, surveyRepository.saveAndFlush(survey));
            }
            return;
        }
        Survey survey = existing.get();
        boolean answered = surveySubmissionRepository.existsBySurveyId(survey.getId());
        if (request == null) {
            if (answered) {
                throw new SurveyHasSubmissionsException();
            }
            surveyRepository.delete(survey);
            return;
        }
        surveyQuestionEditor.apply(survey, request.questions());
        if (survey.getTitle().startsWith(TITLE_PREFIX)) {
            // Still the title it was given here, so it follows a renamed event; one the admin changed stays.
            survey.setTitle(TITLE_PREFIX + event.getTitle());
        }
        if (previousEndsAt != null && !previousEndsAt.equals(event.getEndsAt())) {
            survey.setEndsAt(survey.getEndsAt().plus(Duration.between(previousEndsAt, event.getEndsAt())));
        }
        // A moved event can end the wait for it, or bring it back; a closed survey stays as it is.
        boolean activated = false;
        if (survey.getStatus() == SurveyStatus.SCHEDULED || survey.getStatus() == SurveyStatus.ACTIVE) {
            // Moved far back, the shifted deadline could already be over: give the full window again.
            Instant opensAt = opensAt(event);
            if (!survey.getEndsAt().isAfter(opensAt)) {
                survey.setEndsAt(opensAt.plus(ANSWER_WINDOW));
            }
            activated = surveyStatusChange.apply(survey, SurveyStatus.ACTIVE, event.getEndsAt());
        }
        surveyStatusChange.announce(activated, surveyRepository.saveAndFlush(survey));
    }

    @Transactional(readOnly = true)
    public Optional<EventFeedbackSurveyResponse> findForEvent(UUID eventId) {
        return surveyRepository
                .findByEventId(eventId)
                .map(survey -> new EventFeedbackSurveyResponse(
                        survey.getId(),
                        survey.getStatus(),
                        survey.getEndsAt(),
                        Math.toIntExact(surveySubmissionRepository.countBySurveyId(survey.getId())),
                        survey.getQuestions().stream()
                                .map(SurveyQuestionResponse::from)
                                .toList()));
    }

    /**
     * A deleted event takes its survey along while nobody has answered it; an answered one is closed and kept
     * for its results. Runs in the deleting transaction.
     */
    @EventListener
    public void onEventDeleted(EventDeletedEvent deleted) {
        surveyRepository.findForUpdateByEventId(deleted.eventId()).ifPresent(survey -> {
            if (!surveySubmissionRepository.existsBySurveyId(survey.getId())) {
                surveyRepository.delete(survey);
            } else {
                survey.setStatus(SurveyStatus.CLOSED);
            }
        });
    }

    /** When the survey opens: at the event's end, or now for an event that already took place. */
    private Instant opensAt(Event event) {
        Instant now = Instant.now(clock);
        return event.getEndsAt().isAfter(now) ? event.getEndsAt() : now;
    }

    private Survey newSurvey(Event event, EventFeedbackSurveyRequest request) {
        Survey survey = new Survey();
        survey.setTitle(TITLE_PREFIX + event.getTitle());
        survey.setEventId(event.getId());
        survey.setAudience(SurveyAudience.EVENT_PARTICIPANTS);
        survey.setEndsAt(opensAt(event).plus(ANSWER_WINDOW));
        surveyQuestionEditor.apply(survey, request.questions());
        return survey;
    }
}
