package pl.edu.agh.backend.survey;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.function.Function;
import java.util.function.ObjIntConsumer;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Applies a survey's questions from a request, at any time, like a form editor. A question,
 * option or row sent with its id is edited in place, so the answers that point at it stay. One
 * the request leaves out is deleted together with the answers given to it, and a question whose
 * type changes loses all of its answers, since they no longer fit it.
 */
@Component
@RequiredArgsConstructor
class SurveyQuestionEditor {

    private final SurveyAnswerRepository surveyAnswerRepository;

    void apply(Survey survey, List<SurveyQuestionRequest> requests) {
        requests.forEach(SurveyQuestionEditor::validate);
        Map<UUID, SurveyQuestion> existing =
                survey.getQuestions().stream().collect(Collectors.toMap(SurveyQuestion::getId, Function.identity()));
        checkIds(requests, existing);
        if (!existing.isEmpty()) {
            // Before the questions change: deleting a question first would trip the answers' foreign key.
            dropAnswers(requests, existing);
        }

        List<SurveyQuestion> questions = new ArrayList<>();
        for (int i = 0; i < requests.size(); i++) {
            SurveyQuestionRequest request = requests.get(i);
            SurveyQuestion question = request.id() == null ? newQuestion(survey) : existing.get(request.id());
            question.setContent(request.content());
            question.setType(request.type());
            question.setRequired(Boolean.TRUE.equals(request.required()));
            question.setDisplayOrder(i);
            List<SurveyChoiceRequest> options = request.type() == QuestionType.TEXT ? List.of() : request.options();
            List<SurveyChoiceRequest> rows = request.type() == QuestionType.GRID ? request.rows() : List.of();
            sync(
                    question.getOptions(),
                    options,
                    () -> {
                        SurveyQuestionOption option = new SurveyQuestionOption();
                        option.setQuestion(question);
                        return option;
                    },
                    SurveyQuestionOption::getId,
                    SurveyQuestionOption::setLabel,
                    SurveyQuestionOption::setDisplayOrder);
            sync(
                    question.getRows(),
                    rows,
                    () -> {
                        SurveyQuestionRow row = new SurveyQuestionRow();
                        row.setQuestion(question);
                        return row;
                    },
                    SurveyQuestionRow::getId,
                    SurveyQuestionRow::setLabel,
                    SurveyQuestionRow::setDisplayOrder);
            questions.add(question);
        }
        // Clearing and refilling the same list: orphan removal deletes only what is not added back.
        survey.getQuestions().clear();
        survey.getQuestions().addAll(questions);
    }

    /** Ids have to name this survey's questions, options and rows: anything else would be adopted from elsewhere. */
    private static void checkIds(List<SurveyQuestionRequest> requests, Map<UUID, SurveyQuestion> existing) {
        Set<UUID> seen = new HashSet<>();
        for (SurveyQuestionRequest request : requests) {
            if (request.id() == null) {
                continue;
            }
            SurveyQuestion question = existing.get(request.id());
            if (question == null || !seen.add(request.id())) {
                throw new InvalidSurveyException("Unknown question id: " + request.id());
            }
            checkChoiceIds(request.options(), question.getOptions().stream().map(SurveyQuestionOption::getId));
            checkChoiceIds(request.rows(), question.getRows().stream().map(SurveyQuestionRow::getId));
        }
    }

    private static void checkChoiceIds(List<SurveyChoiceRequest> choices, Stream<UUID> knownIds) {
        if (choices == null) {
            return;
        }
        Set<UUID> known = knownIds.collect(Collectors.toSet());
        Set<UUID> seen = new HashSet<>();
        for (SurveyChoiceRequest choice : choices) {
            if (choice.id() != null && (!known.contains(choice.id()) || !seen.add(choice.id()))) {
                throw new InvalidSurveyException("Unknown option or row id: " + choice.id());
            }
        }
    }

    private void dropAnswers(List<SurveyQuestionRequest> requests, Map<UUID, SurveyQuestion> existing) {
        Map<UUID, SurveyQuestionRequest> kept = requests.stream()
                .filter(request -> request.id() != null)
                .collect(Collectors.toMap(SurveyQuestionRequest::id, Function.identity()));
        Set<UUID> wholeQuestions = new HashSet<>();
        Set<UUID> removedChoices = new HashSet<>();
        Set<UUID> trimmedQuestions = new HashSet<>();
        existing.forEach((id, question) -> {
            SurveyQuestionRequest request = kept.get(id);
            if (request == null || request.type() != question.getType()) {
                wholeQuestions.add(id);
                return;
            }
            Set<UUID> removed = new HashSet<>();
            removed.addAll(removedIds(
                    question.getOptions().stream().map(SurveyQuestionOption::getId), keptIds(request, true)));
            removed.addAll(
                    removedIds(question.getRows().stream().map(SurveyQuestionRow::getId), keptIds(request, false)));
            if (!removed.isEmpty()) {
                removedChoices.addAll(removed);
                trimmedQuestions.add(id);
            }
        });
        Set<UUID> affected = new HashSet<>(wholeQuestions);
        affected.addAll(trimmedQuestions);
        if (affected.isEmpty()) {
            return;
        }
        for (SurveyAnswer answer : surveyAnswerRepository.findAllByQuestionIdIn(affected)) {
            String value = wholeQuestions.contains(answer.getQuestion().getId())
                    ? ""
                    : withoutChoices(answer.getValue(), removedChoices);
            if (value.isEmpty()) {
                // Through the submission, which owns its answers: the answer leaves it by orphan removal.
                answer.getSubmission().getAnswers().remove(answer);
            } else {
                answer.setValue(value);
            }
        }
        surveyAnswerRepository.flush();
    }

    private static Set<UUID> keptIds(SurveyQuestionRequest request, boolean options) {
        List<SurveyChoiceRequest> choices = options ? request.options() : request.rows();
        if (choices == null) {
            return Set.of();
        }
        return choices.stream()
                .map(SurveyChoiceRequest::id)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
    }

    private static Set<UUID> removedIds(Stream<UUID> ids, Set<UUID> keptIds) {
        return ids.filter(id -> !keptIds.contains(id)).collect(Collectors.toSet());
    }

    /**
     * Takes the removed options out of a choice answer, and the pairs with a removed row or column
     * out of a grid answer. Both are comma-separated, and every part of a grid pair is an id too.
     */
    static String withoutChoices(String value, Collection<UUID> removed) {
        Set<String> removedIds = removed.stream().map(UUID::toString).collect(Collectors.toSet());
        return SurveyAnswerValues.commaSeparated(value).stream()
                .filter(part -> Arrays.stream(part.split(":")).noneMatch(removedIds::contains))
                .collect(Collectors.joining(","));
    }

    private static SurveyQuestion newQuestion(Survey survey) {
        SurveyQuestion question = new SurveyQuestion();
        question.setSurvey(survey);
        return question;
    }

    /** Edits the choices with a known id, adds the new ones and drops the rest, in the request's order. */
    private static <T> void sync(
            List<T> current,
            List<SurveyChoiceRequest> requested,
            Supplier<T> create,
            Function<T, UUID> idOf,
            BiConsumer<T, String> setLabel,
            ObjIntConsumer<T> setOrder) {
        Map<UUID, T> byId = current.stream().collect(Collectors.toMap(idOf, Function.identity()));
        List<T> next = new ArrayList<>();
        for (int j = 0; j < requested.size(); j++) {
            SurveyChoiceRequest choice = requested.get(j);
            T entity = choice.id() == null ? create.get() : byId.get(choice.id());
            setLabel.accept(entity, choice.label());
            setOrder.accept(entity, j);
            next.add(entity);
        }
        current.clear();
        current.addAll(next);
    }

    private static void validate(SurveyQuestionRequest request) {
        boolean hasOptions = request.options() != null && !request.options().isEmpty();
        boolean hasRows = request.rows() != null && !request.rows().isEmpty();
        boolean grid = request.type() == QuestionType.GRID;
        if (hasRows && !grid) {
            throw new InvalidSurveyException("Only grid questions have rows");
        }
        if (request.type() == QuestionType.TEXT) {
            if (hasOptions) {
                throw new InvalidSurveyException("Text questions cannot have options");
            }
            return;
        }
        if (!hasOptions) {
            throw new InvalidSurveyException("Choice questions require at least one option");
        }
        if (grid && !hasRows) {
            throw new InvalidSurveyException("Grid questions require at least one row");
        }
    }
}
