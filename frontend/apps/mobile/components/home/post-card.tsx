import { Card } from "@/components/ui/card";
import { CardLinkTitle } from "@/components/ui/card-link-title";
import { CoverImage } from "@/components/ui/cover-image";
import { Text } from "@/components/ui/text";
import { AlumniOnlyBadge } from "@/components/events/event-type-badge";
import { formatPublishedAtCompact } from "@pkka/domain";
import { PostAudience, type PostSummaryResponse } from "@pkka/api";
import { Link } from "expo-router";
import { Pressable, View } from "react-native";

type PostCardProps = {
  post: PostSummaryResponse;
};

export function PostCard({ post }: PostCardProps) {
  const { title, slug, publishedAt, coverImageUrl, audience } = post;

  const card = (
    <Card className="bg-muted gap-0 overflow-hidden rounded-3xl border-0 p-0 shadow-none">
      <CoverImage fallback imageUrl={coverImageUrl} className="aspect-video" />
      <View className="gap-3 px-6 pb-6 pt-5">
        <View className="flex-row flex-wrap items-center gap-3">
          <Text className="text-muted-foreground text-sm font-semibold">
            {formatPublishedAtCompact(publishedAt)}
          </Text>
          {audience === PostAudience.ALUMNI ? <AlumniOnlyBadge /> : null}
        </View>
        <CardLinkTitle titleClassName="font-sans text-xl font-bold leading-tight">
          {title}
        </CardLinkTitle>
      </View>
    </Card>
  );

  return (
    <Link href={{ pathname: "/blog/[slug]", params: { slug: slug! } }} asChild>
      <Pressable className="active:opacity-90">{card}</Pressable>
    </Link>
  );
}
