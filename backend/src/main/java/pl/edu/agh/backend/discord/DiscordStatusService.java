package pl.edu.agh.backend.discord;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClientException;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildMembership;
import pl.edu.agh.backend.infrastructure.discord.DiscordInvites;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUnavailableException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUserService.LoginMethods;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.user.CallerUserService;
import pl.edu.agh.backend.user.DiscordAccountChangedEvent;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserProvisioningService;

@Service
@RequiredArgsConstructor
@Slf4j
public class DiscordStatusService {

    private static final Duration CHECK_INTERVAL = Duration.ofMinutes(1);
    private static final Check NOT_LINKED = new Check(DiscordStatus.NOT_LINKED, false, Instant.EPOCH);

    private final CallerUserService callerUserService;
    private final UserProvisioningService userProvisioningService;
    private final DiscordGuildMembership guildMembership;
    private final DiscordRoleSync roleSync;
    private final DiscordInvites invites;
    private final KeycloakUserService keycloakUserService;
    private final Map<UUID, Check> lastChecks = new ConcurrentHashMap<>();

    /**
     * Keycloak is asked along with each check, so a Discord account linked or unlinked in the account
     * console counts here without signing in again: a link at once, an unlink within a minute.
     */
    public DiscordStatusResponse status(Caller caller) {
        Check check = callerUserService.find(caller).map(this::check).orElse(NOT_LINKED);
        String inviteUrl = check.status() == DiscordStatus.NOT_ON_SERVER
                ? invites.inviteUrl().orElse(null)
                : null;
        return new DiscordStatusResponse(check.status(), inviteUrl, check.canUnlink());
    }

    /** A linked, unlinked or swapped account must not be answered from the old check. */
    @TransactionalEventListener
    public void onDiscordAccountChanged(DiscordAccountChangedEvent event) {
        lastChecks.remove(event.userId());
    }

    private Check check(User user) {
        Check last = lastChecks.get(user.getId());
        if (last != null && last.at().plus(CHECK_INTERVAL).isAfter(Instant.now())) {
            return last;
        }
        LoginMethods methods = loginMethods(user);
        User current = methods == null ? user : withDiscordFrom(user, methods);
        if (current.getDiscordId() == null) {
            // Not remembered, so a link made in the account console shows up on the next call.
            return NOT_LINKED;
        }
        Check check = new Check(serverStatus(current), methods != null && methods.besidesDiscord(), Instant.now());
        if (methods != null) {
            // A Keycloak outage is not remembered: the next status call asks again.
            lastChecks.put(current.getId(), check);
        }
        return check;
    }

    private User withDiscordFrom(User user, LoginMethods methods) {
        String linked = methods.discordId().orElse(null);
        if (Objects.equals(linked, user.getDiscordId())) {
            return user;
        }
        return userProvisioningService
                .storeDiscordId(user.getKeycloakId(), linked)
                .orElse(user);
    }

    private DiscordStatus serverStatus(User user) {
        if (!guildMembership.isConfigured()) {
            return DiscordStatus.UNKNOWN;
        }
        try {
            return roleSync.sync(user);
        } catch (RestClientException ex) {
            log.warn("Could not check Discord for user {}: {}", user.getId(), ex.getMessage());
            return DiscordStatus.UNKNOWN;
        }
    }

    /** Null when Keycloak could not be asked; the stored Discord account is used then. */
    private LoginMethods loginMethods(User user) {
        try {
            return keycloakUserService.loginMethods(user.getKeycloakId());
        } catch (KeycloakUnavailableException ex) {
            log.warn("Could not read the login methods of user {}: {}", user.getId(), ex.getMessage());
            return null;
        }
    }

    private record Check(DiscordStatus status, boolean canUnlink, Instant at) {}
}
