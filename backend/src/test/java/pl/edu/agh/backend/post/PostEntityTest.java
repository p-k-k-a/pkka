package pl.edu.agh.backend.post;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import pl.edu.agh.backend.user.User;

class PostEntityTest {

    @Test
    void prePersistGeneratesSlugFromTitle() {
        Post post = new Post();
        post.setTitle("Welcome to AGH Alumni!");
        post.setContent("body");
        post.setAuthor(new User());

        post.onCreate();

        assertThat(post.getSlug()).isEqualTo("welcome-to-agh-alumni");
    }

    @Test
    void prePersistStampsPublishedAtOnce() {
        Post post = new Post();
        post.setTitle("Wpis");
        post.setContent("body");
        post.setAuthor(new User());

        post.onCreate();
        Instant firstPublishedAt = post.getPublishedAt();
        post.onCreate();

        assertThat(firstPublishedAt).isNotNull();
        assertThat(post.getPublishedAt()).isEqualTo(firstPublishedAt);
    }
}
