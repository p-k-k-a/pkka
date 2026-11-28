package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.event.Event;

/**
 * The survey after an event, edited together with the event in its form. It waits as SCHEDULED until the event
 * ends, then opens to the event's participants for {@link #ANSWER_WINDOW}; it is listed with the other surveys and
 * can be managed there too.
 */
@Service
@RequiredArgsConstructor
public class EventSurveyService {

    static final Duration ANSWER_WINDOW = Duration.ofDays(7);

    private final SurveyRepository surveyRepository;
    private final SurveySubmissionRepository surveySubmissionRepository;
    private final SurveyStatusChange surveyStatusChange;
    private final Clock clock;

    /**
     * Brings the event's survey in line with the event form, inside the event's own transaction: a request adds
     * the survey or replaces its questions, none removes it. Once someone has answered, the questions stay and
     * the survey can no longer be removed. A kept survey moves with the event's end, so its answering window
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
        if (!answered) {
            SurveyQuestions.replace(survey, request.questions());
        }
        if (previousEndsAt != null && !previousEndsAt.equals(event.getEndsAt())) {
            survey.setEndsAt(survey.getEndsAt().plus(Duration.between(previousEndsAt, event.getEndsAt())));
        }
        // A moved event can end the wait for it, or bring it back; a draft or a closed survey stays as it is.
        boolean activated = false;
        if (survey.getStatus() == SurveyStatus.SCHEDULED || survey.getStatus() == SurveyStatus.ACTIVE) {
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

    private Survey newSurvey(Event event, EventFeedbackSurveyRequest request) {
        Survey survey = new Survey();
        survey.setTitle("Ocena wydarzenia: " + event.getTitle());
        survey.setEventId(event.getId());
        survey.setAudience(SurveyAudience.EVENT_PARTICIPANTS);
        // An event added after it took place still gets the full window, counted from now.
        Instant now = Instant.now(clock);
        Instant opensAt = event.getEndsAt().isAfter(now) ? event.getEndsAt() : now;
        survey.setEndsAt(opensAt.plus(ANSWER_WINDOW));
        SurveyQuestions.replace(survey, request.questions());
        return survey;
    }
}
