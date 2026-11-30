package pl.edu.agh.backend.post;

import java.util.EnumSet;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.security.Roles;
import pl.edu.agh.backend.storage.AdminUploadPurpose;
import pl.edu.agh.backend.storage.StorageService;

@Service
@RequiredArgsConstructor
public class PostService {

    private final PostRepository postRepository;
    private final StorageService storageService;

    @Transactional(readOnly = true)
    public Page<PostSummaryResponse> findAllPublished(Caller caller, Pageable pageable) {
        return postRepository
                .findAllByAudienceInOrderByPublishedAtDesc(audiencesOf(caller), pageable)
                .map(post -> PostSummaryResponse.from(post, storageService.resolveUrl(post.getCoverImageUrl())));
    }

    @Transactional(readOnly = true)
    public PostResponse findPublishedBySlug(String slug, Caller caller) {
        return postRepository
                .findBySlugAndAudienceIn(slug, audiencesOf(caller))
                .map(post -> PostResponse.from(
                        post,
                        storageService.resolveContent(AdminUploadPurpose.POST_IMAGE, post.getContent()),
                        storageService.resolveUrl(post.getCoverImageUrl())))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    static Set<PostAudience> audiencesOf(Caller caller) {
        return caller.hasRole(Roles.VERIFIED_ALUMN) || caller.hasRole(Roles.ADMIN)
                ? EnumSet.allOf(PostAudience.class)
                : EnumSet.of(PostAudience.PUBLIC);
    }
}
