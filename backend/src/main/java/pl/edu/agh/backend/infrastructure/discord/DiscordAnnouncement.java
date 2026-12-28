package pl.edu.agh.backend.infrastructure.discord;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.ToString;

@Entity
@Table(name = "discord_announcements")
@Getter
@ToString
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
public class DiscordAnnouncement {

    @Id
    @Column(name = "subject_id", nullable = false, updatable = false)
    private UUID subjectId;

    @Column(name = "channel_id", nullable = false, length = 32)
    private String channelId;

    @Column(name = "message_id", nullable = false, length = 32)
    private String messageId;

    @Column(name = "posted_at", nullable = false)
    private Instant postedAt;

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof DiscordAnnouncement other)) {
            return false;
        }
        return subjectId != null && subjectId.equals(other.subjectId);
    }

    @Override
    public int hashCode() {
        return getClass().hashCode();
    }
}
