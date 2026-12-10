import { ChoiceMark } from "@/components/ui/choice-mark";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ALUMNI_SORT_OPTIONS, type AlumniSortOption } from "@pkka/domain";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

type SortSheetProps = {
  visible: boolean;
  value: AlumniSortOption;
  onClose: () => void;
  onApply: (value: AlumniSortOption) => void;
};

export function SortSheet({ visible, value, onClose, onApply }: SortSheetProps) {
  const [draft, setDraft] = useState<AlumniSortOption>(value);

  // Seed the draft from the applied sort only on open (see FilterSheet).
  useEffect(() => {
    if (visible) setDraft(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text variant="h3" className="text-2xl font-bold">
        Sortuj według
      </Text>

      <View className="my-4">
        {ALUMNI_SORT_OPTIONS.map((option) => {
          const selected = draft === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setDraft(option.value)}
              role="radio"
              accessibilityState={{ selected }}
              className="border-border flex-row items-center justify-between border-b py-4"
            >
              <Text className="text-foreground text-base">{option.label}</Text>
              <ChoiceMark selected={selected} />
            </Pressable>
          );
        })}
      </View>

      <View className="gap-3">
        <Button size="lg" onPress={() => onApply(draft)}>
          <Text>Zastosuj</Text>
        </Button>
        <Button variant="link" onPress={onClose}>
          <Text className="text-muted-foreground">Anuluj</Text>
        </Button>
      </View>
    </BottomSheet>
  );
}
