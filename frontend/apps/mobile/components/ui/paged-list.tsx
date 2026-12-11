import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import type { HeaderScroll } from "@/lib/header-scroll";
import { END_REACHED_THRESHOLD } from "@/lib/pagination";
import { useState, type ReactElement, type ReactNode } from "react";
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
  errorText: string;
  emptyText: string;
  emptyAction?: ReactNode;
  header?: ReactElement | null;
  /** Set when the header is a PageHeader, see useHeaderScroll. */
  scroll?: HeaderScroll;
};

export function PagedList<T extends { id: string }>({
  query,
  items,
  renderItem,
  errorText,
  emptyText,
  emptyAction,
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
            text={errorText}
            onRetry={() => void (query.isFetchNextPageError ? query.fetchNextPage() : onRefresh())}
          />
        ) : null
      }
      ListEmptyComponent={
        query.isError ? (
          <LoadError text={errorText} onRetry={() => void query.refetch()} />
        ) : (
          <View className="items-center gap-4 px-5 py-8">
            {query.isPending ? (
              <ActivityIndicator />
            ) : (
              <>
                <Text className="text-muted-foreground text-center text-sm">{emptyText}</Text>
                {emptyAction}
              </>
            )}
          </View>
        )
      }
    />
  );
}

function LoadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-4 px-5 py-8">
      <Text className="text-muted-foreground text-center text-sm">{text}</Text>
      <Button variant="outline" onPress={onRetry}>
        <Text>Spróbuj ponownie</Text>
      </Button>
    </View>
  );
}
