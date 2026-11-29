package pl.edu.agh.backend.post;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.infrastructure.slug.SlugUtils;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.user.CallerUserService;

@Service
@RequiredArgsConstructor
public class AdminPostService {

    private final PostRepository postRepository;
    private final CallerUserService callerUserService;

    @Transactional(readOnly = true)
    public Page<AdminPostListItemResponse> list(Pageable pageable) {
        return postRepository.findAllByOrderByCreatedAtDesc(pageable).map(AdminPostListItemResponse::from);
    }

    @Transactional(readOnly = true)
    public AdminPostResponse get(UUID id) {
        return postRepository.findById(id).map(AdminPostResponse::from).orElseThrow(PostNotFoundException::new);
    }

    @Transactional
    public AdminPostResponse create(Caller caller, CreatePostRequest request) {
        Post post = new Post();
        post.setTitle(request.title());
        post.setSlug(SlugUtils.uniqueSlug(request.title(), postRepository::existsBySlug));
        post.setContent(request.content());
        post.setAuthor(callerUserService.getOrCreate(caller));
        if (request.audience() != null) {
            post.setAudience(request.audience());
        }
        return AdminPostResponse.from(postRepository.saveAndFlush(post));
    }

    @Transactional
    public AdminPostResponse update(UUID id, UpdatePostRequest request) {
        Post post = postRepository.findById(id).orElseThrow(PostNotFoundException::new);
        post.setTitle(request.title());
        post.setContent(request.content());
        if (request.audience() != null) {
            post.setAudience(request.audience());
        }
        return AdminPostResponse.from(postRepository.saveAndFlush(post));
    }

    @Transactional
    public void delete(UUID id) {
        Post post = postRepository.findById(id).orElseThrow(PostNotFoundException::new);
        postRepository.delete(post);
    }
}
