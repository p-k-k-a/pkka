package pl.edu.agh.backend.post;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.infrastructure.slug.SlugUtils;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.storage.AdminUploadPurpose;
import pl.edu.agh.backend.storage.InvalidFileException;
import pl.edu.agh.backend.storage.StorageService;
import pl.edu.agh.backend.user.CallerUserService;

@Service
@RequiredArgsConstructor
public class AdminPostService {

    private static final int MAX_STORED_COVER_LENGTH = 500;

    private final PostRepository postRepository;
    private final CallerUserService callerUserService;
    private final StorageService storageService;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public Page<AdminPostListItemResponse> list(Pageable pageable) {
        return postRepository
                .findAllByOrderByCreatedAtDesc(pageable)
                .map(post -> AdminPostListItemResponse.from(post, storageService.resolveUrl(post.getCoverImageUrl())));
    }

    @Transactional(readOnly = true)
    public AdminPostResponse get(UUID id) {
        return postRepository.findById(id).map(this::respond).orElseThrow(PostNotFoundException::new);
    }

    @Transactional
    public AdminPostResponse create(Caller caller, CreatePostRequest request) {
        Post post = new Post();
        post.setTitle(request.title());
        post.setSlug(SlugUtils.uniqueSlug(request.title(), postRepository::existsBySlug));
        post.setContent(storageService.toStoredContent(AdminUploadPurpose.POST_IMAGE, request.content(), null));
        post.setCoverImageUrl(coverImageReference(request.coverImageUrl(), null));
        post.setAuthor(callerUserService.getOrCreate(caller));
        if (request.audience() != null) {
            post.setAudience(request.audience());
        }
        Post created = postRepository.saveAndFlush(post);
        eventPublisher.publishEvent(new PostCreatedEvent(created.getId()));
        return respond(created);
    }

    @Transactional
    public AdminPostResponse update(UUID id, UpdatePostRequest request) {
        Post post = postRepository.findById(id).orElseThrow(PostNotFoundException::new);
        // Resolved before the post is touched: either can reject the request.
        String content =
                storageService.toStoredContent(AdminUploadPurpose.POST_IMAGE, request.content(), post.getContent());
        String coverImageUrl = coverImageReference(request.coverImageUrl(), post.getCoverImageUrl());
        post.setTitle(request.title());
        post.setContent(content);
        post.setCoverImageUrl(coverImageUrl);
        if (request.audience() != null) {
            post.setAudience(request.audience());
        }
        Post saved = postRepository.saveAndFlush(post);
        eventPublisher.publishEvent(new PostUpdatedEvent(saved.getId()));
        return respond(saved);
    }

    @Transactional
    public void delete(UUID id) {
        Post post = postRepository.findById(id).orElseThrow(PostNotFoundException::new);
        postRepository.delete(post);
        eventPublisher.publishEvent(new PostDeletedEvent(id));
    }

    private AdminPostResponse respond(Post post) {
        return AdminPostResponse.from(
                post,
                storageService.resolveContent(AdminUploadPurpose.POST_IMAGE, post.getContent()),
                storageService.resolveForEditing(post.getCoverImageUrl()));
    }

    /** External URL as is, or the key of an uploaded cover; a signed URL echoed back from a read is reduced to its key. */
    private String coverImageReference(String coverImageUrl, String current) {
        String reference = storageService.toStoredReference(AdminUploadPurpose.POST_COVER, coverImageUrl, current);
        if (reference != null && reference.length() > MAX_STORED_COVER_LENGTH) {
            throw new InvalidFileException("coverImageUrl is too long");
        }
        return reference;
    }
}
