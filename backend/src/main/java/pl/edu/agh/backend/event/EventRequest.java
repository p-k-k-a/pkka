package pl.edu.agh.backend.event;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;
import pl.edu.agh.backend.infrastructure.validation.TagNames;
import pl.edu.agh.backend.survey.EventFeedbackSurveyRequest;

public record EventRequest(
        @Schema(requiredMode = RequiredMode.REQUIRED) @NotBlank @Size(max = 200)
        String title,

        @Schema(
                description = "Markdown. A picture uploaded through `POST /api/admin/files/presign` with purpose "
                        + "`EVENT_IMAGE` is referenced by its `objectKey` as the image target; the signed URL "
                        + "a read returned for it is accepted too")
        String fullDescription,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotNull
        EventType type,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotNull
        Instant startsAt,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotNull
        Instant endsAt,

        @Size(max = 500)
        @Pattern(regexp = "(?i)^https://\\S+$", message = "must be an https link")
        @Schema(example = "https://meet.google.com/abc-defg-hij")
        String transmissionUrl,

        @Size(max = 300) String location,
        @Min(0) Integer seatLimit,
        Instant registrationClosesAt,

        @Schema(requiredMode = RequiredMode.REQUIRED) @NotNull
        Audience audience,

        // Wide enough for the signed download URL an edit form echoes back; what is stored is capped at 500.
        @Size(max = 2000)
        @Schema(
                description = "External http(s) URL, or the `objectKey` of a file uploaded through "
                        + "`POST /api/admin/files/presign`; an uploaded file's signed URL is accepted too")
        @Pattern(
                regexp = "(?i)^(https?://|covers/events/).+$",
                message = "coverImageUrl must be an http(s) URL or the objectKey of an uploaded cover")
        String coverImageUrl,

        @Schema(description = "Minutes before the start to remind registered users; null sends no reminder")
        @Min(1)
        @Max(7 * 24 * 60)
        Integer reminderLeadTimeMinutes,

        @Schema(description = "Lower-cased on save; names not in the catalog are created")
        Set<@NotBlank @Size(max = TagNames.MAX_LENGTH) String> tags,

        @Schema(
                description = "The survey that opens to the participants when the event ends; absent removes it, "
                        + "which is refused once someone has answered")
        @Valid
        EventFeedbackSurveyRequest feedbackSurvey) {

    public EventRequest {
        title = trimToNull(title);
        fullDescription = blankToNull(fullDescription);
        transmissionUrl = trimToNull(transmissionUrl);
        location = trimToNull(location);
        coverImageUrl = trimToNull(coverImageUrl);
        tags = tags == null
                ? new HashSet<>()
                : tags.stream()
                        .map(TagNames::normalize)
                        .map(TagNames::key)
                        .collect(Collectors.toCollection(HashSet::new));
    }

    @AssertTrue(message = "endsAt must be after startsAt")
    @Schema(hidden = true)
    public boolean isPeriodValid() {
        return startsAt == null || endsAt == null || endsAt.isAfter(startsAt);
    }

    @AssertTrue(message = "registrationClosesAt must not be after startsAt")
    @Schema(hidden = true)
    public boolean isRegistrationWindowValid() {
        return registrationClosesAt == null || startsAt == null || !registrationClosesAt.isAfter(startsAt);
    }

    /** For single-line fields, where surrounding whitespace is always accidental. */
    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    /**
     * For rich text, which is stored verbatim: blank lines around an embedded image or attachment are
     * the author's layout, so only an entirely blank body is discarded.
     */
    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
