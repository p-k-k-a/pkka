package pl.edu.agh.backend.post;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PostRepository extends JpaRepository<Post, UUID> {

    @EntityGraph(attributePaths = "author")
    Page<Post> findAllByAudienceInOrderByPublishedAtDesc(Collection<PostAudience> audiences, Pageable pageable);

    @EntityGraph(attributePaths = "author")
    Optional<Post> findBySlugAndAudienceIn(String slug, Collection<PostAudience> audiences);

    /** Admin view - every post, newest first. */
    @EntityGraph(attributePaths = "author")
    Page<Post> findAllByOrderByCreatedAtDesc(Pageable pageable);

    boolean existsBySlug(String slug);
}
