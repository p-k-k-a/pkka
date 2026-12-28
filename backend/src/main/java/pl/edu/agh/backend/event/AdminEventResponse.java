package pl.edu.agh.backend.event;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import pl.edu.agh.backend.event.tag.Tag;
import pl.edu.agh.backend.survey.EventFeedbackSurveyResponse;

public record AdminEventResponse(
        @Schema(requiredMode = RequiredMode.REQUIRED) UUID id,
        @Schema(requiredMode = RequiredMode.REQUIRED) String slug,
        @Schema(requiredMode = RequiredMode.REQUIRED) String title,
        String fullDescription,
        @Schema(requiredMode = RequiredMode.REQUIRED) EventType type,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant startsAt,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant endsAt,
        String transmissionUrl,
        String location,
        Integer seatLimit,

        @Schema(requiredMode = RequiredMode.REQUIRED, description = "Registrations for this event so far")
        int seatsTaken,

        Instant registrationClosesAt,
        @Schema(requiredMode = RequiredMode.REQUIRED) Audience audience,

        @Schema(
                description = "Signed, short-lived URL when the image is an uploaded file, otherwise the external URL; "
                        + "sending it back unchanged on update is fine. While object storage is not configured "
                        + "an uploaded file comes back as its bare `objectKey`, which cannot be saved until it is")
        String coverImageUrl,

        @Schema(description = "Minutes before the start to remind registered users; null sends no reminder")
        Integer reminderLeadTimeMinutes,

        @Schema(requiredMode = RequiredMode.REQUIRED) Set<String> tags,

        @Schema(description = "Admin who created the event; absent for events that predate authorship tracking")
        String authorDisplayName,

        @Schema(description = "The survey for the participants after the event, if it has one")
        EventFeedbackSurveyResponse feedbackSurvey,

        @Schema(requiredMode = RequiredMode.REQUIRED) Instant createdAt,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant updatedAt) {

    /** {@code fullDescription} and {@code coverImageUrl} come already signed for editing. */
    static AdminEventResponse from(
            Event event,
            long seatsTaken,
            String fullDescription,
            String coverImageUrl,
            EventFeedbackSurveyResponse feedbackSurvey) {
        return new AdminEventResponse(
                event.getId(),
                event.getSlug(),
                event.getTitle(),
                fullDescription,
                event.getType(),
                event.getStartsAt(),
                event.getEndsAt(),
                event.getTransmissionUrl(),
                event.getLocation(),
                event.getSeatLimit(),
                (int) seatsTaken,
                event.getRegistrationClosesAt(),
                event.getAudience(),
                coverImageUrl,
                event.getReminderLeadTimeMinutes(),
                event.getTags().stream().map(Tag::getName).collect(Collectors.toSet()),
                event.getAuthor() == null ? null : event.getAuthor().getDisplayName(),
                feedbackSurvey,
                event.getCreatedAt(),
                event.getUpdatedAt());
    }
}
