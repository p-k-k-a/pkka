package pl.edu.agh.backend.discord;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildMembership;
import pl.edu.agh.backend.topicgroup.TopicGroupMembershipChangedEvent;
import pl.edu.agh.backend.user.DiscordAccountChangedEvent;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

@Component
@RequiredArgsConstructor
@Slf4j
public class DiscordRoleSyncListener {

    private final DiscordGuildMembership guildMembership;
    private final DiscordRoleSync roleSync;
    private final UserRepository userRepository;

    @TransactionalEventListener
    public void onTopicGroupMembershipChanged(TopicGroupMembershipChangedEvent event) {
        if (!guildMembership.isConfigured()) {
            return;
        }
        userRepository.findById(event.userId()).ifPresent(this::sync);
    }

    /**
     * The old Discord account loses every role the backend manages and the new one gets its roles
     * right away, without waiting for {@link DiscordRoleSyncJob}. Runs inside the login request, so
     * no failure may escape it.
     *
     * <p>The old account keeps its roles when another user has it now: it was unlinked in Keycloak
     * before this user's next login, and someone else linked it in the meantime.
     */
    @TransactionalEventListener
    public void onDiscordAccountChanged(DiscordAccountChangedEvent event) {
        if (!guildMembership.isConfigured()) {
            return;
        }
        String previous = event.previousDiscordId();
        if (previous != null && !userRepository.existsByDiscordIdAndIdNot(previous, event.userId())) {
            removeManagedRoles(previous);
        }
        userRepository
                .findById(event.userId())
                .filter(user -> user.getDiscordId() != null)
                .ifPresent(this::sync);
    }

    private void removeManagedRoles(String discordId) {
        try {
            roleSync.removeManagedRoles(discordId);
        } catch (RuntimeException ex) {
            log.warn("Discord user {} kept the roles of an unlinked account: {}", discordId, ex.getMessage());
        }
    }

    private void sync(User user) {
        try {
            roleSync.sync(user);
        } catch (RuntimeException ex) {
            log.warn("Could not sync the Discord roles of user {}: {}", user.getId(), ex.getMessage());
        }
    }
}
