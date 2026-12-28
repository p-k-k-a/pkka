package pl.edu.agh.backend.topicgroup;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.time.Instant;
import java.util.UUID;
import pl.edu.agh.backend.user.User;

@Schema(description = "A group member; the name is null when the member hides it from other alumni")
public record TopicGroupMemberResponse(
        @Schema(requiredMode = RequiredMode.REQUIRED) UUID id,
        String firstName,
        String lastName,

        @Schema(
                description = "Short-lived signed URL of the profile picture; null without one, or when the "
                        + "member hides their name")
        String avatarUrl,

        @Schema(requiredMode = RequiredMode.REQUIRED) Instant joinedAt,

        @Schema(description = "Whether this member coordinates the group", requiredMode = RequiredMode.REQUIRED)
        boolean coordinator) {

    static TopicGroupMemberResponse from(TopicGroupMembership membership, boolean coordinator, String avatarUrl) {
        return build(membership, coordinator, avatarUrl, membership.getUser().isShowName());
    }

    static TopicGroupMemberResponse fromIncludingHiddenName(
            TopicGroupMembership membership, boolean coordinator, String avatarUrl) {
        return build(membership, coordinator, avatarUrl, true);
    }

    private static TopicGroupMemberResponse build(
            TopicGroupMembership membership, boolean coordinator, String avatarUrl, boolean showName) {
        User user = membership.getUser();
        return new TopicGroupMemberResponse(
                user.getId(),
                showName ? user.getFirstName() : null,
                showName ? user.getLastName() : null,
                showName ? avatarUrl : null,
                membership.getJoinedAt(),
                coordinator);
    }
}
