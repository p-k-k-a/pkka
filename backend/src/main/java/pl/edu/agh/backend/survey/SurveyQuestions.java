package pl.edu.agh.backend.survey;

import java.util.List;

/** Builds a survey's questions from a request; shared by the survey editor and the event form. */
final class SurveyQuestions {

    private SurveyQuestions() {}

    /** Replaces the survey's questions with these, checking each fits its type. */
    static void replace(Survey survey, List<SurveyQuestionRequest> questions) {
        survey.getQuestions().clear();
        for (int i = 0; i < questions.size(); i++) {
            SurveyQuestionRequest questionRequest = questions.get(i);
            validate(questionRequest);
            SurveyQuestion question = new SurveyQuestion();
            question.setSurvey(survey);
            question.setContent(questionRequest.content());
            question.setType(questionRequest.type());
            question.setDisplayOrder(i);
            if (questionRequest.type() != QuestionType.TEXT) {
                List<String> options = questionRequest.options();
                for (int j = 0; j < options.size(); j++) {
                    SurveyQuestionOption option = new SurveyQuestionOption();
                    option.setQuestion(question);
                    option.setLabel(options.get(j));
                    option.setDisplayOrder(j);
                    question.getOptions().add(option);
                }
            }
            if (questionRequest.type() == QuestionType.GRID) {
                List<String> rows = questionRequest.rows();
                for (int j = 0; j < rows.size(); j++) {
                    SurveyQuestionRow row = new SurveyQuestionRow();
                    row.setQuestion(question);
                    row.setLabel(rows.get(j));
                    row.setDisplayOrder(j);
                    question.getRows().add(row);
                }
            }
            survey.getQuestions().add(question);
        }
    }

    private static void validate(SurveyQuestionRequest questionRequest) {
        boolean hasOptions =
                questionRequest.options() != null && !questionRequest.options().isEmpty();
        boolean hasRows =
                questionRequest.rows() != null && !questionRequest.rows().isEmpty();
        boolean grid = questionRequest.type() == QuestionType.GRID;
        if (hasRows && !grid) {
            throw new InvalidSurveyException("Only grid questions have rows");
        }
        if (questionRequest.type() == QuestionType.TEXT) {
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
