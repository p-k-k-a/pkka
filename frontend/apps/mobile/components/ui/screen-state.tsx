import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { SCREEN_STATE_COPY, type ScreenStateEntity, type ScreenStateKind } from "@pkka/domain";
import { router } from "expo-router";
import { CircleAlert, Lock, SearchX, type LucideIcon } from "lucide-react-native";
import { View } from "react-native";

type Kind = ScreenStateKind | "crash";

const ICONS: Record<Kind, LucideIcon> = {
  "not-found": SearchX,
  "no-access": Lock,
  error: CircleAlert,
  crash: CircleAlert,
};

type ScreenStateProps = {
  kind: Kind;
  entity?: ScreenStateEntity;
  onRetry?: () => void;
  backLabel?: string;
  onBack?: () => void;
};

export function goToNews() {
  router.replace("/");
}

export function ScreenState({
  kind,
  entity = "page",
  onRetry,
  backLabel,
  onBack,
}: ScreenStateProps) {
  const theme = useThemeColors();
  const Icon = ICONS[kind];
  const copy = SCREEN_STATE_COPY;
  const title =
    kind === "not-found"
      ? copy.notFoundTitle(entity)
      : kind === "no-access"
        ? copy.noAccessTitle
        : kind === "crash"
          ? copy.crashTitle
          : copy.errorTitle;
  const description =
    kind === "not-found"
      ? copy.notFoundDescription
      : kind === "no-access"
        ? copy.noAccessDescription
        : kind === "crash"
          ? copy.crashDescription
          : copy.errorDescription;

  return (
    <View className="flex-1 items-center justify-center gap-4 px-8 py-12">
      <View className="bg-muted size-14 items-center justify-center rounded-full">
        <Icon size={26} color={theme.mutedForeground} />
      </View>
      <View className="gap-1.5">
        <Text
          role="heading"
          className="font-heading text-foreground text-center text-xl font-semibold"
        >
          {title}
        </Text>
        <Text className="text-muted-foreground text-center text-sm leading-6">{description}</Text>
      </View>
      {onRetry || onBack ? (
        <View className="items-center gap-3">
          {onRetry ? (
            <Button onPress={onRetry}>
              <Text>{copy.retry}</Text>
            </Button>
          ) : null}
          {onBack ? (
            <Button variant="outline" onPress={onBack}>
              <Text>{backLabel ?? copy.backToNews}</Text>
            </Button>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function EmptyState({
  text,
  actionLabel,
  onAction,
}: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="items-center gap-4 px-5 py-8">
      <Text className="text-muted-foreground text-center text-sm">{text}</Text>
      {actionLabel && onAction ? (
        <Button variant="ghost" onPress={onAction}>
          <Text>{actionLabel}</Text>
        </Button>
      ) : null}
    </View>
  );
}
