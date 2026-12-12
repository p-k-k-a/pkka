import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react-native";
import { View } from "react-native";

/** Only the radio dot or checkbox tick: the row around it handles the press and the role. */
export function ChoiceMark({ selected, multiple }: { selected: boolean; multiple?: boolean }) {
  const theme = useThemeColors();

  return (
    <View
      className={cn(
        "size-5 items-center justify-center border-2",
        multiple ? "rounded-md" : "rounded-full",
        selected ? "border-primary" : "border-muted-foreground",
        selected && multiple && "bg-primary",
      )}
    >
      {!selected ? null : multiple ? (
        <Check size={12} strokeWidth={4} color={theme.primaryForeground} />
      ) : (
        <View className="bg-primary size-2.5 rounded-full" />
      )}
    </View>
  );
}
