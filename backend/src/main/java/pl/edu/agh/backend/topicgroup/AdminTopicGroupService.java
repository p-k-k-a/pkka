package pl.edu.agh.backend.topicgroup;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.infrastructure.discord.DiscordGroupChannels;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildSettings;
import pl.edu.agh.backend.infrastructure.discord.DiscordGuildSettingsRepository;
import pl.edu.agh.backend.storage.StorageService;

@Service
@RequiredArgsConstructor
public class AdminTopicGroupService {

    private final TopicGroupRepository topicGroupRepository;
    private final TopicGroupMembershipRepository membershipRepository;
    private final StorageService storageService;
    private final TopicGroupDiscordLinker discordLinker;
    private final DiscordGroupChannels discordGroupChannels;
    private final DiscordGuildSettingsRepository guildSettings;

    @Transactional(readOnly = true)
    public Page<AdminTopicGroupResponse> list(Pageable pageable) {
        boolean discordConfigured = discordGroupChannels.isConfigured();
        Page<TopicGroup> groups = topicGroupRepository.findAllByOrderByCreatedAtDescIdDesc(pageable);
        Map<UUID, Long> memberCounts = membershipRepository.memberCounts(
                groups.stream().map(TopicGroup::getId).toList());
        Optional<String> guildId = guildId();
        return groups.map(group -> AdminTopicGroupResponse.from(
                group,
                memberCounts.getOrDefault(group.getId(), 0L),
                discordConfigured,
                group.discordChannelUrl(guildId)));
    }

    public AdminTopicGroupResponse linkDiscord(UUID groupId) {
        discordLinker.link(groupId);
        return topicGroupRepository
                .findWithCoordinatorById(groupId)
                .map(group -> AdminTopicGroupResponse.from(
                        group,
                        membershipRepository.countByGroupId(groupId),
                        discordGroupChannels.isConfigured(),
                        group.discordChannelUrl(guildId())))
                .orElseThrow(TopicGroupNotFoundException::new);
    }

    @Transactional(readOnly = true)
    public List<TopicGroupMemberResponse> members(UUID groupId) {
        TopicGroup group =
                topicGroupRepository.findWithCoordinatorById(groupId).orElseThrow(TopicGroupNotFoundException::new);
        return membershipRepository.findByGroupIdOrderByJoinedAtAsc(groupId).stream()
                .map(membership -> TopicGroupMemberResponse.fromIncludingHiddenName(
                        membership,
                        group.isCoordinatedBy(membership.getUser().getId()),
                        storageService.resolveUrl(membership.getUser().getAvatarKey())))
                .toList();
    }

    private Optional<String> guildId() {
        return guildSettings.findFirstBy().map(DiscordGuildSettings::getGuildId);
    }
}
