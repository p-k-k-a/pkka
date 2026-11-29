package pl.edu.agh.backend.event;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import pl.edu.agh.backend.event.tag.Tag;
import pl.edu.agh.backend.user.User;

@Entity
@Table(name = "events", indexes = @Index(name = "idx_events_starts_at", columnList = "starts_at"))
@EntityListeners(AuditingEntityListener.class)
@SQLDelete(sql = "UPDATE events SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND version = ?")
@SQLRestriction("deleted_at IS NULL")
@Getter
@Setter
@ToString(onlyExplicitlyIncluded = true)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    @ToString.Include
    private UUID id;

    @NotBlank
    @Size(max = 255)
    @Column(name = "slug", nullable = false, updatable = false, length = 255)
    @ToString.Include
    private String slug;

    @NotBlank
    @Size(max = 200)
    @Column(name = "title", nullable = false, length = 200)
    @ToString.Include
    private String title;

    @Column(name = "full_description", columnDefinition = "TEXT")
    private String fullDescription;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 32)
    private EventType type;

    // TODO: in future add forging key for events related to interest groups

    @NotNull
    @Column(name = "starts_at", nullable = false)
    @ToString.Include
    private Instant startsAt;

    @NotNull
    @Column(name = "ends_at", nullable = false)
    private Instant endsAt;

    @Column(name = "transmission_url", length = 500)
    private String transmissionUrl;

    @Column(name = "location", length = 300)
    private String location;

    @Min(0)
    @Column(name = "seat_limit")
    private Integer seatLimit;

    @Column(name = "registration_closes_at")
    private Instant registrationClosesAt;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "audience", nullable = false, length = 32)
    private Audience audience;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private EventStatus status = EventStatus.PUBLISHED;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @Column(name = "reminder_lead_time_minutes")
    private Integer reminderLeadTimeMinutes;

    /** The admin who created the event; absent for events that predate authorship tracking. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id")
    private User author;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "event_tags",
            joinColumns = @JoinColumn(name = "event_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id"))
    @BatchSize(size = 25)
    @Builder.Default
    private Set<Tag> tags = new HashSet<>();

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    public boolean isPublished() {
        return status == EventStatus.PUBLISHED;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof Event other)) {
            return false;
        }
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return getClass().hashCode();
    }
}
