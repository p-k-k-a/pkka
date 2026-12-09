package pl.edu.agh.backend.event;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EventRepository extends JpaRepository<Event, UUID>, JpaSpecificationExecutor<Event> {

    @EntityGraph(attributePaths = "tags")
    @Override
    @NullMarked
    Optional<Event> findById(UUID id);

    @EntityGraph(attributePaths = "tags")
    Optional<Event> findBySlug(String slug);

    boolean existsBySlug(String slug);

    /** Titles of the events that still exist; a soft-deleted one is simply missing from the result. */
    @Query("select e.id as id, e.title as title from Event e where e.id in :ids")
    List<EventTitle> findTitlesByIdIn(@Param("ids") Collection<UUID> ids);

    record EventTitle(UUID id, String title) {}

    /** {@code SELECT ... FOR UPDATE} — the serialization point for seat booking. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Event> findForUpdateById(UUID id);
}
