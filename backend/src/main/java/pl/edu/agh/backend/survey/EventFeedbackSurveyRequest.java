package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/** The survey for the participants, as the event form edits it. */
public record EventFeedbackSurveyRequest(
        @Schema(
                requiredMode = RequiredMode.REQUIRED,
                description = "Ignored once someone has answered: from then on the questions stay as they are")
        @NotEmpty
        @Valid
        List<SurveyQuestionRequest> questions) {}
