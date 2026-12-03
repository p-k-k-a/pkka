import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";

export type SegmentedOption<T> = { value: T; label: string; icon?: LucideIcon };

type SegmentedControlProps<T> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

export function SegmentedControl<T>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const theme = useThemeColors();

  return (
    <View
      role="radiogroup"
      className={cn("bg-muted dark:bg-background flex-row rounded-lg p-1", className)}
    >
      {options.map(({ value: optionValue, label, icon: Icon }) => {
        const selected = optionValue === value;
        return (
          <Pressable
            key={label}
            role="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(optionValue)}
            className={cn(
              "shrink grow flex-row items-center justify-center gap-1.5 rounded-md px-2 py-2",
              selected && "bg-background dark:bg-muted",
            )}
          >
            {Icon ? (
              <Icon size={14} color={selected ? theme.foreground : theme.mutedForeground} />
            ) : null}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              className={cn(
                "shrink text-[13px] font-semibold",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
