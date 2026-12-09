package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public record SurveyQuestionRequest(
        @Schema(description = "Empty for a new question; with an id the question is edited and keeps its answers")
        UUID id,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotBlank
        String content,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotNull
        QuestionType type,

        @Schema(description = "Whether it has to be answered; defaults to false")
        Boolean required,

        @Schema(description = "The answers to choose from; the columns of a GRID question")
        List<@Valid SurveyChoiceRequest> options,

        @Schema(description = "The rows of a GRID question; empty for every other type")
        List<@Valid SurveyChoiceRequest> rows) {}
