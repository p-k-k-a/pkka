package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.util.List;
import java.util.UUID;

public record SurveyResultsResponse(
        @Schema(requiredMode = RequiredMode.REQUIRED) UUID surveyId,
        @Schema(requiredMode = RequiredMode.REQUIRED) int submissionCount,
        @Schema(requiredMode = RequiredMode.REQUIRED) List<QuestionResult> questions) {

    public record QuestionResult(
            @Schema(requiredMode = RequiredMode.REQUIRED) UUID questionId,
            @Schema(requiredMode = RequiredMode.REQUIRED) String content,
            @Schema(requiredMode = RequiredMode.REQUIRED) QuestionType type,
            @Schema(requiredMode = RequiredMode.REQUIRED) boolean required,

            @Schema(
                    requiredMode = RequiredMode.REQUIRED,
                    description = "How many people answered it; an optional question can be skipped")
            int answerCount,

            List<OptionCount> optionCounts,
            List<String> textAnswers,

            @Schema(description = "One entry per row of a GRID question, each with a count per option")
            List<RowResult> rowResults) {}

    public record RowResult(
            @Schema(requiredMode = RequiredMode.REQUIRED) UUID rowId,
            @Schema(requiredMode = RequiredMode.REQUIRED) String label,
            @Schema(requiredMode = RequiredMode.REQUIRED) List<OptionCount> optionCounts) {}

    public record OptionCount(
            @Schema(requiredMode = RequiredMode.REQUIRED) UUID optionId,
            @Schema(requiredMode = RequiredMode.REQUIRED) String label,
            @Schema(requiredMode = RequiredMode.REQUIRED) long count) {}
}
