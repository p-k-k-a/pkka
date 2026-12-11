import { IconRow } from "@/components/ui/icon-row";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

export function SettingRow({
  icon,
  title,
  description,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const theme = useThemeColors();
  return (
    <IconRow icon={icon} color={theme.mutedForeground}>
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1 gap-0.5">
            <Text className="text-foreground text-sm font-semibold">{title}</Text>
            <Text className="text-muted-foreground text-xs">{description}</Text>
          </View>
          {action}
        </View>
        {children}
      </View>
    </IconRow>
  );
}
