import { GroupList } from "@/components/topic-groups/group-list";
import { TopicGroupRequestCard } from "@/components/topic-groups/request-card";
import { Button } from "@/components/ui/button";
import { StackHeader } from "@/components/ui/stack-header";
import { PageHeader } from "@/components/ui/page-header";
import { Text } from "@/components/ui/text";
import {
  TopicGroupRequestStatus,
  useListMyTopicGroupRequests,
  useListTopicGroups,
} from "@pkka/api";
import { useHeaderScroll } from "@/lib/header-scroll";
import { useThemeColors } from "@/lib/theme";
import { Link } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import Animated from "react-native-reanimated";
import { PAGE_INTROS } from "@pkka/domain";

export function TopicGroups() {
  const theme = useThemeColors();
  const scroll = useHeaderScroll();
  const requestsQuery = useListMyTopicGroupRequests();
  const groupsQuery = useListTopicGroups({ size: 100 });
  const [refreshing, setRefreshing] = useState(false);
  const latestRequest = requestsQuery.data?.data[0];
  const openRequest =
    latestRequest?.status === TopicGroupRequestStatus.APPROVED ? undefined : latestRequest;

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([requestsQuery.refetch(), groupsQuery.refetch()]);
    setRefreshing(false);
  };

  return (
    <View className="bg-background flex-1">
      <StackHeader title="Grupy tematyczne" scroll={scroll} />
      <Animated.ScrollView
        onScroll={scroll.onScroll}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48, gap: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <PageHeader description={PAGE_INTROS.topicGroups} scroll={scroll} className="-mx-5" />
        {requestsQuery.isLoading ||
        openRequest?.status === TopicGroupRequestStatus.UNDER_REVIEW ? null : (
          <Link href="/topic-groups/request" asChild>
            <Button size="lg">
              <Plus size={18} color={theme.primaryForeground} />
              <Text>Stwórz nową grupę</Text>
            </Button>
          </Link>
        )}

        {requestsQuery.isLoading || groupsQuery.isLoading ? (
          <View className="py-16">
            <ActivityIndicator />
          </View>
        ) : (
          <>
            {openRequest ? <TopicGroupRequestCard request={openRequest} /> : null}
            <GroupList
              groups={groupsQuery.data?.data.content}
              isError={groupsQuery.isError}
              onRetry={() => void groupsQuery.refetch()}
            />
          </>
        )}
      </Animated.ScrollView>
    </View>
  );
}
