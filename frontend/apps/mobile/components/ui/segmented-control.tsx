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
};

export function SegmentedControl<T>({ options, value, onChange }: SegmentedControlProps<T>) {
  const theme = useThemeColors();

  return (
    <View
      role="radiogroup"
      className="bg-muted dark:bg-background border-border h-[44px] w-full flex-row rounded-xl border p-[4px]"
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
              "flex-1 flex-row items-center justify-center gap-[6px] rounded-lg",
              selected && "bg-primary",
            )}
          >
            {Icon ? (
              <Icon size={16} color={selected ? theme.primaryForeground : theme.mutedForeground} />
            ) : null}
            <Text
              numberOfLines={1}
              className={cn(
                "shrink text-center text-[15px] font-medium",
                selected ? "text-primary-foreground" : "text-muted-foreground",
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
