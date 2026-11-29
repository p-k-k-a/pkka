package pl.edu.agh.backend.post;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.UriComponentsBuilder;
import pl.edu.agh.backend.infrastructure.discord.DiscordAnnouncer;
import pl.edu.agh.backend.infrastructure.discord.DiscordAnnouncer.Announcement;
import pl.edu.agh.backend.infrastructure.discord.DiscordEmbed;

@Component
@RequiredArgsConstructor
public class DiscordPostPublisher {

    private final PostRepository postRepository;
    private final DiscordAnnouncer discordAnnouncer;

    @Value("${app.web.base-url}")
    private String webBaseUrl;

    @Async
    @TransactionalEventListener
    public void onPostCreated(PostCreatedEvent created) {
        sync(created.postId());
    }

    @Async
    @TransactionalEventListener
    public void onPostUpdated(PostUpdatedEvent updated) {
        sync(updated.postId());
    }

    @Async
    @TransactionalEventListener
    public void onPostDeleted(PostDeletedEvent deleted) {
        sync(deleted.postId());
    }

    private void sync(UUID postId) {
        discordAnnouncer.sync(postId, () -> postRepository.findById(postId).map(this::announcement));
    }

    private Announcement announcement(Post post) {
        List<DiscordEmbed.Field> fields = webBaseUrl.isBlank()
                ? List.of()
                : List.of(new DiscordEmbed.Field("Link", "[Czytaj na stronie](%s)".formatted(postPage(post))));
        return new Announcement(post.getTitle(), post.getContent(), fields, post.getCoverImageUrl());
    }

    private String postPage(Post post) {
        return UriComponentsBuilder.fromUriString(webBaseUrl)
                .pathSegment("announcements", post.getSlug())
                .toUriString();
    }
}
