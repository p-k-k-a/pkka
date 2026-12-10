import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { View } from "react-native";

export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;

  return (
    <View
      className={cn(
        "bg-primary h-5 min-w-5 items-center justify-center rounded-full px-1",
        className,
      )}
    >
      <Text allowFontScaling={false} className="text-primary-foreground text-[11px] font-bold">
        {count > 99 ? "99+" : count}
      </Text>
    </View>
  );
}
