package pl.edu.agh.backend.application;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import pl.edu.agh.backend.user.User;

@Entity
@Table(name = "applications", indexes = @Index(name = "idx_applications_status", columnList = "status, created_at"))
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class Application {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "applicant_id", nullable = false)
    private User applicant;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private ApplicationStatus status = ApplicationStatus.UNDER_REVIEW;

    @Column(name = "discord_vouched", nullable = false)
    @Builder.Default
    private boolean discordVouched = false;

    // The form fields stay empty on an application vouched for by Discord, which skips the form.
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Faculty faculty;

    @Size(max = 200)
    @Column(name = "field_of_study", length = 200)
    private String fieldOfStudy;

    @Enumerated(EnumType.STRING)
    @Column(name = "study_type", length = 20)
    private StudyType studyType;

    @Min(1919)
    @Column(name = "graduation_year")
    private Integer graduationYear;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Enumerated(EnumType.STRING)
    @Column(name = "meeting_preferences", nullable = false, columnDefinition = "varchar(20)[]")
    @Builder.Default
    private List<MeetingPreference> meetingPreferences = new ArrayList<>();

    @Column(name = "co_creation_interest", nullable = false)
    @Builder.Default
    private boolean coCreationInterest = false;

    @Column(name = "newsletter_subscription", nullable = false)
    @Builder.Default
    private boolean newsletterSubscription = false;

    @Size(max = 32)
    @Pattern(regexp = "^\\+?[0-9 \\-]{7,32}$")
    @Column(name = "phone_number", length = 32)
    private String phoneNumber;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "interests", nullable = false, columnDefinition = "varchar(100)[]")
    @Builder.Default
    private List<String> interests = new ArrayList<>();

    @OneToMany(mappedBy = "application", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @BatchSize(size = 20)
    @Builder.Default
    private List<ApplicationConsent> consents = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by_id")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Size(max = 1000)
    @Column(name = "rejection_reason", length = 1000)
    private String rejectionReason;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    @Column(nullable = false)
    private Long version;

    public void addConsent(ConsentType type, Instant grantedAt) {
        ApplicationConsent consent = ApplicationConsent.builder()
                .application(this)
                .type(type)
                .grantedAt(grantedAt)
                .build();
        this.consents.add(consent);
    }

    public void approve(User reviewer) {
        ensureUnderReview();
        markApproved();
        this.reviewedBy = reviewer;
    }

    public void approveByDiscordVouch() {
        ensureUnderReview();
        this.discordVouched = true;
        markApproved();
    }

    public void reject(User reviewer, String reason) {
        ensureUnderReview();
        this.status = ApplicationStatus.REJECTED;
        this.rejectionReason = reason;
        this.reviewedBy = reviewer;
        this.reviewedAt = Instant.now();
    }

    private void markApproved() {
        this.status = ApplicationStatus.APPROVED;
        this.reviewedAt = Instant.now();
        recordOnApplicant();
    }

    private void recordOnApplicant() {
        if (this.graduationYear != null) {
            this.applicant.setGraduationYear(this.graduationYear);
        }
        if (this.phoneNumber != null) {
            this.applicant.setPhoneNumber(this.phoneNumber);
        }
    }

    private void ensureUnderReview() {
        if (this.status != ApplicationStatus.UNDER_REVIEW) {
            throw new InvalidApplicationStateException(this.id, this.status);
        }
    }
}
