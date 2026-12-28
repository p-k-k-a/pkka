package pl.edu.agh.backend.post;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.infrastructure.discord.DiscordAnnouncementRepository;
import pl.edu.agh.backend.infrastructure.discord.DiscordEmbed;
import pl.edu.agh.backend.infrastructure.discord.DiscordMessages;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.security.Roles;

@SpringBootTest(properties = {"app.notifications.reminder-cron=-", "app.notifications.receipt-cron=-"})
@Testcontainers
@Import(DiscordPostPublisherTest.TestSecurityBeans.class)
class DiscordPostPublisherTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    private static final String CHANNEL_ID = "444444444444444444";
    private static final String MESSAGE_ID = "555555555555555555";
    private static final String ROLE_ID = "666666666666666666";

    private static final long TIMEOUT_MS = 5000;

    @MockitoBean
    private DiscordMessages discordMessages;

    @Autowired
    private AdminPostService adminPostService;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private DiscordAnnouncementRepository announcementRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final Caller admin = new Caller(UUID.randomUUID().toString(), Set.of(Roles.ADMIN));

    @BeforeEach
    void setUp() {
        announcementRepository.deleteAll();
        jdbcTemplate.update("DELETE FROM discord_settings");
        jdbcTemplate.update(
                "INSERT INTO discord_settings (guild_id, announcements_channel_id) VALUES (?, ?)",
                "111111111111111111",
                CHANNEL_ID);
        when(discordMessages.post(any(), any(), any(), any())).thenReturn(Optional.of(MESSAGE_ID));
        when(discordMessages.delete(any(), any())).thenReturn(true);
    }

    @Test
    void aNewPostIsAnnouncedWithALinkToItsPage() {
        UUID id = create("Zjazd absolwentów", "Zapraszamy na zjazd.");
        String slug = postRepository.findById(id).orElseThrow().getSlug();

        ArgumentCaptor<DiscordEmbed> embed = ArgumentCaptor.forClass(DiscordEmbed.class);
        verify(discordMessages, timeout(TIMEOUT_MS)).post(eq(CHANNEL_ID), embed.capture(), isNull(), isNull());
        assertThat(embed.getValue().title()).isEqualTo("Zjazd absolwentów");
        assertThat(embed.getValue().description()).isEqualTo("Zapraszamy na zjazd.");
        assertThat(embed.getValue().fields())
                .extracting(DiscordEmbed.Field::name, DiscordEmbed.Field::value)
                .containsExactly(
                        tuple("Link", "[Czytaj na stronie](http://localhost:3000/announcements/" + slug + ")"));
        awaitUntil(() -> announcementRepository.existsById(id));
    }

    @Test
    void aNewPostPingsTheAlumniRoleSetUpOnDiscord() {
        jdbcTemplate.update("UPDATE discord_settings SET alumn_role_id = ?", ROLE_ID);

        create("Zjazd absolwentów", "Zapraszamy na zjazd.");

        verify(discordMessages, timeout(TIMEOUT_MS)).post(eq(CHANNEL_ID), any(), any(), eq(ROLE_ID));
    }

    @Test
    void aPostsCoverIsShownInItsMessage() {
        adminPostService.create(
                admin,
                new CreatePostRequest(
                        "Zjazd absolwentów",
                        "Zapraszamy na zjazd.",
                        "https://example.com/cover.jpg",
                        PostAudience.PUBLIC));

        ArgumentCaptor<DiscordEmbed> embed = ArgumentCaptor.forClass(DiscordEmbed.class);
        verify(discordMessages, timeout(TIMEOUT_MS)).post(eq(CHANNEL_ID), embed.capture(), isNull(), any());
        assertThat(embed.getValue().image().url()).isEqualTo("https://example.com/cover.jpg");
    }

    @Test
    void picturesAreLeftOutOfTheMessage() {
        create("Galeria", "Zdjęcia z gali:\n\n![scena](posts/content/scena.jpg)");

        ArgumentCaptor<DiscordEmbed> embed = ArgumentCaptor.forClass(DiscordEmbed.class);
        verify(discordMessages, timeout(TIMEOUT_MS)).post(eq(CHANNEL_ID), embed.capture(), any(), any());
        assertThat(embed.getValue().description()).isEqualTo("Zdjęcia z gali:");
    }

    @Test
    void headingsAndRulesDiscordLacksAreTurnedIntoWhatItHas() {
        create("Plan", "#### Program\n\nPowitanie\n\n---\n\n###### Po spotkaniu");

        ArgumentCaptor<DiscordEmbed> embed = ArgumentCaptor.forClass(DiscordEmbed.class);
        verify(discordMessages, timeout(TIMEOUT_MS)).post(eq(CHANNEL_ID), embed.capture(), any(), any());
        assertThat(embed.getValue().description())
                .startsWith("### Program")
                .contains("### Po spotkaniu")
                .doesNotContain("####", "---");
    }

    @Test
    void editingAnAnnouncedPostEditsItsMessage() {
        UUID id = createAnnounced();

        adminPostService.update(id, new UpdatePostRequest("Nowy tytuł", "Nowa treść", null, PostAudience.PUBLIC));

        ArgumentCaptor<DiscordEmbed> embed = ArgumentCaptor.forClass(DiscordEmbed.class);
        verify(discordMessages, timeout(TIMEOUT_MS)).edit(eq(CHANNEL_ID), eq(MESSAGE_ID), embed.capture(), isNull());
        assertThat(embed.getValue().title()).isEqualTo("Nowy tytuł");
    }

    @Test
    void deletingAnAnnouncedPostTakesItsMessageDown() {
        UUID id = createAnnounced();

        adminPostService.delete(id);

        verify(discordMessages, timeout(TIMEOUT_MS)).delete(CHANNEL_ID, MESSAGE_ID);
        awaitUntil(() -> !announcementRepository.existsById(id));
    }

    private UUID create(String title, String content) {
        return adminPostService
                .create(admin, new CreatePostRequest(title, content, null, PostAudience.PUBLIC))
                .id();
    }

    private UUID createAnnounced() {
        UUID id = create("Zjazd absolwentów", "Zapraszamy na zjazd.");
        awaitUntil(() -> announcementRepository.existsById(id));
        return id;
    }

    private static void awaitUntil(BooleanSupplier condition) {
        long deadline = System.currentTimeMillis() + TIMEOUT_MS;
        while (System.currentTimeMillis() < deadline) {
            if (condition.getAsBoolean()) {
                return;
            }
            try {
                Thread.sleep(50);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        throw new AssertionError("condition was not met within %d ms".formatted(TIMEOUT_MS));
    }

    @TestConfiguration
    static class TestSecurityBeans {
        @Bean
        ClientRegistrationRepository clientRegistrationRepository() {
            return mock(ClientRegistrationRepository.class);
        }

        @Bean
        JwtDecoder jwtDecoder() {
            return mock(JwtDecoder.class);
        }
    }
}
