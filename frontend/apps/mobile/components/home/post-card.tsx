import { Card } from "@/components/ui/card";
import { CardLinkTitle } from "@/components/ui/card-link-title";
import { CoverImage } from "@/components/ui/cover-image";
import { Text } from "@/components/ui/text";
import { AlumniOnlyBadge } from "@/components/events/event-type-badge";
import { IconRow } from "@/components/ui/icon-row";
import { useThemeColors } from "@/lib/theme";
import { formatEventDateLong } from "@pkka/domain";
import { Calendar } from "lucide-react-native";
import { PostAudience, type PostSummaryResponse } from "@pkka/api";
import { Link } from "expo-router";
import { Pressable, View } from "react-native";

type PostCardProps = {
  post: PostSummaryResponse;
};

export function PostCard({ post }: PostCardProps) {
  const theme = useThemeColors();
  const { title, slug, publishedAt, coverImageUrl, audience } = post;

  const card = (
    <Card className="bg-muted gap-0 overflow-hidden rounded-2xl border-0 p-0 shadow-none">
      <CoverImage fallback imageUrl={coverImageUrl} className="aspect-video" />
      <View className="gap-5 p-6">
        {audience === PostAudience.ALUMNI ? <AlumniOnlyBadge /> : null}
        <CardLinkTitle>{title}</CardLinkTitle>
        <IconRow icon={Calendar} color={theme.mutedForeground}>
          <Text className="text-muted-foreground text-sm">
            {formatEventDateLong(publishedAt ?? "")}
          </Text>
        </IconRow>
      </View>
    </Card>
  );

  return (
    <Link href={{ pathname: "/blog/[slug]", params: { slug: slug! } }} asChild>
      <Pressable className="active:opacity-90">{card}</Pressable>
    </Link>
  );
}
