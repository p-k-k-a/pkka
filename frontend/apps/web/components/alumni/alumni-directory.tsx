"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import {
  type PageResponseAlumniListItemResponse,
  useListAlumni,
  useListAlumniTags,
} from "@pkka/api";
import {
  ALUMNI_SORT_OPTIONS,
  buildAlumniParams,
  type AlumniFilters,
  type AlumniSortOption,
} from "@pkka/domain";
import { AlumniCard } from "@/components/alumni/alumni-card";
import { AlumniFiltersPanel, type AlumniTagsQuery } from "@/components/alumni/alumni-filters";
import { AlumniSectionTabs } from "@/components/alumni/alumni-section-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ALUMNI_DIRECTORY_HREF,
  parseAlumniSearchParams,
  toAlumniSearchString,
} from "@/lib/alumni-search-params";
import { useDebouncedValue } from "@/lib/use-debounced-value";

export function AlumniDirectory() {
  const directory = useAlumniDirectoryState();
  const { data, isPending, isError, isPlaceholderData, refetch } = useListAlumni(
    directory.params,
    // Keeps the current results on screen while the next page or filter loads.
    { query: { placeholderData: (previous) => previous } },
  );
  const tagsQuery = useListAlumniTags();
  return (
    <AlumniDirectoryView
      directory={directory}
      directoryHref={ALUMNI_DIRECTORY_HREF}
      tabs={<AlumniSectionTabs />}
      tagsQuery={tagsQuery}
      pageData={data?.status === 200 ? data.data : undefined}
      isPending={isPending}
      isError={isError}
      isPlaceholderData={isPlaceholderData}
      refetch={refetch}
    />
  );
}

export function useAlumniDirectoryState() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The URL is read once: afterwards the state drives the URL, not the other way round.
  const [initial] = useState(() => parseAlumniSearchParams(searchParams));
  const [query, setQuery] = useState(initial.query);
  const [filters, setFilters] = useState<AlumniFilters>(initial.filters);
  const [sort, setSort] = useState<AlumniSortOption>(initial.sort);
  const [page, setPage] = useState(initial.page);
  const debouncedQuery = useDebouncedValue(query);

  // A new search starts from the first page once the typed text settles. Resetting the page on
  // each keystroke would fetch page 0 of the old search before the debounce fires.
  const [settledQuery, setSettledQuery] = useState(debouncedQuery);
  if (debouncedQuery !== settledQuery) {
    setSettledQuery(debouncedQuery);
    setPage(0);
  }

  // Kept in the URL so the criteria survive a visit to a profile and can be shared.
  const search = toAlumniSearchString({ query: debouncedQuery, filters, sort, page });
  const currentSearch = searchParams.toString();
  useEffect(() => {
    if (search !== (currentSearch ? `?${currentSearch}` : "")) {
      router.replace(`${pathname}${search}`, { scroll: false });
    }
  }, [search, currentSearch, pathname, router]);

  const params = { ...buildAlumniParams(debouncedQuery, filters, sort), page };
  return { query, setQuery, filters, setFilters, sort, setSort, page, setPage, params };
}

type AlumniDirectoryViewProps = {
  directory: ReturnType<typeof useAlumniDirectoryState>;
  directoryHref: string;
  tabs?: React.ReactNode;
  tagsQuery: AlumniTagsQuery;
  pageData: PageResponseAlumniListItemResponse | undefined;
  isPending: boolean;
  isError: boolean;
  isPlaceholderData: boolean;
  refetch: () => unknown;
};

export function AlumniDirectoryView({
  directory,
  directoryHref,
  tabs,
  tagsQuery,
  pageData,
  isPending,
  isError,
  isPlaceholderData,
  refetch,
}: AlumniDirectoryViewProps) {
  const { query, setQuery, filters, setFilters, sort, setSort, page, setPage } = directory;
  const resultsRef = useRef<HTMLDivElement>(null);
  const alumni = pageData?.content ?? [];
  const totalPages = pageData?.totalPages ?? 0;
  const totalElements = pageData?.totalElements ?? 0;

  function goToPage(next: number) {
    setPage(next);
    // Instant on purpose: a smooth scroll gets cut short when the shorter next page
    // replaces the current one mid-animation.
    resultsRef.current?.scrollIntoView({ block: "start" });
  }

  // Any change to the criteria starts again from the first page.
  function updateFilters(nextFilters: AlumniFilters) {
    setFilters(nextFilters);
    setPage(0);
  }

  return (
    <div className="flex flex-col">
      <section className="bg-background px-4 pt-10 pb-6 md:px-10 md:pt-16 md:pb-8">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-8">
          <div className="space-y-6">
            <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight md:text-[33px]">
              Alumni
            </h1>
            {tabs}
            <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">
              Szukaj po nazwisku, stanowisku lub firmie.
            </p>
          </div>

          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Label htmlFor="alumni-search" className="sr-only">
                Szukaj alumnów
              </Label>
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                id="alumni-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Szukaj po nazwisku, firmie…"
                className="h-11 pl-9"
              />
            </div>
            <div className="md:w-64">
              <Label htmlFor="alumni-sort" className="sr-only">
                Sortuj
              </Label>
              <Select
                id="alumni-sort"
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as AlumniSortOption);
                  setPage(0);
                }}
              >
                {ALUMNI_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-background px-4 pb-10 md:px-10 md:pb-20">
        <div className="mx-auto grid max-w-[1280px] items-start gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="lg:sticky lg:top-6">
            <AlumniFiltersPanel tagsQuery={tagsQuery} value={filters} onChange={updateFilters} />
          </aside>

          <div ref={resultsRef} className="flex scroll-mt-6 flex-col gap-6">
            {isPending ? (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="bg-muted h-72 w-full rounded-none" />
                ))}
              </div>
            ) : isError && !pageData ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-destructive font-medium">Nie udało się załadować alumnów.</p>
                <Button type="button" variant="outline" onClick={() => void refetch()}>
                  Spróbuj ponownie
                </Button>
              </div>
            ) : alumni.length === 0 ? (
              <p className="text-muted-foreground">Brak alumnów spełniających kryteria.</p>
            ) : (
              <>
                <p className="text-muted-foreground text-sm" aria-live="polite">
                  Znaleziono: <span className="text-foreground font-semibold">{totalElements}</span>
                </p>
                <div
                  className={`grid grid-cols-1 gap-8 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${isPlaceholderData ? "opacity-60" : ""}`}
                >
                  {alumni.map((alumn) => (
                    <AlumniCard key={alumn.id} alumn={alumn} directoryHref={directoryHref} />
                  ))}
                </div>
                {totalPages > 1 ? (
                  <div className="flex items-center justify-between gap-4 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 0 || isPlaceholderData}
                      onClick={() => goToPage(Math.max(0, page - 1))}
                    >
                      <ArrowLeft data-icon="inline-start" />
                      Poprzednia
                    </Button>
                    <span className="text-muted-foreground text-sm">
                      Strona {page + 1} z {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages - 1 || isPlaceholderData}
                      onClick={() => goToPage(page + 1)}
                    >
                      Następna
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
