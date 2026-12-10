import { TabHeader } from "@/components/app-menu/tab-header";
import { PageHeader } from "@/components/ui/page-header";
import { PostCard } from "@/components/home/post-card";
import { Text } from "@/components/ui/text";
import { useHeaderScroll } from "@/lib/header-scroll";
import { END_REACHED_THRESHOLD, nextPageParam, pageItems } from "@/lib/pagination";
import { useListPostsInfinite } from "@pkka/api";
import * as React from "react";
import { ActivityIndicator, View } from "react-native";
import Animated from "react-native-reanimated";

const PAGE_SIZE = 20;

const TITLE = "Aktualności";
const DESCRIPTION = "Ogłoszenia i wpisy klubu absolwentów Wydziału Informatyki AGH.";

export default function HomeScreen() {
  const scroll = useHeaderScroll();
  const {
    data,
    isPending,
    isError,
    isRefetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useListPostsInfinite(
    { size: PAGE_SIZE },
    { query: { initialPageParam: 0, getNextPageParam: nextPageParam } },
  );

  const posts = React.useMemo(() => pageItems(data?.pages), [data]);

  return (
    <View className="bg-background flex-1">
      <TabHeader title={TITLE} scroll={scroll} />
      <Animated.FlatList
        onScroll={scroll.onScroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshing={isRefetching}
        onRefresh={refetch}
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View className="px-5">
            <PostCard post={item} />
          </View>
        )}
        ItemSeparatorComponent={() => <View className="h-6" />}
        ListHeaderComponent={<PageHeader description={DESCRIPTION} scroll={scroll} />}
        ListHeaderComponentStyle={{ marginBottom: 24 }}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        onEndReachedThreshold={END_REACHED_THRESHOLD}
        ListFooterComponent={
          isPending || isFetchingNextPage ? (
            <ActivityIndicator className="py-8" />
          ) : isError ? (
            <Text className="text-muted-foreground text-sm text-center py-8">
              Nie udało się załadować aktualności.
            </Text>
          ) : null
        }
      />
    </View>
  );
}
