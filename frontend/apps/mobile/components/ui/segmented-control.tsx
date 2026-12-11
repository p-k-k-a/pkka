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
      className="bg-muted dark:bg-background border-border w-full flex-row rounded-lg border p-1"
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
              "min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md px-1 py-3",
              selected && "bg-primary",
            )}
          >
            {Icon ? (
              <Icon size={18} color={selected ? theme.primaryForeground : theme.mutedForeground} />
            ) : null}
            <Text
              className={cn(
                "text-center text-[13px] font-semibold",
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
