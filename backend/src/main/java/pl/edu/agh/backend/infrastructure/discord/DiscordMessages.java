package pl.edu.agh.backend.infrastructure.discord;

import static org.springframework.http.HttpHeaders.AUTHORIZATION;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
@Slf4j
public class DiscordMessages {

    private static final String CHANNEL_MESSAGES_URI = "https://discord.com/api/v10/channels/{channelId}/messages";
    private static final String MESSAGE_URI = CHANNEL_MESSAGES_URI + "/{messageId}";

    private final RestClient restClient;
    private final DiscordProperties discord;

    public DiscordMessages(@Qualifier("discordRestClient") RestClient restClient, DiscordProperties discord) {
        this.restClient = restClient;
        this.discord = discord;
    }

    public Optional<String> post(String channelId, DiscordEmbed embed) {
        return post(channelId, embed, null, null);
    }

    public Optional<String> post(String channelId, DiscordEmbed embed, Attachment attachment, String pingedRoleId) {
        // Retried under the same nonce, Discord returns the message it already created instead of a duplicate.
        Map<String, Object> message =
                new HashMap<>(Map.of("embeds", List.of(embed), "nonce", nonce(), "enforce_nonce", true));
        if (pingedRoleId != null) {
            message.put("content", "<@&" + pingedRoleId + ">");
            message.put("allowed_mentions", Map.of("roles", List.of(pingedRoleId)));
        }
        Supplier<String> attempt = () -> withBody(
                        restClient
                                .post()
                                .uri(CHANNEL_MESSAGES_URI, channelId)
                                .header(AUTHORIZATION, "Bot " + discord.botToken()),
                        message,
                        attachment)
                .exchange(
                        (request, response) -> switch (response.getStatusCode().value()) {
                            case 200 -> messageId(response.bodyTo(PostedMessage.class));
                            default -> throw refused(response.getStatusCode());
                        });
        return send("post to channel " + channelId, () -> {
            try {
                return attempt.get();
            } catch (ResourceAccessException ex) {
                log.info("Discord did not answer a post to channel {} in time, asking again", channelId);
                return attempt.get();
            }
        });
    }

    public void edit(String channelId, String messageId, DiscordEmbed embed, Attachment attachment) {
        Map<String, Object> message = Map.of(
                "embeds", List.of(embed), "attachments", attachment == null ? List.of() : List.of(Map.of("id", 0)));
        send(
                "edit message " + messageId,
                () -> withBody(
                                restClient
                                        .patch()
                                        .uri(MESSAGE_URI, channelId, messageId)
                                        .header(AUTHORIZATION, "Bot " + discord.botToken()),
                                message,
                                attachment)
                        .exchange((request, response) -> switch (response.getStatusCode()
                                .value()) {
                            case 200 -> true;
                            default -> throw refused(response.getStatusCode());
                        }));
    }

    private static RestClient.RequestBodySpec withBody(
            RestClient.RequestBodySpec request, Map<String, Object> message, Attachment attachment) {
        if (attachment == null) {
            return request.contentType(MediaType.APPLICATION_JSON).body(message);
        }
        MultipartBodyBuilder parts = new MultipartBodyBuilder();
        parts.part("payload_json", message, MediaType.APPLICATION_JSON);
        parts.part("files[0]", attachment.content()).filename(attachment.filename());
        return request.contentType(MediaType.MULTIPART_FORM_DATA).body(parts.build());
    }

    public boolean delete(String channelId, String messageId) {
        return send(
                        "delete message " + messageId,
                        () -> restClient
                                .delete()
                                .uri(MESSAGE_URI, channelId, messageId)
                                .header(AUTHORIZATION, "Bot " + discord.botToken())
                                .exchange((request, response) -> switch (response.getStatusCode()
                                        .value()) {
                                    case 204, 404 -> true;
                                    default -> throw refused(response.getStatusCode());
                                }))
                .orElse(false);
    }

    private <T> Optional<T> send(String action, Supplier<T> call) {
        if (!discord.hasBotToken()) {
            log.debug("Discord bot token is not configured, cannot {}", action);
            return Optional.empty();
        }
        try {
            return Optional.ofNullable(call.get());
        } catch (RestClientException ex) {
            log.warn("Discord would not let us {}: {}", action, ex.getMessage());
            return Optional.empty();
        }
    }

    private static String nonce() {
        return Long.toString(ThreadLocalRandom.current().nextLong(Long.MAX_VALUE), Character.MAX_RADIX);
    }

    private static String messageId(PostedMessage posted) {
        if (posted == null || posted.id() == null) {
            throw new RestClientException("Discord accepted a message without saying its id");
        }
        return posted.id();
    }

    private static RestClientException refused(HttpStatusCode status) {
        return new RestClientException("Discord returned " + status);
    }

    public record Attachment(String filename, Resource content) {}

    private record PostedMessage(String id) {}
}
