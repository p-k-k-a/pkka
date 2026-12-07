package pl.edu.agh.backend.discord;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClientException;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildMembership;
import pl.edu.agh.backend.topicgroup.TopicGroupMembershipChangedEvent;
import pl.edu.agh.backend.user.DiscordAccountChangedEvent;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

class DiscordRoleSyncListenerTest {

    private static final UUID ANNA_ID = UUID.randomUUID();

    private final DiscordGuildMembership guildMembership = mock(DiscordGuildMembership.class);
    private final DiscordRoleSync roleSync = mock(DiscordRoleSync.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final DiscordRoleSyncListener listener =
            new DiscordRoleSyncListener(guildMembership, roleSync, userRepository);

    private final User anna = new User();

    @BeforeEach
    void setUp() {
        given(guildMembership.isConfigured()).willReturn(true);
        given(userRepository.findById(ANNA_ID)).willReturn(Optional.of(anna));
    }

    @Test
    void syncsTheRolesOfTheUserWhoJoinedOrLeft() {
        listener.onTopicGroupMembershipChanged(new TopicGroupMembershipChangedEvent(ANNA_ID));

        verify(roleSync).sync(anna);
    }

    @Test
    void doesNothingBeforeDiscordIsSetUp() {
        given(guildMembership.isConfigured()).willReturn(false);

        listener.onTopicGroupMembershipChanged(new TopicGroupMembershipChangedEvent(ANNA_ID));

        verifyNoInteractions(roleSync, userRepository);
    }

    @Test
    void aDiscordFailureDoesNotReachTheCaller() {
        given(roleSync.sync(anna)).willThrow(new RestClientException("Discord is down"));

        listener.onTopicGroupMembershipChanged(new TopicGroupMembershipChangedEvent(ANNA_ID));

        verify(roleSync).sync(anna);
    }

    @Test
    void anUnlinkedAccountLosesItsManagedRoles() {
        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, "old-discord"));

        verify(roleSync).removeManagedRoles("old-discord");
        verify(roleSync, never()).sync(anna);
    }

    @Test
    void aSwappedAccountHandsTheRolesOverAtOnce() {
        anna.setDiscordId("new-discord");

        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, "old-discord"));

        verify(roleSync).removeManagedRoles("old-discord");
        verify(roleSync).sync(anna);
    }

    @Test
    void aNewlyLinkedAccountGetsItsRolesAtOnce() {
        anna.setDiscordId("new-discord");

        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, null));

        verify(roleSync, never()).removeManagedRoles(any());
        verify(roleSync).sync(anna);
    }

    @Test
    void aFailedRoleRemovalStillSyncsTheNewAccount() {
        anna.setDiscordId("new-discord");
        doThrow(new RestClientException("Discord is down")).when(roleSync).removeManagedRoles("old-discord");

        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, "old-discord"));

        verify(roleSync).sync(anna);
    }

    @Test
    void accountChangesWaitUntilDiscordIsSetUp() {
        given(guildMembership.isConfigured()).willReturn(false);

        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, "old-discord"));

        verifyNoInteractions(roleSync, userRepository);
    }

    @Test
    void anAccountSomeoneElseLinkedSinceKeepsItsRoles() {
        anna.setDiscordId("new-discord");
        given(userRepository.existsByDiscordIdAndIdNot("old-discord", ANNA_ID)).willReturn(true);

        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, "old-discord"));

        verify(roleSync, never()).removeManagedRoles(any());
        verify(roleSync).sync(anna);
    }

    @Test
    void anUnexpectedFailureDoesNotBreakTheLogin() {
        anna.setDiscordId("new-discord");
        doThrow(new IllegalStateException("bad answer")).when(roleSync).removeManagedRoles("old-discord");
        given(roleSync.sync(anna)).willThrow(new IllegalStateException("bad answer"));

        listener.onDiscordAccountChanged(new DiscordAccountChangedEvent(ANNA_ID, "old-discord"));

        verify(roleSync).sync(anna);
    }
}
