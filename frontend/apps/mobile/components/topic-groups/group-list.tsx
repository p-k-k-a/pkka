import { CoordinatorPill } from "@/components/topic-groups/pills";
import { GroupPopover } from "@/components/topic-groups/group-popover";
import { useToggleMembership } from "@/components/topic-groups/use-toggle-membership";
import { Card } from "@/components/ui/card";
import { CardLinkTitle } from "@/components/ui/card-link-title";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { type TopicGroupResponse } from "@pkka/api";
import { TOPIC_GROUP_ACTION_LABELS, topicGroupMemberCountLabel } from "@pkka/domain";
import { Plus, Users } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

function GroupCard({ group, onOpen }: { group: TopicGroupResponse; onOpen: () => void }) {
  const theme = useThemeColors();
  const { toggleMembership, isPending } = useToggleMembership(group);

  return (
    <Pressable
      role="button"
      accessibilityLabel={`Szczegóły grupy ${group.name}`}
      onPress={onOpen}
      className="active:opacity-80"
    >
      <Card className="bg-muted gap-3 p-4 shadow-none">
        <View className="gap-1">
          <CardLinkTitle>{group.name}</CardLinkTitle>
          {group.description ? (
            <Text numberOfLines={2} className="text-muted-foreground text-sm leading-relaxed">
              {group.description}
            </Text>
          ) : null}
        </View>
        <View className="flex-row items-center gap-2">
          <Users size={16} color={theme.mutedForeground} />
          <Text className="text-muted-foreground flex-1 text-[13px]">
            {topicGroupMemberCountLabel(group.memberCount)}
          </Text>
          {group.coordinator ? <CoordinatorPill label="Koordynujesz" /> : null}
          {group.member ? null : (
            <Button
              size="sm"
              onPress={toggleMembership}
              disabled={isPending}
              className="h-9 gap-1.5 px-3.5"
            >
              <Plus size={16} color={theme.primaryForeground} />
              <Text>
                {isPending ? TOPIC_GROUP_ACTION_LABELS.joining : TOPIC_GROUP_ACTION_LABELS.join}
              </Text>
            </Button>
          )}
        </View>
      </Card>
    </Pressable>
  );
}

function Section({
  title,
  groups,
  onOpen,
}: {
  title: string;
  groups: TopicGroupResponse[];
  onOpen: (group: TopicGroupResponse) => void;
}) {
  if (!groups.length) return null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-1.5">
        <Text role="heading" className="font-heading text-foreground shrink text-xl font-semibold">
          {/* Leave room for Android text measurement rounding so the last word stays visible. */}
          {title}{" "}
        </Text>
        <View className="bg-muted rounded-full px-2.5 py-0.5">
          <Text className="text-muted-foreground text-sm font-medium tabular-nums">
            {groups.length}
          </Text>
        </View>
      </View>
      {groups.map((group) => (
        <GroupCard key={group.id} group={group} onOpen={() => onOpen(group)} />
      ))}
    </View>
  );
}

type GroupListProps = {
  groups: TopicGroupResponse[] | undefined;
  isError: boolean;
};

export function GroupList({ groups, isError }: GroupListProps) {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const openGroup = groups?.find((group) => group.slug === openSlug);

  if (isError && !groups) {
    return (
      <Text className="text-muted-foreground py-8 text-center text-sm">
        Nie udało się załadować grup.
      </Text>
    );
  }

  const openPopover = (group: TopicGroupResponse) => setOpenSlug(group.slug);

  return (
    <>
      <Section
        title="Twoje grupy"
        groups={groups?.filter((group) => group.member) ?? []}
        onOpen={openPopover}
      />
      <Section
        title="Pozostałe grupy"
        groups={groups?.filter((group) => !group.member) ?? []}
        onOpen={openPopover}
      />
      {openGroup ? <GroupPopover group={openGroup} onClose={() => setOpenSlug(null)} /> : null}
    </>
  );
}
