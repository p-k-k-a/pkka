import { Button } from "@/components/ui/button";
import { EmptyState, ScreenState } from "@/components/ui/screen-state";
import { Text } from "@/components/ui/text";
import type { HeaderScroll } from "@/lib/header-scroll";
import { END_REACHED_THRESHOLD } from "@/lib/pagination";
import { SCREEN_STATE_COPY } from "@pkka/domain";
import { useState, type ReactElement } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import Animated from "react-native-reanimated";

type PagedListProps<T> = {
  query: {
    isPending: boolean;
    isError: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
    refetch: () => Promise<unknown>;
    fetchNextPage: () => Promise<unknown>;
  };
  items: T[];
  renderItem: (item: T) => ReactElement;
  emptyText: string;
  onClearFilters?: () => void;
  header?: ReactElement | null;
  /** Set when the header is a PageHeader, see useHeaderScroll. */
  scroll?: HeaderScroll;
};

export function PagedList<T extends { id: string }>({
  query,
  items,
  renderItem,
  emptyText,
  onClearFilters,
  header,
  scroll,
}: PagedListProps<T>) {
  const [refreshing, setRefreshing] = useState(false);
  const gap = scroll ? 24 : 16;

  const onRefresh = async () => {
    setRefreshing(true);
    await query.refetch();
    setRefreshing(false);
  };

  return (
    <Animated.FlatList
      onScroll={scroll?.onScroll}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: scroll ? 0 : 20, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <View className="px-5">{renderItem(item)}</View>}
      ItemSeparatorComponent={() => <View style={{ height: gap }} />}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={header ? { marginBottom: gap } : undefined}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) {
          void query.fetchNextPage();
        }
      }}
      onEndReachedThreshold={END_REACHED_THRESHOLD}
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator className="py-8" />
        ) : query.isError && items.length > 0 ? (
          <LoadError
            onRetry={() => void (query.isFetchNextPageError ? query.fetchNextPage() : onRefresh())}
          />
        ) : null
      }
      ListEmptyComponent={
        query.isError ? (
          <ScreenState kind="error" onRetry={() => void query.refetch()} />
        ) : query.isPending ? (
          <View className="items-center px-5 py-8">
            <ActivityIndicator />
          </View>
        ) : (
          <EmptyState
            text={emptyText}
            actionLabel={onClearFilters ? SCREEN_STATE_COPY.clearFilters : undefined}
            onAction={onClearFilters}
          />
        )
      }
    />
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="items-center gap-4 px-5 py-8">
      <Text className="text-muted-foreground text-center text-sm">
        {SCREEN_STATE_COPY.errorTitle}
      </Text>
      <Button variant="outline" onPress={onRetry}>
        <Text>{SCREEN_STATE_COPY.retry}</Text>
      </Button>
    </View>
  );
}
