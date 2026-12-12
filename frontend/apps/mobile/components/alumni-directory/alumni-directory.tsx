import { AlumniCard } from "@/components/alumni-directory/alumni-card";
import { FilterSheet } from "@/components/alumni-directory/filter-sheet";
import { SortSheet } from "@/components/alumni-directory/sort-sheet";
import { Button } from "@/components/ui/button";
import { FilterButton } from "@/components/ui/filter-button";
import { PagedList } from "@/components/ui/paged-list";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { useAlumniDirectory } from "@/lib/alumni-directory";
import {
  countActiveAlumniFilters,
  DEFAULT_ALUMNI_SORT,
  EMPTY_ALUMNI_FILTERS,
  type AlumniFilters,
  type AlumniSortOption,
  RESULTS_HEADING,
} from "@pkka/domain";
import { SectionHeading } from "@/components/ui/section-heading";
import { useThemeColors } from "@/lib/theme";
import { ArrowUpDown, Search } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

type ActiveSheet = "filter" | "sort" | null;

export function AlumniDirectory() {
  const theme = useThemeColors();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<AlumniFilters>(EMPTY_ALUMNI_FILTERS);
  const [sort, setSort] = useState<AlumniSortOption>(DEFAULT_ALUMNI_SORT);
  const [sheet, setSheet] = useState<ActiveSheet>(null);

  const filtered = query.trim() !== "" || countActiveAlumniFilters(filters) > 0;

  function clearFilters() {
    setQuery("");
    setFilters(EMPTY_ALUMNI_FILTERS);
  }

  const { alumni, total, query: alumniQuery } = useAlumniDirectory({ query, filters, sort });

  return (
    <View className="bg-background flex-1">
      {/* Pinned above the list: keeping the search TextInput out of the FlatList
          header avoids Android focus loss when results change on each keystroke. */}
      <View className="border-border gap-4 border-b px-5 py-5">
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
        query={alumniQuery}
        items={alumni}
        renderItem={(alumn) => <AlumniCard alumn={alumn} />}
        header={
          alumni.length > 0 ? (
            <View className="px-5">
              <SectionHeading title={RESULTS_HEADING} count={total} />
            </View>
          ) : null
        }
        emptyText="Brak alumnów."
        onClearFilters={filtered ? clearFilters : undefined}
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
