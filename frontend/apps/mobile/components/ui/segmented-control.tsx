import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";

export type SegmentedOption<T> = { value: T; label: string; icon?: LucideIcon };

type SegmentedControlProps<T> = {
  compact?: boolean;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T>({
  options,
  value,
  onChange,
  compact = false,
}: SegmentedControlProps<T>) {
  const theme = useThemeColors();

  return (
    <View
      role="radiogroup"
      className="border-border h-[44px] w-full flex-row overflow-hidden rounded-md border"
    >
      {options.map(({ value: optionValue, label, icon: Icon }, index) => {
        const selected = optionValue === value;
        return (
          <Pressable
            key={label}
            role="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(optionValue)}
            className={cn(
              "flex-row items-center justify-center gap-[6px]",
              compact ? "grow shrink px-1" : "flex-1",
              index > 0 && "border-border border-l",
              selected ? "bg-primary/15 active:bg-primary/25" : "active:bg-muted",
            )}
          >
            {Icon ? (
              <Icon size={16} color={selected ? theme.foreground : theme.mutedForeground} />
            ) : null}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit={compact}
              className={cn(
                "shrink text-center",
                compact ? "text-[13px]" : "text-[15px]",
                compact || selected ? "font-bold" : "font-medium",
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
