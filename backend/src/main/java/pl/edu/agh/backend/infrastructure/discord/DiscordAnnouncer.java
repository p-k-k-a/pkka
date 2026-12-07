package pl.edu.agh.backend.infrastructure.discord;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import pl.edu.agh.backend.infrastructure.discord.DiscordMessages.Attachment;
import pl.edu.agh.backend.storage.StorageService;

@Service
@RequiredArgsConstructor
@Slf4j
public class DiscordAnnouncer {

    private static final Pattern MARKDOWN_PICTURE = Pattern.compile("!\\[[^\\]]*]\\([^)]*\\)");
    private static final Pattern SMALL_HEADING = Pattern.compile("(?m)^#{4,6} ");
    private static final Pattern HORIZONTAL_RULE = Pattern.compile("(?m)^-{3,}\\s*$");

    private final DiscordAnnouncementRepository announcements;
    private final DiscordGuildSettingsRepository guildSettings;
    private final DiscordMessages discordMessages;
    private final StorageService storageService;

    // Synchronized so that an edit right after creating cannot race the announcement into a second post.
    public synchronized void sync(UUID subjectId, Supplier<Optional<Announcement>> current) {
        Optional<Announcement> announcement = current.get();
        Optional<DiscordAnnouncement> posted = announcements.findById(subjectId);
        if (announcement.isPresent() && posted.isPresent()) {
            Message message = message(announcement.get());
            discordMessages.edit(
                    posted.get().getChannelId(), posted.get().getMessageId(), message.embed(), message.cover());
        } else if (announcement.isPresent()) {
            post(subjectId, announcement.get());
        } else if (posted.isPresent()) {
            withdraw(posted.get());
        }
    }

    private void post(UUID subjectId, Announcement announcement) {
        Optional<DiscordGuildSettings> settings = guildSettings.findFirstBy();
        Optional<String> channelId = settings.flatMap(DiscordGuildSettings::getAnnouncementsChannelId);
        if (channelId.isEmpty()) {
            return;
        }
        String alumnRoleId =
                settings.flatMap(DiscordGuildSettings::getAlumnRoleId).orElse(null);
        Message message = message(announcement);
        discordMessages
                .post(channelId.get(), message.embed(), message.cover(), alumnRoleId)
                .ifPresent(messageId -> announcements.save(DiscordAnnouncement.builder()
                        .subjectId(subjectId)
                        .channelId(channelId.get())
                        .messageId(messageId)
                        .postedAt(Instant.now())
                        .build()));
    }

    private void withdraw(DiscordAnnouncement posted) {
        if (discordMessages.delete(posted.getChannelId(), posted.getMessageId())) {
            announcements.deleteById(posted.getSubjectId());
        }
    }

    private Message message(Announcement announcement) {
        Attachment cover = cover(announcement.cover());
        String image =
                cover != null ? "attachment://" + cover.filename() : storageService.resolveUrl(announcement.cover());
        DiscordEmbed embed = new DiscordEmbed(
                announcement.title(),
                forDiscord(announcement.description()),
                announcement.fields(),
                image == null ? null : new DiscordEmbed.Image(image));
        return new Message(embed, cover);
    }

    private Attachment cover(String key) {
        try {
            return storageService
                    .download(key)
                    .map(bytes -> new Attachment(key.substring(key.lastIndexOf('/') + 1), new ByteArrayResource(bytes)))
                    .orElse(null);
        } catch (RestClientException ex) {
            log.warn("Could not download the cover {}: {}", key, ex.getMessage());
            return null;
        }
    }

    private static String forDiscord(String description) {
        if (description == null) {
            return null;
        }
        String text = MARKDOWN_PICTURE.matcher(description).replaceAll("");
        text = SMALL_HEADING.matcher(text).replaceAll("### ");
        return HORIZONTAL_RULE.matcher(text).replaceAll("").strip();
    }

    public record Announcement(String title, String description, List<DiscordEmbed.Field> fields, String cover) {}

    private record Message(DiscordEmbed embed, Attachment cover) {}
}
