package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/** An option, or a grid row. With an id it edits that one, so the answers that chose it stay. */
public record SurveyChoiceRequest(
        @Schema(description = "Empty for a new one") UUID id,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotBlank @Size(max = 500)
        String label) {}
