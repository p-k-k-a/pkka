import { AlumniCard } from "@/components/alumni-directory/alumni-card";
import { FilterSheet } from "@/components/alumni-directory/filter-sheet";
import { SortSheet } from "@/components/alumni-directory/sort-sheet";
import { Button } from "@/components/ui/button";
import { FilterButton } from "@/components/ui/filter-button";
import { PagedList } from "@/components/ui/paged-list";
import { Input } from "@/components/ui/input";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Text } from "@/components/ui/text";
import { useAlumniDirectory } from "@/lib/alumni-directory";
import { useContacts } from "@/lib/contacts";
import {
  countActiveAlumniFilters,
  DEFAULT_ALUMNI_SORT,
  EMPTY_ALUMNI_FILTERS,
  getProfileContacts,
  type AlumniFilters,
  type AlumniScope,
  type AlumniSortOption,
  RESULTS_HEADING,
} from "@pkka/domain";
import { SectionHeading } from "@/components/ui/section-heading";
import { useThemeColors } from "@/lib/theme";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowUpDown, Search } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

type ActiveSheet = "filter" | "sort" | null;

const SCOPE_OPTIONS: SegmentedOption<AlumniScope>[] = [
  { value: "all", label: "Wszyscy" },
  { value: "contacts", label: "Kontakty" },
];

export function AlumniDirectory() {
  const theme = useThemeColors();
  const params = useLocalSearchParams<{ scope?: string }>();
  const scope: AlumniScope = params.scope === "contacts" ? "contacts" : "all";
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<AlumniFilters>(EMPTY_ALUMNI_FILTERS);
  const [sort, setSort] = useState<AlumniSortOption>(DEFAULT_ALUMNI_SORT);
  const [sheet, setSheet] = useState<ActiveSheet>(null);

  const { alumni, total, query: alumniQuery } = useAlumniDirectory({ query, filters, sort, scope });
  const { contacts, query: contactsQuery } = useContacts();
  const discordIds = new Map(
    contacts?.map((contact) => [contact.id, getProfileContacts(contact).discordId]),
  );

  return (
    <View className="bg-background flex-1">
      {/* Pinned above the list: keeping the search TextInput out of the FlatList
          header avoids Android focus loss when results change on each keystroke. */}
      <View className="border-border gap-4 border-b px-5 py-5">
        <SegmentedControl
          options={SCOPE_OPTIONS}
          value={scope}
          onChange={(next) => router.setParams({ scope: next })}
        />
        <View className="justify-center">
          <View className="pointer-events-none absolute bottom-0 left-3 top-0 z-10 justify-center">
            <Search size={18} color={theme.mutedForeground} />
          </View>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Szukaj alumnów"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            className="bg-muted focus:border-primary dark:focus:border-primary border-transparent pl-10 dark:border-transparent"
          />
        </View>

        <View className="flex-row gap-3">
          <FilterButton
            count={countActiveAlumniFilters(filters)}
            onPress={() => setSheet("filter")}
          />
          <Button variant="outline" className="flex-1" onPress={() => setSheet("sort")}>
            <ArrowUpDown size={16} color={theme.foreground} />
            <Text>Sortuj</Text>
          </Button>
        </View>
      </View>

      <PagedList
        query={{
          ...alumniQuery,
          // The cards' Discord buttons come from the contacts, so a pull refreshes those too.
          refetch: () =>
            Promise.all([alumniQuery.refetch(), scope === "contacts" && contactsQuery.refetch()]),
        }}
        items={alumni}
        renderItem={(alumn) => (
          <AlumniCard
            alumn={alumn}
            discordId={scope === "contacts" ? discordIds.get(alumn.id) : undefined}
          />
        )}
        header={
          alumni.length > 0 ? (
            <View className="px-5">
              <SectionHeading title={RESULTS_HEADING} count={total} />
            </View>
          ) : null
        }
        errorText="Nie udało się załadować alumnów."
        emptyText={
          scope === "all"
            ? "Brak alumnów spełniających kryteria."
            : contacts?.length === 0
              ? "Nie masz jeszcze kontaktów. Dodawaj alumnów przyciskiem „Dodaj do kontaktów” na ich profilu."
              : "Brak kontaktów spełniających kryteria."
        }
      />

      <FilterSheet
        visible={sheet === "filter"}
        value={filters}
        onClose={() => setSheet(null)}
        onApply={(next) => {
          setFilters(next);
          setSheet(null);
        }}
      />
      <SortSheet
        visible={sheet === "sort"}
        value={sort}
        onClose={() => setSheet(null)}
        onApply={(next) => {
          setSort(next);
          setSheet(null);
        }}
      />
    </View>
  );
}
