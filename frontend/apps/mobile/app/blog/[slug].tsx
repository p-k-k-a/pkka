import { BlogPostView } from "@/components/blog/blog-post-view";
import { ScreenState, goToNews } from "@/components/ui/screen-state";
import { StackHeader } from "@/components/ui/stack-header";
import { useGetPost } from "@pkka/api";
import { screenStateFrom } from "@pkka/domain";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";

export default function BlogPostScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, error, isError, refetch } = useGetPost(slug ?? "", {
    query: { enabled: !!slug },
  });

  const post = data?.data;

  return (
    <View className="flex-1 bg-background">
      <StackHeader title="Szczegóły wpisu" />

      {isError ? (
        <ScreenState
          kind={screenStateFrom(error)}
          entity="post"
          onRetry={screenStateFrom(error) === "error" ? () => void refetch() : undefined}
          onBack={goToNews}
        />
      ) : !post ? (
        <ActivityIndicator className="py-12" />
      ) : (
        <BlogPostView post={post} />
      )}
    </View>
  );
}
