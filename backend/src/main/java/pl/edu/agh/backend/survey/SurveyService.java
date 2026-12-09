package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.user.CallerUserService;
import pl.edu.agh.backend.user.User;

@Service
@RequiredArgsConstructor
public class SurveyService {

    private final SurveyRepository surveyRepository;
    private final SurveySubmissionRepository surveySubmissionRepository;
    private final CallerUserService callerUserService;
    private final Clock clock;

    @Transactional(readOnly = true)
    public Page<SurveyListItemResponse> listActive(Pageable pageable) {
        return surveyRepository
                .findAllByStatusAndEndsAtAfterOrderByEndsAtAsc(SurveyStatus.ACTIVE, Instant.now(clock), pageable)
                .map(SurveyListItemResponse::from);
    }

    @Transactional(readOnly = true)
    public SurveyResponse getActive(UUID id) {
        Survey survey = surveyRepository.findById(id).orElseThrow(SurveyNotFoundException::new);
        ensureActive(survey);
        return SurveyResponse.from(survey);
    }

    /**
     * Checking for an existing submission and inserting is a check-then-act, so it opens by
     * locking the survey row (mirrors {@code EventRegistrationService.register}); this also
     * serializes submission against an admin edit or delete (see {@code AdminSurveyService}), which
     * lock the same row, so the answers are checked against the questions as they will be saved.
     */
    @Transactional
    public SubmitSurveyResponse submit(UUID surveyId, Caller caller, SubmitSurveyRequest request) {
        Survey survey = surveyRepository.findForUpdateById(surveyId).orElseThrow(SurveyNotFoundException::new);
        ensureActive(survey);
        User user = callerUserService.getOrCreate(caller);
        if (surveySubmissionRepository.existsBySurveyIdAndUserId(surveyId, user.getId())) {
            throw new SurveyAlreadySubmittedException();
        }

        Map<UUID, SurveyQuestion> questionsById =
                survey.getQuestions().stream().collect(Collectors.toMap(SurveyQuestion::getId, Function.identity()));

        SurveySubmission submission = new SurveySubmission();
        submission.setSurvey(survey);
        submission.setUser(user);
        submission.setSubmittedAt(Instant.now(clock));

        Set<UUID> answeredQuestionIds = new HashSet<>();
        for (SubmitSurveyRequest.AnswerInput answerInput : request.answers()) {
            SurveyQuestion question = questionsById.get(answerInput.questionId());
            if (question == null) {
                throw new InvalidSurveyAnswerException("Unknown question id: " + answerInput.questionId());
            }
            if (!answeredQuestionIds.add(question.getId())) {
                throw new InvalidSurveyAnswerException("Duplicate answer for question: " + question.getId());
            }
            String normalizedValue = validateAndNormalizeAnswer(question, answerInput.value());
            SurveyAnswer answer = new SurveyAnswer();
            answer.setSubmission(submission);
            answer.setSurvey(survey);
            answer.setQuestion(question);
            answer.setValue(normalizedValue);
            submission.getAnswers().add(answer);
        }
        for (SurveyQuestion question : survey.getQuestions()) {
            if (question.isRequired() && !answeredQuestionIds.contains(question.getId())) {
                throw new InvalidSurveyAnswerException("Required question not answered: " + question.getId());
            }
        }
        if (submission.getAnswers().isEmpty()) {
            throw new InvalidSurveyAnswerException("A submission has to answer at least one question");
        }

        try {
            SurveySubmission saved = surveySubmissionRepository.saveAndFlush(submission);
            return new SubmitSurveyResponse(saved.getId(), surveyId, saved.getSubmittedAt());
        } catch (DataIntegrityViolationException ex) {
            if (isDuplicateSurveySubmission(ex)) {
                throw new SurveyAlreadySubmittedException();
            }
            throw ex;
        }
    }

    private void ensureActive(Survey survey) {
        if (survey.getStatus() != SurveyStatus.ACTIVE || !survey.getEndsAt().isAfter(Instant.now(clock))) {
            throw new SurveyNotActiveException();
        }
    }

    private String validateAndNormalizeAnswer(SurveyQuestion question, String rawValue) {
        return switch (question.getType()) {
            case TEXT -> {
                if (rawValue.isBlank()) {
                    throw new InvalidSurveyAnswerException("Text answer cannot be blank");
                }
                yield rawValue.trim();
            }
            case SINGLE_CHOICE -> {
                UUID optionId = parseOptionId(rawValue);
                ensureOptionBelongsToQuestion(question, optionId);
                yield optionId.toString();
            }
            case MULTI_CHOICE -> {
                Set<UUID> optionIds = SurveyAnswerValues.commaSeparated(rawValue).stream()
                        .map(this::parseOptionId)
                        .collect(Collectors.toCollection(LinkedHashSet::new));
                if (optionIds.isEmpty()) {
                    throw new InvalidSurveyAnswerException("Multi-choice answer requires at least one option");
                }
                optionIds.forEach(optionId -> ensureOptionBelongsToQuestion(question, optionId));
                yield optionIds.stream().map(UUID::toString).collect(Collectors.joining(","));
            }
            case GRID -> normalizeGridAnswer(question, rawValue);
        };
    }

    /**
     * {@code rowId:optionId} for a row at most once, stored in the rows' order. A required grid needs
     * every row; an optional one may leave some out, as long as it answers one.
     */
    private String normalizeGridAnswer(SurveyQuestion question, String rawValue) {
        Map<UUID, UUID> choices = new HashMap<>();
        for (String pair : SurveyAnswerValues.commaSeparated(rawValue)) {
            int colon = pair.indexOf(':');
            if (colon < 0) {
                throw new InvalidSurveyAnswerException("Grid answer must pair a row with an option: " + pair);
            }
            UUID rowId = parseRowId(pair.substring(0, colon));
            UUID optionId = parseOptionId(pair.substring(colon + 1));
            if (question.getRows().stream().noneMatch(row -> row.getId().equals(rowId))) {
                throw new InvalidSurveyAnswerException("Row does not belong to question: " + question.getId());
            }
            ensureOptionBelongsToQuestion(question, optionId);
            if (choices.put(rowId, optionId) != null) {
                throw new InvalidSurveyAnswerException("Duplicate answer for grid row: " + rowId);
            }
        }
        if (choices.isEmpty()
                || (question.isRequired()
                        && choices.size() != question.getRows().size())) {
            throw new InvalidSurveyAnswerException("Every row of a grid question must be answered");
        }
        return question.getRows().stream()
                .filter(row -> choices.containsKey(row.getId()))
                .map(row -> row.getId() + ":" + choices.get(row.getId()))
                .collect(Collectors.joining(","));
    }

    private UUID parseRowId(String value) {
        try {
            return UUID.fromString(value.trim());
        } catch (IllegalArgumentException ex) {
            throw new InvalidSurveyAnswerException("Invalid row id: " + value);
        }
    }

    private UUID parseOptionId(String value) {
        try {
            return UUID.fromString(value.trim());
        } catch (IllegalArgumentException ex) {
            throw new InvalidSurveyAnswerException("Invalid option id: " + value);
        }
    }

    private void ensureOptionBelongsToQuestion(SurveyQuestion question, UUID optionId) {
        boolean found =
                question.getOptions().stream().anyMatch(option -> option.getId().equals(optionId));
        if (!found) {
            throw new InvalidSurveyAnswerException("Option does not belong to question: " + question.getId());
        }
    }

    private boolean isDuplicateSurveySubmission(DataIntegrityViolationException ex) {
        for (Throwable cause = ex.getCause(); cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation) {
                return "uq_survey_submissions_user_survey".equals(violation.getConstraintName());
            }
        }
        String message = ex.getMostSpecificCause().getMessage();
        return message != null && message.contains("uq_survey_submissions_user_survey");
    }
}
