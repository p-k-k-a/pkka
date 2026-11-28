package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** The survey after an event, as the event's admin page shows it. */
public record EventFeedbackSurveyResponse(
        @Schema(requiredMode = RequiredMode.REQUIRED) UUID id,
        @Schema(requiredMode = RequiredMode.REQUIRED) SurveyStatus status,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant endsAt,

        @Schema(
                requiredMode = RequiredMode.REQUIRED,
                description = "Once above zero, the survey can no longer be removed from the event")
        int submissionCount,

        @Schema(requiredMode = RequiredMode.REQUIRED) List<SurveyQuestionResponse> questions) {}
