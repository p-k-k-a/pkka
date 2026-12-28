package pl.edu.agh.backend.event;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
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
public class DiscordEventPublisher {

    private final EventRepository eventRepository;
    private final DiscordAnnouncer discordAnnouncer;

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

    private void sync(UUID eventId) {
        discordAnnouncer.sync(
                eventId,
                () -> eventRepository
                        .findById(eventId)
                        .filter(DiscordEventPublisher::belongsOnDiscord)
                        .map(this::announcement));
    }

    private static boolean belongsOnDiscord(Event event) {
        return switch (event.getAudience()) {
            case PUBLIC, ALL_ALUMNI -> true;
            case SPECIFIC_GROUP -> false;
        };
    }

    private Announcement announcement(Event event) {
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
        return new Announcement(event.getTitle(), event.getFullDescription(), fields, event.getCoverImageUrl());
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
}
