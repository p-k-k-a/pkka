import { TabHeader } from "@/components/app-menu/tab-header";
import { useIsAlumni } from "@/components/auth/require-alumni";
import { EventCard } from "@/components/events/event-card";
import {
  countActiveEventFilters,
  EMPTY_EVENT_FILTERS,
  EventFilterSheet,
  type EventFilters,
} from "@/components/events/event-filter-sheet";
import { FilterButton } from "@/components/ui/filter-button";
import { PagedList } from "@/components/ui/paged-list";
import { PageHeader } from "@/components/ui/page-header";
import { useHeaderScroll } from "@/lib/header-scroll";
import { nextPageParam, pageItems } from "@/lib/pagination";
import { keepPreviousData } from "@tanstack/react-query";
import { Audience, EventTimeframe, useListEventsInfinite } from "@pkka/api";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { PAGE_INTROS } from "@pkka/domain";

const PAGE_SIZE = 20;

export default function EventsScreen() {
  const scroll = useHeaderScroll();
  const [filters, setFilters] = useState<EventFilters>(EMPTY_EVENT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isAlumni = useIsAlumni();
  const appliedFilters = { ...filters, alumniOnly: isAlumni && filters.alumniOnly };
  const { timeframe } = appliedFilters;
  const archive = timeframe === EventTimeframe.PAST;
  const query = useListEventsInfinite(
    {
      size: PAGE_SIZE,
      timeframe,
      ...(appliedFilters.alumniOnly ? { audience: Audience.ALL_ALUMNI } : {}),
      ...(archive ? { sort: ["startsAt,desc"] } : {}),
    },
    {
      query: {
        initialPageParam: 0,
        getNextPageParam: nextPageParam,
        placeholderData: keepPreviousData,
      },
    },
  );

  const events = useMemo(() => pageItems(query.data?.pages), [query.data]);

  return (
    <View className="bg-background flex-1">
      <TabHeader title="Wydarzenia" scroll={scroll} />
      <PagedList
        query={query}
        items={events}
        renderItem={(event) => <EventCard event={event} />}
        scroll={scroll}
        header={
          <View className="gap-6">
            <PageHeader description={PAGE_INTROS.events} scroll={scroll} />
            <View className="flex-row px-5">
              <FilterButton
                count={countActiveEventFilters(appliedFilters)}
                onPress={() => setFiltersOpen(true)}
              />
            </View>
          </View>
        }
        emptyText={archive ? "Brak wydarzeń w archiwum." : "Brak nadchodzących wydarzeń."}
        onClearFilters={
          countActiveEventFilters(appliedFilters) > 0
            ? () => setFilters(EMPTY_EVENT_FILTERS)
            : undefined
        }
      />
      <EventFilterSheet
        visible={filtersOpen}
        value={appliedFilters}
        showAudience={isAlumni}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFiltersOpen(false);
        }}
      />
    </View>
  );
}
