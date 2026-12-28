package pl.edu.agh.backend.user;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface UserRepository extends JpaRepository<User, UUID>, JpaSpecificationExecutor<User> {

    @Query("""
            select u from User u
            where exists (
                select 1 from Application a
                where a.applicant = u
                  and a.status = pl.edu.agh.backend.application.ApplicationStatus.APPROVED
            )
            """)
    List<User> findApprovedAlumni();

    /** The ids of {@link #findApprovedAlumni}, for when only who they are matters. */
    @Query("""
            select u.id from User u
            where exists (
                select 1 from Application a
                where a.applicant = u
                  and a.status = pl.edu.agh.backend.application.ApplicationStatus.APPROVED
            )
            """)
    List<UUID> findApprovedAlumniIds();

    @Query("select u.id from User u")
    List<UUID> findAllIds();

    Optional<User> findByKeycloakId(String keycloakId);

    /**
     * Inserts the user's row unless it is already there. A concurrent first request of the same user inserting at
     * the same moment makes this wait for that one to finish and then do nothing: no duplicate key error, and the
     * row is there for the next read. Columns other than these take their database defaults.
     */
    @Modifying(flushAutomatically = true)
    @Query(value = """
                    insert into users (id, keycloak_id, created_at, updated_at)
                    values (:id, :keycloakId, now(), now())
                    on conflict (keycloak_id) do nothing
                    """, nativeQuery = true)
    void insertIfAbsent(@Param("id") UUID id, @Param("keycloakId") String keycloakId);

    List<User> findByDiscordIdIsNotNull();

    /** Whether a Discord account is stored for anyone but the given user. */
    boolean existsByDiscordIdAndIdNot(String discordId, UUID userId);

    @EntityGraph(attributePaths = "tags")
    Optional<User> findWithTagsByKeycloakId(String keycloakId);

    @EntityGraph(attributePaths = "tags")
    Optional<User> findWithTagsById(UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from User u where u.id = :id")
    void deleteNow(@Param("id") UUID id);

    /** Marks the welcome mail as sent; returns 0 when it already was, so it goes out once. */
    @Transactional
    @Modifying
    @Query(
            value = "update users set welcome_mail_sent_at = now() where id = :id and welcome_mail_sent_at is null",
            nativeQuery = true)
    int claimWelcomeMail(@Param("id") UUID id);

    @Transactional
    @Modifying
    @Query(value = "update users set welcome_mail_sent_at = null where id = :id", nativeQuery = true)
    void releaseWelcomeMail(@Param("id") UUID id);
}
