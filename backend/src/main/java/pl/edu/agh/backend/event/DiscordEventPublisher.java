package pl.edu.agh.backend.event;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;
import pl.edu.agh.backend.infrastructure.discord.DiscordEmbed;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildSettings;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildSettingsRepository;
import pl.edu.agh.backend.infrastructure.discord.DiscordMessages;
import pl.edu.agh.backend.infrastructure.discord.DiscordMessages.Attachment;
import pl.edu.agh.backend.storage.StorageService;

@Component
@RequiredArgsConstructor
@Slf4j
public class DiscordEventPublisher {

    private static final Pattern MARKDOWN_PICTURE = Pattern.compile("!\\[[^\\]]*]\\([^)]*\\)");

    private final EventRepository eventRepository;
    private final EventDiscordPostRepository postRepository;
    private final DiscordGuildSettingsRepository guildSettings;
    private final DiscordMessages discordMessages;
    private final StorageService storageService;

    @Value("${app.web.base-url}")
    private String webBaseUrl;

    @Async
    @TransactionalEventListener
    public void onEventCreated(EventCreatedEvent created) {
        sync(created.eventId());
    }

    @Async
    @TransactionalEventListener
    public void onEventUpdated(EventUpdatedEvent updated) {
        sync(updated.eventId());
    }

    @Async
    @TransactionalEventListener
    public void onEventDeleted(EventDeletedEvent deleted) {
        sync(deleted.eventId());
    }

    // Synchronized so that an edit right after creating an event cannot race its announcement into a second post.
    private synchronized void sync(UUID eventId) {
        Optional<Event> event = eventRepository.findById(eventId).filter(DiscordEventPublisher::belongsOnDiscord);
        Optional<EventDiscordPost> post = postRepository.findById(eventId);
        if (event.isPresent() && post.isPresent()) {
            Announcement announcement = announcement(event.get());
            discordMessages.edit(
                    post.get().getChannelId(), post.get().getMessageId(), announcement.embed(), announcement.cover());
        } else if (event.isPresent()) {
            announce(event.get());
        } else if (post.isPresent()) {
            withdraw(post.get());
        }
    }

    private static boolean belongsOnDiscord(Event event) {
        return switch (event.getAudience()) {
            case PUBLIC, ALL_ALUMNI -> true;
            case SPECIFIC_GROUP -> false;
        };
    }

    private void announce(Event event) {
        Optional<String> channelId =
                guildSettings.findFirstBy().flatMap(DiscordGuildSettings::getAnnouncementsChannelId);
        if (channelId.isEmpty()) {
            return;
        }
        Announcement announcement = announcement(event);
        discordMessages
                .post(channelId.get(), announcement.embed(), announcement.cover())
                .ifPresent(messageId -> postRepository.save(EventDiscordPost.builder()
                        .eventId(event.getId())
                        .channelId(channelId.get())
                        .messageId(messageId)
                        .postedAt(Instant.now())
                        .build()));
    }

    private void withdraw(EventDiscordPost post) {
        if (discordMessages.delete(post.getChannelId(), post.getMessageId())) {
            postRepository.deleteById(post.getEventId());
        }
    }

    private Attachment cover(Event event) {
        String key = event.getCoverImageUrl();
        try {
            return storageService
                    .download(key)
                    .map(bytes -> new Attachment(key.substring(key.lastIndexOf('/') + 1), new ByteArrayResource(bytes)))
                    .orElse(null);
        } catch (RestClientException ex) {
            log.warn("Could not download the cover of event {}: {}", event.getSlug(), ex.getMessage());
            return null;
        }
    }

    private Announcement announcement(Event event) {
        Attachment cover = cover(event);
        List<DiscordEmbed.Field> fields = new ArrayList<>();
        fields.add(new DiscordEmbed.Field(
                "Termin", "<t:%d:F>".formatted(event.getStartsAt().getEpochSecond())));
        fields.add(new DiscordEmbed.Field("Forma", form(event.getType())));
        Optional.ofNullable(event.getLocation())
                .filter(location -> !location.isBlank() && event.getType() != EventType.ONLINE)
                .ifPresent(location -> fields.add(new DiscordEmbed.Field("Miejsce", location)));
        if (!webBaseUrl.isBlank()) {
            fields.add(new DiscordEmbed.Field("Link", "[Zobacz na stronie](%s)".formatted(eventPage(event))));
        }
        String image = cover != null
                ? "attachment://" + cover.filename()
                : storageService.resolveUrl(event.getCoverImageUrl());
        DiscordEmbed embed = new DiscordEmbed(
                event.getTitle(),
                withoutPictures(event.getFullDescription()),
                fields,
                image == null ? null : new DiscordEmbed.Image(image));
        return new Announcement(embed, cover);
    }

    /** {@code ref} tells the web page the visitor came from Discord, so a sign-up there is counted as such. */
    private String eventPage(Event event) {
        return UriComponentsBuilder.fromUriString(webBaseUrl)
                .pathSegment("events", event.getSlug())
                .queryParam("ref", "discord")
                .toUriString();
    }

    private static String form(EventType type) {
        return switch (type) {
            case ONLINE -> "Online";
            case IN_PERSON -> "Stacjonarnie";
            case HYBRID -> "Hybrydowo";
        };
    }

    private record Announcement(DiscordEmbed embed, Attachment cover) {}

    /** Pictures in the description are stored as keys of a private bucket: nothing Discord could show. */
    private static String withoutPictures(String description) {
        return description == null
                ? null
                : MARKDOWN_PICTURE.matcher(description).replaceAll("").strip();
    }
}
