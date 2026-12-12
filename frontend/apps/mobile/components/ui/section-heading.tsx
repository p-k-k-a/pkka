import { Text } from "@/components/ui/text";
import { View } from "react-native";

export function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Text role="heading" className="font-heading text-foreground shrink text-xl font-semibold">
        {/* Leave room for Android text measurement rounding so the last word stays visible. */}
        {title}{" "}
      </Text>
      <View className="bg-muted rounded-full px-2.5 py-0.5">
        <Text className="text-muted-foreground text-sm font-medium tabular-nums">{count}</Text>
      </View>
    </View>
  );
}
