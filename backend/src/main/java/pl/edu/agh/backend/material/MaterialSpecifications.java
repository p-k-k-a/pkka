package pl.edu.agh.backend.material;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.Set;
import java.util.UUID;
import java.util.function.BiFunction;
import lombok.experimental.UtilityClass;
import org.springframework.data.jpa.domain.Specification;
import pl.edu.agh.backend.event.Audience;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventVisibility;
import pl.edu.agh.backend.infrastructure.persistence.LikePatterns;
import pl.edu.agh.backend.security.Caller;

/**
 * Filters over {@link Material}. The linked event is reached by a subquery on {@code eventId}: {@code Event}'s
 * {@code @SQLRestriction} is part of that subquery, so a soft-deleted event never matches, while the material
 * still carries its id. That difference is what tells "event deleted" from "no event".
 */
@UtilityClass
public class MaterialSpecifications {

    public Specification<Material> hasType(MaterialType type) {
        return (root, query, cb) -> type == null ? null : cb.equal(root.get("type"), type);
    }

    public Specification<Material> hasEventId(UUID eventId) {
        return (root, query, cb) -> eventId == null ? null : cb.equal(root.get("eventId"), eventId);
    }

    /** Matches the material's own title and description, and the title of its event. */
    public Specification<Material> matchesQuery(String rawQuery) {
        return (root, query, cb) -> {
            if (rawQuery == null || rawQuery.isBlank()) {
                return null;
            }
            String pattern = LikePatterns.contains(rawQuery.trim());
            return cb.or(
                    cb.like(cb.lower(root.get("title")), pattern, LikePatterns.ESCAPE),
                    cb.like(cb.lower(root.get("description")), pattern, LikePatterns.ESCAPE),
                    linkedEventMatches(
                            root,
                            query,
                            cb,
                            (event, b) -> b.like(b.lower(event.get("title")), pattern, LikePatterns.ESCAPE)));
        };
    }

    /**
     * A material linked to an event is exactly as visible as that event (mirrors {@link
     * EventVisibility#isVisibleTo}), so alumni-only or group-restricted events don't leak their materials to
     * callers who couldn't see the event itself. A material that was never linked, or was unlinked by an
     * admin, is visible to its own audience.
     *
     * <p>A material whose event has been soft-deleted is hidden: nothing says any more who was allowed to see
     * it, and falling back to the material's own audience could hand an alumni-only recording to everyone. It
     * stays in the admin list, where it can be given another event or none.
     */
    public Specification<Material> visibleTo(Caller caller) {
        Set<Audience> visibleAudiences = EventVisibility.audiencesOf(caller);
        return (root, query, cb) -> cb.or(
                cb.and(cb.isNull(root.get("eventId")), root.get("audience").in(visibleAudiences)),
                linkedEventMatches(
                        root, query, cb, (event, b) -> event.get("audience").in(visibleAudiences)));
    }

    /** Whether the material's event exists (is not deleted) and satisfies {@code condition}. */
    private Predicate linkedEventMatches(
            Root<Material> root,
            CriteriaQuery<?> query,
            CriteriaBuilder cb,
            BiFunction<Root<Event>, CriteriaBuilder, Predicate> condition) {
        Subquery<Integer> linked = query.subquery(Integer.class);
        Root<Event> event = linked.from(Event.class);
        linked.select(cb.literal(1)).where(cb.equal(event.get("id"), root.get("eventId")), condition.apply(event, cb));
        return cb.exists(linked);
    }
}
