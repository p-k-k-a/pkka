package pl.edu.agh.backend.notifications;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Schema(enumAsRef = true)
@Getter
@RequiredArgsConstructor
public enum NotificationType {
    EVENT_ANNOUNCEMENT("events"),
    EVENT_REMINDER("reminders"),
    REGISTRATION_PROMOTED("registrations"),
    EVENT_CHANGED("registrations"),
    EVENT_CANCELLED("registrations"),
    EVENT_MESSAGE("registrations"),
    APPLICATION_APPROVED("account"),
    APPLICATION_REJECTED("account"),
    TOPIC_GROUP_CREATED("groups"),
    TOPIC_GROUP_REQUEST_REJECTED("groups"),
    TOPIC_GROUP_NEW_MEMBERS("groups"),
    POST_PUBLISHED("posts"),
    /** A survey opened to its audience; the target is the survey's id. */
    SURVEY_OPENED("surveys");

    /** Android drops a notification whose channel does not exist on the device. */
    private final String channelId;
}
