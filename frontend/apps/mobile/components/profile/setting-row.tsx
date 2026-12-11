import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

export function SettingRow({
  icon: Icon,
  title,
  info,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  info?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const theme = useThemeColors();
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <Icon size={16} color={theme.mutedForeground} />
        <View className="flex-1 flex-row items-center gap-2">
          <Text className="text-foreground shrink text-sm font-semibold">{title}</Text>
          {info}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}
