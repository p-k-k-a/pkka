import { GroupList } from "@/components/topic-groups/group-list";
import { TopicGroupRequestCard } from "@/components/topic-groups/request-card";
import { Button } from "@/components/ui/button";
import { DetailHeader } from "@/components/ui/detail-header";
import { PageHeader } from "@/components/ui/page-header";
import { Text } from "@/components/ui/text";
import {
  TopicGroupRequestStatus,
  useListMyTopicGroupRequests,
  useListTopicGroups,
} from "@pkka/api";
import { useHeaderScroll } from "@/lib/header-scroll";
import { useThemeColors } from "@/lib/theme";
import { Link, router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import Animated from "react-native-reanimated";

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
      <DetailHeader title="Grupy tematyczne" scroll={scroll} onBack={() => router.back()} />
      <Animated.ScrollView
        onScroll={scroll.onScroll}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48, gap: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <PageHeader
          description="Dołącz do dyskusji na interesujące Cię tematy z innymi alumnami!"
          scroll={scroll}
          className="-mx-5"
        />
        {requestsQuery.isLoading ||
        openRequest?.status === TopicGroupRequestStatus.UNDER_REVIEW ? null : (
          <Link href="/topic-groups/request" asChild>
            <Button>
              <Plus size={18} color={theme.primaryForeground} />
              <Text className="font-semibold">Stwórz nową grupę</Text>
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
            <GroupList groups={groupsQuery.data?.data.content} isError={groupsQuery.isError} />
          </>
        )}
      </Animated.ScrollView>
    </View>
  );
}
