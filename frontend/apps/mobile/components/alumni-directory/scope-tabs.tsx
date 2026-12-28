import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import type { AlumniScope } from "@pkka/domain";
import { Pressable, View } from "react-native";

const SCOPES: { value: AlumniScope; label: string }[] = [
  { value: "all", label: "Wszyscy" },
  { value: "contacts", label: "Kontakty" },
];

type ScopeTabsProps = {
  value: AlumniScope;
  /** Undefined until the count is known. */
  counts: Record<AlumniScope, number | undefined>;
  onChange: (scope: AlumniScope) => void;
};

export function ScopeTabs({ value, counts, onChange }: ScopeTabsProps) {
  return (
    <View role="tablist" className="flex-row flex-wrap gap-x-6 gap-y-2 px-5">
      {SCOPES.map(({ value: scope, label }) => {
        const selected = scope === value;
        const count = counts[scope];
        return (
          <Pressable
            key={scope}
            role="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={count === undefined ? label : `${label}: ${count}`}
            hitSlop={10}
            onPress={() => onChange(scope)}
            className="flex-row items-center gap-1.5 active:opacity-60"
          >
            <Text
              className={cn(
                "font-heading text-xl font-semibold",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {/* Leave room for Android text measurement rounding so the last letter stays visible. */}
              {label}{" "}
            </Text>
            <View
              className={cn(
                "rounded-full px-2.5 py-0.5",
                selected ? "bg-accent/15 dark:bg-primary/25" : "bg-muted",
              )}
            >
              <Text
                className={cn(
                  "text-sm font-medium tabular-nums",
                  selected ? "text-accent dark:text-primary" : "text-muted-foreground",
                )}
              >
                {count ?? "–"}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
