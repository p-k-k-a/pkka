package pl.edu.agh.backend.survey;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

@Entity
@Table(name = "surveys")
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Survey {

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
    @Column(name = "ends_at", nullable = false)
    private Instant endsAt;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private SurveyStatus status = SurveyStatus.ACTIVE;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private SurveyAudience audience = SurveyAudience.VERIFIED_ALUMNI;

    /**
     * The event this survey follows, set exactly when the audience is {@link SurveyAudience#EVENT_PARTICIPANTS}.
     * A plain id rather than an association: events are soft-deleted, and a survey of a deleted event must still
     * load for the admin; queries reach the event through {@code Event}, which hides deleted ones.
     */
    @Column(name = "event_id", updatable = false)
    private UUID eventId;

    /** When the survey's audience was told it opened; null until then. */
    // Written only by SurveyRepository.claimAnnouncement: saving a survey loaded before the claim must not undo it.
    @Column(name = "notified_at", insertable = false, updatable = false)
    private Instant notifiedAt;

    /**
     * Lazy on purpose and not batch-fetched: the questions are only needed together with a single
     * survey (see the {@code @EntityGraph} on {@link SurveyRepository#findById}). Queries that return
     * a page of surveys must not touch this collection, otherwise each row triggers its own query.
     */
    @OneToMany(mappedBy = "survey", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC")
    private List<SurveyQuestion> questions = new ArrayList<>();

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
