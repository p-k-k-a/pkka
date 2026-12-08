package pl.edu.agh.backend.user;

import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUnavailableException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserProvisioningService {

    private final UserRepository userRepository;
    private final KeycloakUserService keycloakUserService;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * Ensures a local user row exists for the given Keycloak subject. No external calls — safe to
     * call on hot request paths that only need the row to satisfy foreign keys.
     */
    @Transactional
    public User getOrCreate(String keycloakId) {
        User user = userRepository.findByKeycloakId(keycloakId).orElseGet(() -> createUser(keycloakId));
        log.debug("User provisioning check completed keycloakId={} userId={}", keycloakId, user.getId());
        return user;
    }

    /**
     * Refreshes identity from the ID token at login. First/last name and e-mail are OIDC claims, so
     * no admin call is needed. The Discord snowflake is not a claim: it is read from Keycloak at every
     * login, because the user may have linked, unlinked or swapped it there (in the app or in the
     * account console). When Keycloak cannot be asked, the stored value is kept.
     */
    @Transactional
    public void syncIdentityFromClaims(String keycloakId, String firstName, String lastName, String email) {
        User user = userRepository.findByKeycloakId(keycloakId).orElseGet(() -> createUser(keycloakId));

        if (firstName != null && !Objects.equals(user.getFirstName(), firstName)) {
            user.setFirstName(firstName);
        }
        if (lastName != null && !Objects.equals(user.getLastName(), lastName)) {
            user.setLastName(lastName);
        }
        if (email != null && !Objects.equals(user.getEmail(), email)) {
            user.setEmail(email);
        }
        refreshDiscordId(user);
        if (user.getWelcomeMailSentAt() == null && StringUtils.hasText(user.getEmail())) {
            eventPublisher.publishEvent(new WelcomeMailDueEvent(user.getId()));
        }
    }

    /**
     * Stores the Discord account Keycloak reports for the user, e.g. one linked or unlinked in Keycloak's
     * account console, so it counts without signing in again. Returns the user as stored afterwards.
     */
    @Transactional
    public Optional<User> storeDiscordId(String keycloakId, String linked) {
        Optional<User> user = userRepository.findByKeycloakId(keycloakId);
        user.ifPresent(u -> storeDiscordId(u, linked));
        return user;
    }

    private void refreshDiscordId(User user) {
        String linked;
        try {
            linked = keycloakUserService.fetchDiscordId(user.getKeycloakId()).orElse(null);
        } catch (KeycloakUnavailableException ex) {
            log.warn("Kept the stored Discord id of user {}: {}", user.getId(), ex.getMessage());
            return;
        }
        storeDiscordId(user, linked);
    }

    private void storeDiscordId(User user, String linked) {
        String previous = user.getDiscordId();
        if (!Objects.equals(previous, linked)) {
            log.info("Discord account of user {} changed, linked={}", user.getId(), linked != null);
            user.setDiscordId(linked);
            eventPublisher.publishEvent(new DiscordAccountChangedEvent(user.getId(), previous));
        }
    }

    /**
     * Stores when the user accepted AGH's information clause, as Keycloak reports it at login. Keycloak keeps
     * the time in the user attribute {@code terms_and_conditions}, set on the registration form or by the
     * {@code TERMS_AND_CONDITIONS} required action; a mapper passes it on as a token claim. Nothing is cleared
     * when the claim is missing, e.g. while the realm does not send it yet.
     */
    @Transactional
    public void recordTermsAcceptance(String keycloakId, Instant acceptedAt) {
        if (acceptedAt == null) {
            return;
        }
        userRepository.findByKeycloakId(keycloakId).ifPresent(user -> user.setTermsAcceptedAt(acceptedAt));
    }

    /**
     * Ids are generated in Java, so a plain {@code save()} would only insert at commit, too late to notice that a
     * concurrent first request of the same user got there first. {@code insertIfAbsent} inserts right away and
     * quietly keeps the other request's row instead.
     */
    private User createUser(String keycloakId) {
        log.info("Provisioning new user keycloakId={}", keycloakId);
        userRepository.insertIfAbsent(UUID.randomUUID(), keycloakId);
        return userRepository.findByKeycloakId(keycloakId).orElseThrow();
    }
}
