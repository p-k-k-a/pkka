package pl.edu.agh.backend.event.registration;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.user.User;

@Entity
@Table(
        name = "event_registrations",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "uk_event_registrations_event_user",
                        columnNames = {"event_id", "user_id"}),
        indexes = @Index(name = "idx_event_registrations_user_id", columnList = "user_id"))
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@ToString(onlyExplicitlyIncluded = true)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
public class EventRegistration {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    @ToString.Include
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "event_id", nullable = false, updatable = false)
    private Event event;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", updatable = false)
    private User user;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    @ToString.Include
    private EventRegistrationStatus status;

    @CreatedDate
    @Column(name = "registered_at", nullable = false, updatable = false)
    @ToString.Include
    private Instant registeredAt;

    @Column(name = "reminder_sent_at")
    private Instant reminderSentAt;

    /** Apart from {@link #reminderSentAt}, which marks the push: the mail goes out once even while pushes fail. */
    @Column(name = "reminder_mailed_at")
    private Instant reminderMailedAt;

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof EventRegistration other)) {
            return false;
        }
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return getClass().hashCode();
    }
}
