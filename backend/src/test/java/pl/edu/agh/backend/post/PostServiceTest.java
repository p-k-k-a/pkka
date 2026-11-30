package pl.edu.agh.backend.post;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.storage.AdminUploadPurpose;
import pl.edu.agh.backend.storage.StorageService;
import pl.edu.agh.backend.user.User;

@ExtendWith(MockitoExtension.class)
class PostServiceTest {

    @Mock
    private PostRepository postRepository;

    @Mock
    private StorageService storageService;

    @InjectMocks
    private PostService postService;

    @Test
    void findAllPublishedMapsTheVisiblePosts() {
        Post post = new Post();
        post.setTitle("Hello");
        post.setContent("Body");
        post.setAuthor(new User());
        when(postRepository.findAllByAudienceInOrderByPublishedAtDesc(
                        EnumSet.of(PostAudience.PUBLIC), PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(List.of(post)));

        var page = postService.findAllPublished(Caller.anonymous(), PageRequest.of(0, 10));

        org.assertj.core.api.Assertions.assertThat(page.getContent()).hasSize(1);
        org.assertj.core.api.Assertions.assertThat(page.getContent().getFirst().title())
                .isEqualTo("Hello");
    }

    @Test
    void findPublishedBySlugServesContentAndCoverResolvedByStorage() {
        Post post = new Post();
        post.setTitle("Hello");
        post.setContent("![a](posts/images/key.png)");
        post.setCoverImageUrl("covers/posts/key.png");
        when(postRepository.findBySlugAndAudienceIn("hello", EnumSet.of(PostAudience.PUBLIC)))
                .thenReturn(Optional.of(post));
        when(storageService.resolveContent(AdminUploadPurpose.POST_IMAGE, "![a](posts/images/key.png)"))
                .thenReturn("![a](https://signed/image)");
        when(storageService.resolveUrl("covers/posts/key.png")).thenReturn("https://signed/cover");

        PostResponse response = postService.findPublishedBySlug("hello", Caller.anonymous());

        org.assertj.core.api.Assertions.assertThat(response.content()).isEqualTo("![a](https://signed/image)");
        org.assertj.core.api.Assertions.assertThat(response.coverImageUrl()).isEqualTo("https://signed/cover");
    }

    @Test
    void findPublishedBySlugThrowsWhenMissing() {
        when(postRepository.findBySlugAndAudienceIn("missing", EnumSet.of(PostAudience.PUBLIC)))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> postService.findPublishedBySlug("missing", Caller.anonymous()))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    org.assertj.core.api.Assertions.assertThat(
                                    rse.getStatusCode().value())
                            .isEqualTo(HttpStatus.NOT_FOUND.value());
                });
    }
}
