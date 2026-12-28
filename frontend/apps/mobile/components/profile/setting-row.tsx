import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

export function SettingRow({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const theme = useThemeColors();
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <Icon size={16} color={theme.mutedForeground} />
        <Text className="text-foreground flex-1 text-sm font-semibold">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}
