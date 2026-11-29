package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(enumAsRef = true)
public enum SurveyStatus {
    DRAFT,
    /** A survey after an event, waiting for the event to end; then it turns ACTIVE. */
    SCHEDULED,
    ACTIVE,
    CLOSED,
}
