package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.time.Instant;
import java.util.UUID;
import pl.edu.agh.backend.event.Event;

/** The event a survey follows; the survey opens to its participants at {@code endsAt}. */
public record SurveyEventResponse(
        @Schema(requiredMode = RequiredMode.REQUIRED) UUID id,
        @Schema(requiredMode = RequiredMode.REQUIRED) String slug,
        @Schema(requiredMode = RequiredMode.REQUIRED) String title,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant endsAt) {

    static SurveyEventResponse from(Event event) {
        return new SurveyEventResponse(event.getId(), event.getSlug(), event.getTitle(), event.getEndsAt());
    }
}
