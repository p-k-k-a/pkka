package pl.edu.agh.backend.post;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.time.Instant;
import java.util.UUID;

public record AdminPostListItemResponse(
        @Schema(requiredMode = RequiredMode.REQUIRED) UUID id,
        @Schema(requiredMode = RequiredMode.REQUIRED) String slug,
        @Schema(requiredMode = RequiredMode.REQUIRED) String title,

        @Schema(description = "External URL, or a short-lived signed URL of an uploaded cover; null without a cover")
        String coverImageUrl,

        @Schema(requiredMode = RequiredMode.REQUIRED) PostAudience audience,
        String authorDisplayName,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant publishedAt,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant createdAt,
        @Schema(requiredMode = RequiredMode.REQUIRED) Instant updatedAt) {

    static AdminPostListItemResponse from(Post post, String coverImageUrl) {
        return new AdminPostListItemResponse(
                post.getId(),
                post.getSlug(),
                post.getTitle(),
                coverImageUrl,
                post.getAudience(),
                post.getAuthor() == null ? null : post.getAuthor().getDisplayName(),
                post.getPublishedAt(),
                post.getCreatedAt(),
                post.getUpdatedAt());
    }
}
