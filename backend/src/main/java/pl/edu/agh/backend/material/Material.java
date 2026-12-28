package pl.edu.agh.backend.material;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import pl.edu.agh.backend.event.Audience;

@Entity
@Table(name = "materials")
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Material {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotBlank
    @Size(max = 300)
    @Column(nullable = false, length = 300)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private MaterialType type;

    @NotBlank
    @Size(max = 2000)
    @Pattern(
            regexp = "(?i)^(https?://|materials/).+$",
            message = "url must be an http(s) URL or the objectKey of an uploaded material")
    @Column(nullable = false, length = 2000)
    private String url;

    /**
     * The linked event, if any. Kept as a plain column rather than a relation: the event may be soft-deleted
     * afterwards, and a relation to a row that {@code @SQLRestriction} hides needs {@code @NotFound(IGNORE)},
     * which forces an eager load and a query per material. Titles are looked up for a whole page at once instead
     * ({@link MaterialEventTitles}). Still set after the event was deleted, which is how a deleted event is told
     * apart from no event at all.
     */
    @Column(name = "event_id")
    @Setter(AccessLevel.NONE)
    private UUID eventId;

    /** Links the material to the event, or to none. */
    public void linkEvent(UUID eventId) {
        this.eventId = eventId;
    }

    /**
     * Who may see the material while it has no linked event. A linked event decides instead: the material is
     * then exactly as visible as the event, and this value is ignored until an admin removes the link.
     */
    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private Audience audience = Audience.ALL_ALUMNI;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
