import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

type IconRowProps = {
  icon: LucideIcon;
  color: string;
  children: ReactNode;
};

function IconRow({ icon: RowIcon, color, children }: IconRowProps) {
  return (
    <View className="flex-row items-start gap-3">
      <View className="pt-0.5" aria-hidden>
        <RowIcon size={16} color={color} />
      </View>
      <View className="flex-1">{children}</View>
    </View>
  );
}

export { IconRow };
