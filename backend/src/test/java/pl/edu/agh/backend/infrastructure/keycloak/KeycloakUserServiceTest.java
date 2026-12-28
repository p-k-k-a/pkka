package pl.edu.agh.backend.infrastructure.keycloak;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.ProcessingException;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.keycloak.admin.client.Keycloak;
import org.keycloak.admin.client.resource.RealmResource;
import org.keycloak.admin.client.resource.UserResource;
import org.keycloak.admin.client.resource.UsersResource;
import org.keycloak.representations.idm.CredentialRepresentation;
import org.keycloak.representations.idm.FederatedIdentityRepresentation;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class KeycloakUserServiceTest {

    private static final String SNOWFLAKE = "123456789012345678";

    @Mock
    private Keycloak keycloakAdmin;

    @InjectMocks
    private KeycloakUserService keycloakUserService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(keycloakUserService, "realm", "pkka");
    }

    @Test
    void fetchDiscordIdReturnsDiscordProviderUserId() {
        UserResource userResource = userResource("kc-1");
        when(userResource.getFederatedIdentity())
                .thenReturn(List.of(identity("google", "google-id"), identity("discord", SNOWFLAKE)));

        assertThat(keycloakUserService.fetchDiscordId("kc-1")).contains(SNOWFLAKE);
    }

    @Test
    void fetchDiscordIdReturnsEmptyWhenUserNotFound() {
        when(keycloakAdmin.realm("pkka")).thenThrow(new NotFoundException());

        assertThat(keycloakUserService.fetchDiscordId("missing")).isEmpty();
    }

    @Test
    void fetchDiscordIdReportsAnOutageInsteadOfAnUnlinkedAccount() {
        when(keycloakAdmin.realm("pkka")).thenThrow(new ProcessingException("timeout"));

        assertThatThrownBy(() -> keycloakUserService.fetchDiscordId("kc-1"))
                .isInstanceOf(KeycloakUnavailableException.class);
    }

    @Test
    void fetchDiscordIdReturnsEmptyWhenNoDiscordLink() {
        when(userResource("kc-1").getFederatedIdentity()).thenReturn(List.of());

        assertThat(keycloakUserService.fetchDiscordId("kc-1")).isEmpty();
    }

    @Test
    void aPasswordIsALoginMethodBesidesDiscord() {
        UserResource userResource = userResource("kc-1");
        when(userResource.credentials()).thenReturn(List.of(credential("otp"), credential("password")));

        assertThat(keycloakUserService.hasLoginMethodBesidesDiscord("kc-1")).isTrue();
    }

    @Test
    void anotherIdentityProviderIsALoginMethodBesidesDiscord() {
        UserResource userResource = userResource("kc-1");
        when(userResource.credentials()).thenReturn(List.of());
        when(userResource.getFederatedIdentity())
                .thenReturn(List.of(identity("discord", "1"), identity("google", "google-id")));

        assertThat(keycloakUserService.hasLoginMethodBesidesDiscord("kc-1")).isTrue();
    }

    @Test
    void discordAloneLeavesNoOtherLoginMethod() {
        UserResource userResource = userResource("kc-1");
        when(userResource.credentials()).thenReturn(List.of(credential("otp")));
        when(userResource.getFederatedIdentity()).thenReturn(List.of(identity("discord", "1")));

        assertThat(keycloakUserService.hasLoginMethodBesidesDiscord("kc-1")).isFalse();
    }

    @Test
    void loginMethodsCarryTheLinkedDiscordAccount() {
        UserResource userResource = userResource("kc-1");
        when(userResource.credentials()).thenReturn(List.of(credential("password")));
        when(userResource.getFederatedIdentity()).thenReturn(List.of(identity("discord", SNOWFLAKE)));

        KeycloakUserService.LoginMethods methods = keycloakUserService.loginMethods("kc-1");

        assertThat(methods.discordId()).contains(SNOWFLAKE);
        assertThat(methods.besidesDiscord()).isTrue();
    }

    @Test
    void loginMethodsThatCannotBeReadAreAnOutage() {
        when(keycloakAdmin.realm("pkka")).thenThrow(new ProcessingException("timeout"));

        assertThatThrownBy(() -> keycloakUserService.hasLoginMethodBesidesDiscord("kc-1"))
                .isInstanceOf(KeycloakUnavailableException.class);
    }

    @Test
    void unlinkDiscordRemovesTheDiscordIdentity() {
        UserResource userResource = userResource("kc-1");

        keycloakUserService.unlinkDiscord("kc-1");

        verify(userResource).removeFederatedIdentity("discord");
    }

    @Test
    void unlinkingAnAccountWithoutDiscordIsDone() {
        UserResource userResource = userResource("kc-1");
        doThrow(new NotFoundException()).when(userResource).removeFederatedIdentity("discord");

        keycloakUserService.unlinkDiscord("kc-1");

        verify(userResource).removeFederatedIdentity("discord");
    }

    @Test
    void unlinkThatKeycloakRefusesIsAnOutage() {
        UserResource userResource = userResource("kc-1");
        doThrow(new ProcessingException("timeout")).when(userResource).removeFederatedIdentity("discord");

        assertThatThrownBy(() -> keycloakUserService.unlinkDiscord("kc-1"))
                .isInstanceOf(KeycloakUnavailableException.class);
    }

    private UserResource userResource(String keycloakId) {
        RealmResource realm = mock(RealmResource.class);
        UsersResource users = mock(UsersResource.class);
        UserResource userResource = mock(UserResource.class);
        when(keycloakAdmin.realm("pkka")).thenReturn(realm);
        when(realm.users()).thenReturn(users);
        when(users.get(keycloakId)).thenReturn(userResource);
        return userResource;
    }

    private static FederatedIdentityRepresentation identity(String provider, String userId) {
        FederatedIdentityRepresentation identity = new FederatedIdentityRepresentation();
        identity.setIdentityProvider(provider);
        identity.setUserId(userId);
        return identity;
    }

    private static CredentialRepresentation credential(String type) {
        CredentialRepresentation credential = new CredentialRepresentation();
        credential.setType(type);
        return credential;
    }
}
