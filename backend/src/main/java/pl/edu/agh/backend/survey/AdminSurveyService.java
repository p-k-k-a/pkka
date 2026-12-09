package pl.edu.agh.backend.survey;

import java.time.Clock;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminSurveyService {

    private final SurveyRepository surveyRepository;
    private final SurveySubmissionRepository surveySubmissionRepository;
    private final SurveyQuestionEditor surveyQuestionEditor;
    private final Clock clock;

    @Transactional(readOnly = true)
    public Page<AdminSurveyListItemResponse> list(Pageable pageable) {
        Page<Survey> surveys = surveyRepository.findAllByOrderByCreatedAtDesc(pageable);
        List<UUID> ids = surveys.getContent().stream().map(Survey::getId).toList();
        // One grouped COUNT for the whole page instead of initialising Survey.questions per row.
        Map<UUID, Long> questionCounts = ids.isEmpty()
                ? Map.of()
                : surveyRepository.countQuestionsBySurveyIdIn(ids).stream()
                        .collect(Collectors.toMap(
                                SurveyRepository.SurveyQuestionCount::surveyId,
                                SurveyRepository.SurveyQuestionCount::questionCount));
        Map<UUID, Long> submissionCounts = ids.isEmpty()
                ? Map.of()
                : surveySubmissionRepository.countSubmissionsBySurveyIdIn(ids).stream()
                        .collect(Collectors.toMap(
                                SurveySubmissionRepository.SurveySubmissionCount::surveyId,
                                SurveySubmissionRepository.SurveySubmissionCount::submissionCount));
        return surveys.map(survey -> AdminSurveyListItemResponse.from(
                survey,
                questionCounts.getOrDefault(survey.getId(), 0L).intValue(),
                submissionCounts.getOrDefault(survey.getId(), 0L).intValue()));
    }

    @Transactional(readOnly = true)
    public AdminSurveyResponse get(UUID id) {
        Survey survey = surveyRepository.findById(id).orElseThrow(SurveyNotFoundException::new);
        return AdminSurveyResponse.from(survey, submissionCount(id));
    }

    @Transactional
    public AdminSurveyResponse create(CreateSurveyRequest request) {
        Survey survey = new Survey();
        survey.setTitle(request.title());
        survey.setDescription(request.description());
        survey.setEndsAt(request.endsAt());
        // Saving publishes it, the same way as a post or an event.
        survey.setStatus(SurveyStatus.ACTIVE);
        validateStatusAndEndDate(survey.getStatus(), request.endsAt());
        survey.setAudience(request.audience() != null ? request.audience() : SurveyAudience.VERIFIED_ALUMNI);
        surveyQuestionEditor.apply(survey, request.questions());
        return AdminSurveyResponse.from(surveyRepository.saveAndFlush(survey), 0);
    }

    /**
     * Editable at any time, also after people have answered: see {@link SurveyQuestionEditor} for
     * which answers an edit keeps. Locks the survey row (as {@code SurveyService.submit} does), so
     * a submission can't land halfway through the edit and point at a question it removes.
     */
    @Transactional
    public AdminSurveyResponse update(UUID id, UpdateSurveyRequest request) {
        Survey survey = surveyRepository.findForUpdateById(id).orElseThrow(SurveyNotFoundException::new);
        validateStatusAndEndDate(survey.getStatus(), request.endsAt());
        survey.setTitle(request.title());
        survey.setDescription(request.description());
        survey.setEndsAt(request.endsAt());
        survey.setAudience(request.audience());
        surveyQuestionEditor.apply(survey, request.questions());
        return AdminSurveyResponse.from(surveyRepository.saveAndFlush(survey), submissionCount(id));
    }

    /** Closes a survey early, reopens it or moves its deadline, without touching its questions. */
    @Transactional
    public AdminSurveyResponse updateAvailability(UUID id, SurveyAvailabilityRequest request) {
        Survey survey = surveyRepository.findForUpdateById(id).orElseThrow(SurveyNotFoundException::new);
        int submissionCount = submissionCount(id);
        validateStatusAndEndDate(request.status(), request.endsAt());
        survey.setStatus(request.status());
        survey.setEndsAt(request.endsAt());
        return AdminSurveyResponse.from(surveyRepository.saveAndFlush(survey), submissionCount);
    }

    @Transactional
    public void delete(UUID id) {
        Survey survey = surveyRepository.findForUpdateById(id).orElseThrow(SurveyNotFoundException::new);
        ensureNoSubmissions(id);
        surveyRepository.delete(survey);
    }

    @Transactional(readOnly = true)
    public SurveyResultsResponse getResults(UUID id) {
        Survey survey = surveyRepository.findById(id).orElseThrow(SurveyNotFoundException::new);
        List<SurveySubmission> submissions = surveySubmissionRepository.findAllBySurveyId(id);

        // Group every answer by question id once (O(submissions x answers)) instead of having
        // aggregateQuestion re-scan every submission's answers for every question
        // (O(questions x submissions x answers)). With Q questions and roughly Q answers per
        // submission, that previously degraded to O(submissions x questions^2).
        Map<UUID, List<SurveyAnswer>> answersByQuestionId = submissions.stream()
                .flatMap(submission -> submission.getAnswers().stream())
                .collect(Collectors.groupingBy(answer -> answer.getQuestion().getId()));

        List<SurveyResultsResponse.QuestionResult> questionResults = survey.getQuestions().stream()
                .map(question ->
                        aggregateQuestion(question, answersByQuestionId.getOrDefault(question.getId(), List.of())))
                .toList();
        return new SurveyResultsResponse(survey.getId(), submissions.size(), questionResults);
    }

    private SurveyResultsResponse.QuestionResult aggregateQuestion(
            SurveyQuestion question, List<SurveyAnswer> answers) {
        if (question.getType() == QuestionType.TEXT) {
            List<String> textAnswers =
                    answers.stream().map(SurveyAnswer::getValue).toList();
            return result(question, answers, List.of(), textAnswers, List.of());
        }
        if (question.getType() == QuestionType.GRID) {
            return result(question, answers, List.of(), List.of(), aggregateGrid(question, answers));
        }

        Map<UUID, Long> counts = new LinkedHashMap<>();
        for (SurveyQuestionOption option : question.getOptions()) {
            counts.put(option.getId(), 0L);
        }

        answers.forEach(answer -> {
            for (String part : SurveyAnswerValues.commaSeparated(answer.getValue())) {
                UUID optionId = UUID.fromString(part);
                counts.computeIfPresent(optionId, (key, value) -> value + 1);
            }
        });

        List<SurveyResultsResponse.OptionCount> optionCounts = question.getOptions().stream()
                .map(option -> new SurveyResultsResponse.OptionCount(
                        option.getId(), option.getLabel(), counts.getOrDefault(option.getId(), 0L)))
                .toList();

        return result(question, answers, optionCounts, List.of(), List.of());
    }

    private static SurveyResultsResponse.QuestionResult result(
            SurveyQuestion question,
            List<SurveyAnswer> answers,
            List<SurveyResultsResponse.OptionCount> optionCounts,
            List<String> textAnswers,
            List<SurveyResultsResponse.RowResult> rowResults) {
        return new SurveyResultsResponse.QuestionResult(
                question.getId(),
                question.getContent(),
                question.getType(),
                question.isRequired(),
                answers.size(),
                optionCounts,
                textAnswers,
                rowResults);
    }

    /** Counts per row and option; an optional grid may be answered for only some of its rows. */
    private List<SurveyResultsResponse.RowResult> aggregateGrid(SurveyQuestion question, List<SurveyAnswer> answers) {
        Map<UUID, Map<UUID, Long>> counts = new HashMap<>();
        answers.forEach(answer -> SurveyAnswerValues.gridChoices(answer.getValue())
                .forEach((rowId, optionId) ->
                        counts.computeIfAbsent(rowId, key -> new HashMap<>()).merge(optionId, 1L, Long::sum)));
        return question.getRows().stream()
                .map(row -> {
                    Map<UUID, Long> rowCounts = counts.getOrDefault(row.getId(), Map.of());
                    return new SurveyResultsResponse.RowResult(
                            row.getId(),
                            row.getLabel(),
                            question.getOptions().stream()
                                    .map(option -> new SurveyResultsResponse.OptionCount(
                                            option.getId(),
                                            option.getLabel(),
                                            rowCounts.getOrDefault(option.getId(), 0L)))
                                    .toList());
                })
                .toList();
    }

    private int submissionCount(UUID surveyId) {
        return Math.toIntExact(surveySubmissionRepository.countBySurveyId(surveyId));
    }

    private void ensureNoSubmissions(UUID surveyId) {
        // existsBySurveyId, not findAllBySurveyId(...).isEmpty(): the latter's @EntityGraph
        // fetch-joins answers and questions just to check a boolean.
        if (surveySubmissionRepository.existsBySurveyId(surveyId)) {
            throw new SurveyHasSubmissionsException();
        }
    }

    private void validateStatusAndEndDate(SurveyStatus status, Instant endsAt) {
        if (status == SurveyStatus.ACTIVE && !endsAt.isAfter(Instant.now(clock))) {
            throw new InvalidSurveyException("Active surveys must end in the future");
        }
    }
}
