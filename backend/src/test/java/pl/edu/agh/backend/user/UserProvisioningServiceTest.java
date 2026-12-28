package pl.edu.agh.backend.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUnavailableException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService;

@ExtendWith(MockitoExtension.class)
class UserProvisioningServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private KeycloakUserService keycloakUserService;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private UserProvisioningService provisioningService;

    @Test
    void getOrCreateReturnsExistingUserWithoutCreating() {
        User existing = new User();
        existing.setKeycloakId("kc-1");
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(existing));

        User result = provisioningService.getOrCreate("kc-1");

        assertThat(result).isSameAs(existing);
        verify(userRepository, never()).insertIfAbsent(any(), any());
    }

    @Test
    void getOrCreateCreatesUserWhenMissing() {
        User created = new User();
        created.setKeycloakId("kc-new");
        when(userRepository.findByKeycloakId("kc-new"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(created));

        User result = provisioningService.getOrCreate("kc-new");

        assertThat(result).isSameAs(created);
        verify(userRepository).insertIfAbsent(any(UUID.class), eq("kc-new"));
    }

    @Test
    void getOrCreateRecoversFromConcurrentInsertRace() {
        User racedUser = new User();
        racedUser.setKeycloakId("kc-race");

        when(userRepository.findByKeycloakId("kc-race"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(racedUser));

        User result = provisioningService.getOrCreate("kc-race");

        assertThat(result).isSameAs(racedUser);
        verify(userRepository, times(2)).findByKeycloakId("kc-race");
    }

    @Test
    void syncIdentityUpdatesChangedClaimsAndFetchesDiscordIdWhenMissing() {
        User existing = new User();
        existing.setKeycloakId("kc-1");
        existing.setFirstName("Old");
        existing.setLastName("Name");
        existing.setEmail("old@example.com");
        existing.setDiscordId(null);

        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(existing));
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("discord-123"));

        provisioningService.syncIdentityFromClaims("kc-1", "New", "Name", "new@example.com");

        assertThat(existing.getFirstName()).isEqualTo("New");
        assertThat(existing.getLastName()).isEqualTo("Name");
        assertThat(existing.getEmail()).isEqualTo("new@example.com");
        assertThat(existing.getDiscordId()).isEqualTo("discord-123");
    }

    @Test
    void syncIdentityKeepsAnUnchangedDiscordAccountQuietly() {
        User existing = linkedUser("discord-123");
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("discord-123"));

        provisioningService.syncIdentityFromClaims("kc-1", "First", "Last", null);

        assertThat(existing.getDiscordId()).isEqualTo("discord-123");
        verify(eventPublisher, never()).publishEvent(any(DiscordAccountChangedEvent.class));
    }

    @Test
    void syncIdentityAnnouncesANewlyLinkedDiscordAccount() {
        User existing = linkedUser(null);
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("discord-123"));

        provisioningService.syncIdentityFromClaims("kc-1", "First", "Last", null);

        assertThat(existing.getDiscordId()).isEqualTo("discord-123");
        verify(eventPublisher).publishEvent(new DiscordAccountChangedEvent(existing.getId(), null));
    }

    @Test
    void syncIdentityReplacesASwappedDiscordAccount() {
        User existing = linkedUser("old-discord");
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("new-discord"));

        provisioningService.syncIdentityFromClaims("kc-1", "First", "Last", null);

        assertThat(existing.getDiscordId()).isEqualTo("new-discord");
        verify(eventPublisher).publishEvent(new DiscordAccountChangedEvent(existing.getId(), "old-discord"));
    }

    @Test
    void syncIdentityClearsADiscordAccountUnlinkedInKeycloak() {
        User existing = linkedUser("old-discord");
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.empty());

        provisioningService.syncIdentityFromClaims("kc-1", "First", "Last", null);

        assertThat(existing.getDiscordId()).isNull();
        verify(eventPublisher).publishEvent(new DiscordAccountChangedEvent(existing.getId(), "old-discord"));
    }

    @Test
    void syncIdentityKeepsTheStoredDiscordAccountWhenKeycloakIsDown() {
        User existing = linkedUser("discord-123");
        when(keycloakUserService.fetchDiscordId("kc-1"))
                .thenThrow(new KeycloakUnavailableException("down", new RuntimeException()));

        provisioningService.syncIdentityFromClaims("kc-1", "First", "Last", null);

        assertThat(existing.getDiscordId()).isEqualTo("discord-123");
        verify(eventPublisher, never()).publishEvent(any(DiscordAccountChangedEvent.class));
    }

    @Test
    void syncIdentityIgnoresNullClaimsAndCreatesUserWhenMissing() {
        User created = new User();
        created.setKeycloakId("kc-new");
        when(userRepository.findByKeycloakId("kc-new"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(created));
        when(keycloakUserService.fetchDiscordId("kc-new")).thenReturn(Optional.empty());

        provisioningService.syncIdentityFromClaims("kc-new", null, null, null);

        verify(userRepository).insertIfAbsent(any(UUID.class), eq("kc-new"));
        verify(keycloakUserService).fetchDiscordId(eq("kc-new"));
    }

    @Test
    void syncIdentityAsksForAWelcomeMailWhileTheUserHasNotHadOne() {
        User user = new User();
        user.setKeycloakId("kc-1");
        user.setDiscordId("linked");
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(user));
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("linked"));

        provisioningService.syncIdentityFromClaims("kc-1", "Ala", "Nowak", "ala@example.com");

        verify(eventPublisher).publishEvent(new WelcomeMailDueEvent(user.getId()));
    }

    @Test
    void syncIdentityDoesNotWelcomeTwice() {
        User user = new User();
        user.setKeycloakId("kc-1");
        user.setDiscordId("linked");
        user.setEmail("ala@example.com");
        user.setWelcomeMailSentAt(Instant.parse("2026-11-01T10:00:00Z"));
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(user));
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("linked"));

        provisioningService.syncIdentityFromClaims("kc-1", "Ala", "Nowak", "ala@example.com");

        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    void syncIdentityWithoutAnAddressWelcomesNobody() {
        User user = new User();
        user.setKeycloakId("kc-1");
        user.setDiscordId("linked");
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(user));
        when(keycloakUserService.fetchDiscordId("kc-1")).thenReturn(Optional.of("linked"));

        provisioningService.syncIdentityFromClaims("kc-1", "Ala", "Nowak", null);

        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    void storesADiscordLinkedOutsideTheApp() {
        User existing = linkedUser(null);

        assertThat(provisioningService.storeDiscordId("kc-1", "discord-123")).contains(existing);

        assertThat(existing.getDiscordId()).isEqualTo("discord-123");
        verify(eventPublisher).publishEvent(new DiscordAccountChangedEvent(existing.getId(), null));
    }

    @Test
    void forgetsADiscordUnlinkedOutsideTheApp() {
        User existing = linkedUser("discord-123");

        provisioningService.storeDiscordId("kc-1", null);

        assertThat(existing.getDiscordId()).isNull();
        verify(eventPublisher).publishEvent(new DiscordAccountChangedEvent(existing.getId(), "discord-123"));
    }

    private User linkedUser(String discordId) {
        User user = new User();
        user.setKeycloakId("kc-1");
        user.setDiscordId(discordId);
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(user));
        return user;
    }

    @Test
    void recordTermsAcceptanceStoresTheTimeFromKeycloak() {
        User user = new User();
        user.setKeycloakId("kc-1");
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(user));

        provisioningService.recordTermsAcceptance("kc-1", Instant.parse("2026-12-07T17:06:48Z"));

        assertThat(user.getTermsAcceptedAt()).isEqualTo(Instant.parse("2026-12-07T17:06:48Z"));
    }

    @Test
    void recordTermsAcceptanceTakesALaterAcceptance() {
        User user = new User();
        user.setKeycloakId("kc-1");
        user.setTermsAcceptedAt(Instant.parse("2026-11-01T10:00:00Z"));
        when(userRepository.findByKeycloakId("kc-1")).thenReturn(Optional.of(user));

        provisioningService.recordTermsAcceptance("kc-1", Instant.parse("2026-12-07T17:06:48Z"));

        assertThat(user.getTermsAcceptedAt()).isEqualTo(Instant.parse("2026-12-07T17:06:48Z"));
    }

    @Test
    void recordTermsAcceptanceWithoutATimeKeepsTheStoredOne() {
        User user = new User();
        user.setKeycloakId("kc-1");
        user.setTermsAcceptedAt(Instant.parse("2026-11-01T10:00:00Z"));

        provisioningService.recordTermsAcceptance("kc-1", null);

        assertThat(user.getTermsAcceptedAt()).isEqualTo(Instant.parse("2026-11-01T10:00:00Z"));
        verify(userRepository, never()).findByKeycloakId(any());
    }
}
