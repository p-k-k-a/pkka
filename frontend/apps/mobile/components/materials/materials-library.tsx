import { MaterialCard } from "@/components/materials/material-card";
import { Button } from "@/components/ui/button";
import { PagedList } from "@/components/ui/paged-list";
import { Input } from "@/components/ui/input";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Text } from "@/components/ui/text";
import { useMaterials } from "@/lib/materials";
import { useThemeColors } from "@/lib/theme";
import type { MaterialType } from "@pkka/api";
import { MATERIAL_TYPE_OPTIONS, PAGE_INTROS, RESULTS_HEADING } from "@pkka/domain";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHeading } from "@/components/ui/section-heading";
import { Calendar, Search, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

const TYPE_OPTIONS: SegmentedOption<MaterialType | null>[] = [
  { value: null, label: "Wszystkie" },
  ...MATERIAL_TYPE_OPTIONS,
];

type EventFilter = { id: string; title?: string };

function EventFilterChip({ title, onClear }: { title?: string; onClear: () => void }) {
  const theme = useThemeColors();

  return (
    <View className="bg-muted flex-row items-center gap-2 self-start rounded-lg py-1 pl-3 pr-1">
      <Calendar size={16} color={theme.mutedForeground} />
      <Text numberOfLines={1} className="text-foreground shrink text-sm">
        {title ?? "Wybrane wydarzenie"}
      </Text>
      <Pressable
        role="button"
        accessibilityLabel="Usuń filtr wydarzenia"
        hitSlop={8}
        onPress={onClear}
        className="active:bg-background size-8 items-center justify-center rounded-md"
      >
        <X size={16} color={theme.foreground} />
      </Pressable>
    </View>
  );
}

export function MaterialsLibrary({ initialEvent }: { initialEvent?: EventFilter }) {
  const theme = useThemeColors();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<MaterialType | null>(null);
  const [event, setEvent] = useState<EventFilter | null>(initialEvent ?? null);

  const {
    materials,
    total,
    query: materialsQuery,
  } = useMaterials({ query, type, eventId: event?.id ?? null });

  const filtered = query.trim() !== "" || type !== null || event !== null;
  const eventTitle =
    event?.title ?? materials.find((material) => material.eventId === event?.id)?.eventTitle;

  function clearFilters() {
    setQuery("");
    setType(null);
    setEvent(null);
  }

  return (
    <View className="bg-background flex-1">
      <PageHeader description={PAGE_INTROS.materials} />
      <View className="border-border gap-4 border-b px-5 py-5">
        <View className="justify-center">
          <View className="pointer-events-none absolute bottom-0 left-3 top-0 z-10 justify-center">
            <Search size={18} color={theme.mutedForeground} />
          </View>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Szukaj materiałów"
            accessibilityLabel="Szukaj materiałów"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            className="bg-muted focus:border-primary dark:focus:border-primary border-transparent pl-10 dark:border-transparent"
          />
        </View>

        <SegmentedControl compact options={TYPE_OPTIONS} value={type} onChange={setType} />

        {event ? <EventFilterChip title={eventTitle} onClear={() => setEvent(null)} /> : null}
      </View>

      <PagedList
        query={materialsQuery}
        items={materials}
        renderItem={(material) => <MaterialCard material={material} />}
        header={
          materials.length > 0 ? (
            <View className="px-5">
              <SectionHeading title={RESULTS_HEADING} count={total} />
            </View>
          ) : null
        }
        errorText="Nie udało się załadować materiałów."
        emptyText={
          filtered
            ? "Brak materiałów spełniających kryteria."
            : "Nie ma jeszcze żadnych materiałów."
        }
        emptyAction={
          filtered ? (
            <Button variant="ghost" onPress={clearFilters}>
              <Text>Wyczyść filtry</Text>
            </Button>
          ) : null
        }
      />
    </View>
  );
}
