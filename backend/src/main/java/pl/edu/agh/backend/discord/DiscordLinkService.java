package pl.edu.agh.backend.discord;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.user.DiscordAccountChangedEvent;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

/**
 * Unlinks the caller's Discord account. Linking needs no endpoint: the client starts a login with
 * {@code ?link=discord}, Keycloak links the account, and the login that follows refreshes the stored
 * id.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DiscordLinkService {

    private final KeycloakUserService keycloakUserService;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * Removes the link in Keycloak, the source of truth, then clears our copy so the old account no
     * longer verifies anything and loses its roles.
     *
     * @throws DiscordOnlyLoginMethodException when the caller could not sign in without Discord
     */
    @Transactional
    public void unlink(Caller caller) {
        String keycloakId = caller.requireKeycloakId();
        if (!keycloakUserService.hasLoginMethodBesidesDiscord(keycloakId)) {
            throw new DiscordOnlyLoginMethodException();
        }
        keycloakUserService.unlinkDiscord(keycloakId);
        userRepository.findByKeycloakId(keycloakId).ifPresent(this::forgetDiscord);
    }

    private void forgetDiscord(User user) {
        String previous = user.getDiscordId();
        if (previous == null) {
            return;
        }
        user.setDiscordId(null);
        log.info("User {} unlinked their Discord account", user.getId());
        eventPublisher.publishEvent(new DiscordAccountChangedEvent(user.getId(), previous));
    }
}
