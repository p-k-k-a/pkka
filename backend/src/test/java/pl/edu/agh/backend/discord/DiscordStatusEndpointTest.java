package pl.edu.agh.backend.discord;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildMembership;
import pl.edu.agh.backend.infrastructure.discord.DiscordInvites;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUnavailableException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService.LoginMethods;
import pl.edu.agh.backend.support.JwtTestSupport;
import pl.edu.agh.backend.support.TestSecurityConfig;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Import(TestSecurityConfig.class)
class DiscordStatusEndpointTest {

    private static final String MY_DISCORD = "/api/me/discord";
    private static final String INVITE_URL = "https://discord.gg/abc123";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @MockitoBean
    private DiscordGuildMembership guildMembership;

    @MockitoBean
    private DiscordRoleSync roleSync;

    @MockitoBean
    private DiscordInvites invites;

    @MockitoBean
    private KeycloakUserService keycloakUserService;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    private User anna;

    @BeforeEach
    void setUp() {
        anna = user(String.valueOf(System.nanoTime()));
        given(guildMembership.isConfigured()).willReturn(true);
        given(invites.inviteUrl()).willReturn(Optional.of(INVITE_URL));
        given(keycloakUserService.hasLoginMethodBesidesDiscord(any())).willReturn(true);
        // Keycloak agrees with our copy and the user has a password, unless a test says otherwise.
        given(keycloakUserService.loginMethods(any()))
                .willAnswer(call -> new LoginMethods(
                        userRepository.findByKeycloakId(call.getArgument(0)).map(User::getDiscordId), true));
    }

    @Test
    void userWithoutDiscordIsNotLinked() throws Exception {
        statusOf(user(null))
                .andExpect(jsonPath("$.status").value("NOT_LINKED"))
                .andExpect(jsonPath("$.inviteUrl").doesNotExist())
                .andExpect(jsonPath("$.canUnlink").value(false));

        verify(roleSync, never()).sync(any());
        verify(keycloakUserService, never()).hasLoginMethodBesidesDiscord(any());
    }

    @Test
    void discordLinkedInTheAccountConsoleCountsWithoutSigningInAgain() throws Exception {
        User bob = user(null);
        given(keycloakUserService.loginMethods(bob.getKeycloakId()))
                .willReturn(new LoginMethods(Optional.of("777888999000111222"), true));
        given(roleSync.sync(any())).willReturn(DiscordStatus.ON_SERVER);

        statusOf(bob).andExpect(jsonPath("$.status").value("ON_SERVER"));

        assertThat(userRepository.findById(bob.getId()).orElseThrow().getDiscordId())
                .isEqualTo("777888999000111222");
    }

    @Test
    void memberOfTheServerGetsTheirRolesSyncedAndNoInvite() throws Exception {
        given(roleSync.sync(any())).willReturn(DiscordStatus.ON_SERVER);

        statusOf(anna)
                .andExpect(jsonPath("$.status").value("ON_SERVER"))
                .andExpect(jsonPath("$.inviteUrl").doesNotExist())
                .andExpect(jsonPath("$.canUnlink").value(true));

        verify(roleSync).sync(anna);
    }

    @Test
    void userOutsideTheServerGetsAnInvite() throws Exception {
        given(roleSync.sync(any())).willReturn(DiscordStatus.NOT_ON_SERVER);

        statusOf(anna)
                .andExpect(jsonPath("$.status").value("NOT_ON_SERVER"))
                .andExpect(jsonPath("$.inviteUrl").value(INVITE_URL));
    }

    @Test
    void unreachableDiscordIsUnknownRatherThanAnError() throws Exception {
        given(roleSync.sync(any())).willThrow(new RestClientException("Discord is down"));

        statusOf(anna).andExpect(jsonPath("$.status").value("UNKNOWN"));
    }

    @Test
    void discordThatIsNotSetUpIsUnknown() throws Exception {
        given(guildMembership.isConfigured()).willReturn(false);

        statusOf(anna).andExpect(jsonPath("$.status").value("UNKNOWN"));

        verify(roleSync, never()).sync(any());
    }

    @Test
    void asksDiscordAtMostOnceAMinutePerUser() throws Exception {
        given(roleSync.sync(any())).willReturn(DiscordStatus.ON_SERVER);

        statusOf(anna);
        statusOf(anna).andExpect(jsonPath("$.status").value("ON_SERVER"));

        verify(roleSync, times(1)).sync(any());
    }

    @Test
    void discordAsTheOnlyLoginMethodCannotBeUnlinked() throws Exception {
        given(roleSync.sync(any())).willReturn(DiscordStatus.ON_SERVER);
        given(keycloakUserService.loginMethods(anna.getKeycloakId()))
                .willReturn(new LoginMethods(Optional.of(anna.getDiscordId()), false));

        statusOf(anna).andExpect(jsonPath("$.canUnlink").value(false));
    }

    @Test
    void loginMethodsKeycloakCannotTellMakeUnlinkingUnavailable() throws Exception {
        given(guildMembership.isConfigured()).willReturn(false);
        given(keycloakUserService.loginMethods(anna.getKeycloakId()))
                .willThrow(new KeycloakUnavailableException("down", new RuntimeException()));

        statusOf(anna)
                .andExpect(jsonPath("$.status").value("UNKNOWN"))
                .andExpect(jsonPath("$.canUnlink").value(false));
    }

    @Test
    void aKeycloakOutageIsAskedAgainOnTheNextCall() throws Exception {
        given(roleSync.sync(any())).willReturn(DiscordStatus.ON_SERVER);
        given(keycloakUserService.loginMethods(anna.getKeycloakId()))
                .willThrow(new KeycloakUnavailableException("down", new RuntimeException()))
                .willReturn(new LoginMethods(Optional.of(anna.getDiscordId()), true));

        statusOf(anna).andExpect(jsonPath("$.canUnlink").value(false));
        statusOf(anna).andExpect(jsonPath("$.canUnlink").value(true));
    }

    @Test
    void discordUnlinkedInTheAccountConsoleIsForgottenWithoutSigningInAgain() throws Exception {
        given(keycloakUserService.loginMethods(anna.getKeycloakId()))
                .willReturn(new LoginMethods(Optional.empty(), true));

        statusOf(anna).andExpect(jsonPath("$.status").value("NOT_LINKED"));

        assertThat(userRepository.findById(anna.getId()).orElseThrow().getDiscordId())
                .isNull();
        verify(roleSync, never()).sync(any());
    }

    @Test
    void unlinkRemovesTheLinkInKeycloakThenTheOldAccountsRoles() throws Exception {
        String linked = anna.getDiscordId();
        given(roleSync.sync(any())).willReturn(DiscordStatus.ON_SERVER);
        statusOf(anna).andExpect(jsonPath("$.status").value("ON_SERVER"));

        unlink(anna).andExpect(status().isNoContent());

        verify(keycloakUserService).unlinkDiscord(anna.getKeycloakId());
        assertThat(userRepository.findById(anna.getId()).orElseThrow().getDiscordId())
                .isNull();
        verify(roleSync, never()).removeManagedRoles(any());

        TestTransaction.flagForCommit();
        TestTransaction.end();
        verify(roleSync).removeManagedRoles(linked);
        statusOf(anna).andExpect(jsonPath("$.status").value("NOT_LINKED"));
    }

    @Test
    void unlinkRefusesWhenDiscordIsTheOnlyLoginMethod() throws Exception {
        given(keycloakUserService.hasLoginMethodBesidesDiscord(anna.getKeycloakId()))
                .willReturn(false);

        unlink(anna).andExpect(status().isConflict());

        verify(keycloakUserService, never()).unlinkDiscord(any());
        assertThat(userRepository.findById(anna.getId()).orElseThrow().getDiscordId())
                .isNotNull();
    }

    @Test
    void unlinkKeepsOurCopyWhenKeycloakFails() throws Exception {
        doThrow(new KeycloakUnavailableException("down", new RuntimeException()))
                .when(keycloakUserService)
                .unlinkDiscord(anna.getKeycloakId());

        unlink(anna).andExpect(status().isBadGateway());

        assertThat(userRepository.findById(anna.getId()).orElseThrow().getDiscordId())
                .isNotNull();
    }

    @Test
    void unlinkWithoutALinkedAccountIsDone() throws Exception {
        User bob = user(null);

        unlink(bob).andExpect(status().isNoContent());

        verify(keycloakUserService).unlinkDiscord(bob.getKeycloakId());
    }

    @Test
    void unlinkRequiresLogin() throws Exception {
        mockMvc.perform(delete(MY_DISCORD).with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test
    void requiresLogin() throws Exception {
        mockMvc.perform(get(MY_DISCORD)).andExpect(status().isUnauthorized());
    }

    private ResultActions statusOf(User user) throws Exception {
        return mockMvc.perform(get(MY_DISCORD).with(JwtTestSupport.asUser(user.getKeycloakId())))
                .andExpect(status().isOk());
    }

    private ResultActions unlink(User user) throws Exception {
        return mockMvc.perform(delete(MY_DISCORD)
                .with(JwtTestSupport.asUser(user.getKeycloakId()))
                .with(csrf()));
    }

    private User user(String discordId) {
        User user = new User();
        user.setKeycloakId(UUID.randomUUID().toString());
        user.setDiscordId(discordId);
        return userRepository.saveAndFlush(user);
    }
}
