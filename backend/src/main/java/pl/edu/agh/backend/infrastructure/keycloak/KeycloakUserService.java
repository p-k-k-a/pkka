package pl.edu.agh.backend.infrastructure.keycloak;

import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.keycloak.admin.client.Keycloak;
import org.keycloak.admin.client.resource.UserResource;
import org.keycloak.representations.idm.CredentialRepresentation;
import org.keycloak.representations.idm.FederatedIdentityRepresentation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class KeycloakUserService {

    public static final String DISCORD_PROVIDER = "discord";

    private final Keycloak keycloakAdmin;

    @Value("${keycloak.realm}")
    private String realm;

    /**
     * The Discord snowflake linked to the user in Keycloak, empty when none is linked or the user is
     * gone.
     *
     * @throws KeycloakUnavailableException when Keycloak could not be asked, so a caller never takes
     *     an outage for an unlinked account
     */
    public Optional<String> fetchDiscordId(String keycloakUserId) {
        try {
            return federatedIdentities(keycloakUserId).stream()
                    .filter(fi -> DISCORD_PROVIDER.equals(fi.getIdentityProvider()))
                    .map(FederatedIdentityRepresentation::getUserId)
                    .findFirst();
        } catch (NotFoundException ex) {
            log.warn("Keycloak user {} not found when fetching Discord identity", keycloakUserId);
            return Optional.empty();
        } catch (RuntimeException ex) {
            throw new KeycloakUnavailableException("Could not read the Discord identity of " + keycloakUserId, ex);
        }
    }

    /**
     * Whether the user can still sign in once Discord is unlinked: a password or another identity
     * provider.
     *
     * @throws KeycloakUnavailableException when Keycloak could not be asked
     */
    public boolean hasLoginMethodBesidesDiscord(String keycloakUserId) {
        return loginMethods(keycloakUserId).besidesDiscord();
    }

    /**
     * The user's linked Discord account and whether they could sign in without it, read in one go.
     *
     * @throws KeycloakUnavailableException when Keycloak could not be asked
     */
    public LoginMethods loginMethods(String keycloakUserId) {
        try {
            UserResource user = user(keycloakUserId);
            List<FederatedIdentityRepresentation> identities = user.getFederatedIdentity();
            Optional<String> discordId = identities.stream()
                    .filter(fi -> DISCORD_PROVIDER.equals(fi.getIdentityProvider()))
                    .map(FederatedIdentityRepresentation::getUserId)
                    .findFirst();
            boolean hasPassword = user.credentials().stream()
                    .anyMatch(credential -> CredentialRepresentation.PASSWORD.equals(credential.getType()));
            boolean otherProvider =
                    identities.stream().anyMatch(fi -> !DISCORD_PROVIDER.equals(fi.getIdentityProvider()));
            return new LoginMethods(discordId, hasPassword || otherProvider);
        } catch (RuntimeException ex) {
            throw new KeycloakUnavailableException("Could not read the login methods of " + keycloakUserId, ex);
        }
    }

    /**
     * What Keycloak knows about how the user signs in.
     *
     * @param discordId the linked Discord snowflake, empty when none is linked
     * @param besidesDiscord a password or another identity provider lets the user sign in without Discord
     */
    public record LoginMethods(Optional<String> discordId, boolean besidesDiscord) {}

    /**
     * Removes the user's Discord link in Keycloak. Already unlinked counts as done.
     *
     * @throws KeycloakUnavailableException when Keycloak refused or could not be reached
     */
    public void unlinkDiscord(String keycloakUserId) {
        try {
            user(keycloakUserId).removeFederatedIdentity(DISCORD_PROVIDER);
        } catch (NotFoundException ex) {
            log.info("Keycloak user {} had no Discord link to remove", keycloakUserId);
        } catch (RuntimeException ex) {
            throw new KeycloakUnavailableException("Could not unlink Discord from " + keycloakUserId, ex);
        }
    }

    public void deleteUser(String keycloakUserId) {
        try (Response response = keycloakAdmin.realm(realm).users().delete(keycloakUserId)) {
            int status = response.getStatus();
            if (status != 204 && status != 404) {
                throw new IllegalStateException(
                        "Keycloak answered %d when deleting user %s".formatted(status, keycloakUserId));
            }
        }
    }

    private List<FederatedIdentityRepresentation> federatedIdentities(String keycloakUserId) {
        return user(keycloakUserId).getFederatedIdentity();
    }

    private UserResource user(String keycloakUserId) {
        return keycloakAdmin.realm(realm).users().get(keycloakUserId);
    }
}
