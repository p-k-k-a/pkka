import { TabHeader } from "@/components/app-menu/tab-header";
import { PostCard } from "@/components/home/post-card";
import { PagedList } from "@/components/ui/paged-list";
import { PageHeader } from "@/components/ui/page-header";
import { useHeaderScroll } from "@/lib/header-scroll";
import { nextPageParam, pageItems } from "@/lib/pagination";
import { useListPostsInfinite } from "@pkka/api";
import { useMemo } from "react";
import { View } from "react-native";

const PAGE_SIZE = 20;

export default function HomeScreen() {
  const scroll = useHeaderScroll();
  const query = useListPostsInfinite(
    { size: PAGE_SIZE },
    { query: { initialPageParam: 0, getNextPageParam: nextPageParam } },
  );
  const posts = useMemo(() => pageItems(query.data?.pages), [query.data]);

  return (
    <View className="bg-background flex-1">
      <TabHeader title="Aktualności" scroll={scroll} />
      <PagedList
        query={query}
        items={posts}
        renderItem={(post) => <PostCard post={post} />}
        scroll={scroll}
        header={
          <PageHeader
            description="Ogłoszenia i wpisy klubu absolwentów Wydziału Informatyki AGH."
            scroll={scroll}
          />
        }
        errorText="Nie udało się załadować aktualności."
        emptyText="Nie ma jeszcze żadnych aktualności."
      />
    </View>
  );
}
