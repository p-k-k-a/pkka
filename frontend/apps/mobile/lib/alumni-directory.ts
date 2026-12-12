import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useListAlumniInfinite, type AlumniListItemResponse } from "@pkka/api";
import { buildAlumniParams, type AlumniFilters, type AlumniSortOption } from "@pkka/domain";
import { keepPreviousData } from "@tanstack/react-query";
import { useMemo } from "react";

type UseAlumniDirectoryArgs = {
  query: string;
  filters: AlumniFilters;
  sort: AlumniSortOption;
};

export function useAlumniDirectory({ query, filters, sort }: UseAlumniDirectoryArgs) {
  const debouncedQuery = useDebouncedValue(query);
  const params = buildAlumniParams(debouncedQuery, filters, sort);

  const result = useListAlumniInfinite(params, {
    query: {
      initialPageParam: 0,
      placeholderData: keepPreviousData,
      getNextPageParam: (lastPage) => {
        if (lastPage.status !== 200) return undefined;
        const page = lastPage.data;
        const next = (page.number ?? 0) + 1;
        return next < (page.totalPages ?? 0) ? next : undefined;
      },
    },
  });

  const alumni = useMemo<AlumniListItemResponse[]>(
    () =>
      result.data?.pages.flatMap((page) =>
        page.status === 200 ? (page.data.content ?? []) : [],
      ) ?? [],
    [result.data],
  );

  const firstPage = result.data?.pages[0];
  const total =
    firstPage?.status === 200 ? (firstPage.data.totalElements ?? alumni.length) : alumni.length;

  return { alumni, total, query: result };
}
