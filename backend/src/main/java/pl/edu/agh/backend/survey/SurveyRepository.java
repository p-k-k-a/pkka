package pl.edu.agh.backend.survey;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface SurveyRepository extends JpaRepository<Survey, UUID> {

    /** Who counts as an event's participant: signed up for it, not on the waitlist. */
    String REGISTERED = " pl.edu.agh.backend.event.registration.EventRegistrationStatus.REGISTERED";

    /**
     * For an {@code Event e}: it has ended and {@code :userId} took part in it, so its survey is theirs to fill in.
     * Shared by the survey list, the visibility check and, through {@link #REGISTERED}, the recipients.
     */
    // Starts with a space: a text block drops the one it is appended to.
    String PARTICIPANT_OF_ENDED_EVENT = " " + """
            e.endsAt <= :now
            and exists (
                select 1 from EventRegistration r
                where r.event.id = e.id and r.user.id = :userId and r.status = """ + REGISTERED + ")";

    // Fetch-joining the questions collection is safe here: findById loads a single row, so there
    // is no pagination to defeat by multiplying rows client-side.
    @EntityGraph(attributePaths = "questions")
    @Override
    Optional<Survey> findById(UUID id);

    /**
     * {@code SELECT ... FOR UPDATE} — mirrors {@code EventRepository.findForUpdateById}. Submitting
     * an answer and editing/deleting a survey are both check-then-act (submission existence,
     * "no submissions yet"), so both paths lock this row to serialize against each other.
     */
    @EntityGraph(attributePaths = "questions")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Survey> findForUpdateById(UUID id);

    // Survey lists don't need the questions, so there is deliberately no @EntityGraph here and
    // callers must not touch Survey.questions for the rows of a page (use countQuestionsBySurveyIdIn
    // when a list needs the number of questions).
    Page<Survey> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<Survey> findAllByStatusAndAudienceInAndEndsAtAfterOrderByEndsAtAsc(
            SurveyStatus status, Collection<SurveyAudience> audiences, Instant now, Pageable pageable);

    /**
     * The open surveys this user still has to fill in: one they have submitted is done for them. Next to the
     * {@code audiences} the caller belongs to, a survey that follows an event shows up once the event has ended,
     * and only for the people who were signed up for it.
     */
    @Query(value = """
            select s from Survey s
            where s.status = :status
              and s.endsAt > :now
              and (s.audience in :audiences
                   or (s.audience = pl.edu.agh.backend.survey.SurveyAudience.EVENT_PARTICIPANTS
                       and exists (select 1 from Event e where e.id = s.eventId and """ + PARTICIPANT_OF_ENDED_EVENT + """
                       )))
              and not exists (
                  select 1 from SurveySubmission submission
                  where submission.survey = s and submission.user.id = :userId)
            order by s.endsAt asc
            """, countQuery = """
            select count(s) from Survey s
            where s.status = :status
              and s.endsAt > :now
              and (s.audience in :audiences
                   or (s.audience = pl.edu.agh.backend.survey.SurveyAudience.EVENT_PARTICIPANTS
                       and exists (select 1 from Event e where e.id = s.eventId and """ + PARTICIPANT_OF_ENDED_EVENT + """
                       )))
              and not exists (
                  select 1 from SurveySubmission submission
                  where submission.survey = s and submission.user.id = :userId)
            """)
    Page<Survey> findOpenNotSubmittedBy(
            @Param("status") SurveyStatus status,
            @Param("audiences") Collection<SurveyAudience> audiences,
            @Param("now") Instant now,
            @Param("userId") UUID userId,
            Pageable pageable);

    /**
     * Whether the user took part in the event and it is over, so its survey is theirs to fill in. Goes through
     * {@code Event} rather than a join from the registration so a deleted event counts as gone.
     */
    @Query("""
            select count(e) > 0 from Event e
            where e.id = :eventId and """ + PARTICIPANT_OF_ENDED_EVENT)
    boolean isParticipantOfEndedEvent(
            @Param("eventId") UUID eventId, @Param("userId") UUID userId, @Param("now") Instant now);

    @EntityGraph(attributePaths = "questions")
    Optional<Survey> findByEventId(UUID eventId);

    /**
     * Surveys after an event waiting for it to end, whose event has ended; a deleted event's are left alone. Locked
     * like {@link #findForUpdateById}, so opening one can't overwrite an admin's change made at the same moment.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select s from Survey s
            where s.status = pl.edu.agh.backend.survey.SurveyStatus.SCHEDULED
              and exists (select 1 from Event e where e.id = s.eventId and e.endsAt <= :now)
            """)
    List<Survey> findScheduledWithEndedEvent(@Param("now") Instant now);

    /** Marks the survey as announced; 0 when it already was, so only one caller announces it. */
    @Transactional
    @Modifying
    @Query("update Survey s set s.notifiedAt = :now where s.id = :id and s.notifiedAt is null")
    int claimAnnouncement(@Param("id") UUID id, @Param("now") Instant now);

    /** Undoes {@link #claimAnnouncement} when the announcement could not go out, so a later opening tries again. */
    @Transactional
    @Modifying
    @Query("update Survey s set s.notifiedAt = null where s.id = :id")
    void releaseAnnouncement(@Param("id") UUID id);

    /** The people signed up for the event (not the waitlist): who a survey after it is for. */
    @Query("""
            select r.user.id from EventRegistration r
            where r.event.id = :eventId and r.status = """ + REGISTERED)
    List<UUID> findParticipantIds(@Param("eventId") UUID eventId);

    /** Locks like {@link #findForUpdateById}, for the event form adding, removing or moving its survey. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Survey> findForUpdateByEventId(UUID eventId);

    /** A survey without questions has no row here at all, so a missing entry reads as zero. */
    @Query("""
            select q.survey.id as surveyId, count(q) as questionCount
            from SurveyQuestion q
            where q.survey.id in :surveyIds
            group by q.survey.id
            """)
    List<SurveyQuestionCount> countQuestionsBySurveyIdIn(@Param("surveyIds") Collection<UUID> surveyIds);

    record SurveyQuestionCount(UUID surveyId, long questionCount) {}
}
