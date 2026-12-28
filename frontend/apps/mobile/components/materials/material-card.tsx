import { Text } from "@/components/ui/text";
import { openWithFallback } from "@/lib/contact";
import { useThemeColors } from "@/lib/theme";
import type { MaterialType, MaterialResponse } from "@pkka/api";
import {
  materialAction,
  materialIconType,
  materialTypeLabel,
  youtubeThumbnailUrl,
} from "@pkka/domain";
import { Image } from "expo-image";
import {
  ArrowUpRight,
  Calendar,
  Download,
  FileText,
  Link2,
  Play,
  PlayCircle,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, View } from "react-native";

const TYPE_ICONS: Record<MaterialType, LucideIcon> = {
  RECORDING: PlayCircle,
  PRESENTATION: FileText,
  OTHER: Link2,
};

type MaterialCardProps = {
  material: MaterialResponse;
  showEvent?: boolean;
};

export function MaterialCard({ material, showEvent = true }: MaterialCardProps) {
  const theme = useThemeColors();
  const { title, description, type, url, eventTitle } = material;
  const thumbnail = youtubeThumbnailUrl(url);
  const action = materialAction(material);
  const TypeIcon = TYPE_ICONS[materialIconType(material)];
  const ActionIcon = action.download ? Download : ArrowUpRight;

  return (
    <Pressable
      role="link"
      accessibilityLabel={title}
      accessibilityHint={action.hint}
      onPress={() => void openWithFallback(url, url)}
      className="bg-muted overflow-hidden rounded-2xl active:opacity-90"
    >
      {thumbnail ? (
        <View className="items-center justify-center">
          <Image
            source={{ uri: thumbnail }}
            contentFit="cover"
            transition={200}
            style={{ width: "100%", aspectRatio: 16 / 9 }}
          />
          <View className="absolute size-12 items-center justify-center rounded-full bg-black/55 pl-0.5">
            <Play size={20} color="#ffffff" fill="#ffffff" />
          </View>
        </View>
      ) : null}

      <View className="gap-4 p-6">
        <View className="bg-band flex-row items-center gap-1.5 self-start rounded-lg px-3 py-1">
          <TypeIcon size={12} color={theme.bandForeground} />
          <Text className="text-band-foreground text-[11px] font-semibold uppercase tracking-widest">
            {materialTypeLabel(type)}
          </Text>
        </View>

        <View className="gap-2">
          <Text
            numberOfLines={2}
            role="heading"
            aria-level="3"
            className="font-heading text-foreground text-lg font-semibold leading-snug"
          >
            {title}
          </Text>
          {description ? (
            <Text numberOfLines={2} className="text-muted-foreground text-sm leading-relaxed">
              {description}
            </Text>
          ) : null}
        </View>

        {showEvent && eventTitle ? (
          <View className="flex-row items-start gap-3">
            <Calendar size={16} color={theme.mutedForeground} style={{ marginTop: 2 }} />
            <Text numberOfLines={2} className="text-muted-foreground flex-1 text-sm">
              {eventTitle}
            </Text>
          </View>
        ) : null}

        <View className="bg-background flex-row items-center gap-1.5 self-end rounded-lg px-3 py-2">
          <Text className="text-accent text-sm font-medium">{action.label}</Text>
          <ActionIcon size={14} color={theme.accent} />
        </View>
      </View>
    </Pressable>
  );
}
