"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import {
  type PageResponseAlumniListItemResponse,
  useListAlumni,
  useListAlumniTags,
  useListContacts,
} from "@pkka/api";
import {
  ALUMNI_SORT_OPTIONS,
  buildAlumniParams,
  getProfileContacts,
  type AlumniFilters,
  type AlumniScope,
  type AlumniSortOption,
  PAGE_INTROS,
  RESULTS_HEADING,
} from "@pkka/domain";
import { SectionHeading } from "@/components/content/section-heading";
import { AlumniCard } from "@/components/alumni/alumni-card";
import { AlumniFiltersPanel, type AlumniTagsQuery } from "@/components/alumni/alumni-filters";
import { AlumniScopeTabs } from "@/components/alumni/alumni-scope-tabs";
import { PageHeader, PageIntro } from "@/components/content/page-header";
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
  const { debouncedQuery, filters, sort, scope, setScope, page, setPage } = directory;
  const paramsFor = (target: AlumniScope) => ({
    ...buildAlumniParams(debouncedQuery, filters, sort, target),
    page: target === scope ? page : 0,
  });
  // Both scopes load, so each heading shows how many people match before it is opened.
  // Previous results stay on screen while the next page or filter loads.
  const directories = {
    all: useListAlumni(paramsFor("all"), {
      query: { placeholderData: (previous) => previous },
    }),
    contacts: useListAlumni(paramsFor("contacts"), {
      query: { placeholderData: (previous) => previous },
    }),
  };
  const { data, isPending, isError, isPlaceholderData, refetch } = directories[scope];
  const pageData = data?.status === 200 ? data.data : undefined;
  const contactList = useListContacts();
  const contacts = contactList.data?.status === 200 ? contactList.data.data : undefined;
  const tagsQuery = useListAlumniTags();

  // Removing the only contact on the last page would otherwise leave an empty page with no pager.
  const lastPage = (pageData?.totalPages ?? 0) - 1;
  if (scope === "contacts" && !isPlaceholderData && lastPage >= 0 && page > lastPage) {
    setPage(lastPage);
  }

  function totalOf({ data }: (typeof directories)[AlumniScope]) {
    return data?.status === 200 ? data.data.totalElements : undefined;
  }

  return (
    <AlumniDirectoryView
      directory={directory}
      directoryHref={ALUMNI_DIRECTORY_HREF}
      scopeTabs={
        <AlumniScopeTabs
          value={scope}
          counts={{ all: totalOf(directories.all), contacts: totalOf(directories.contacts) }}
          onChange={(next) => {
            setScope(next);
            setPage(0);
          }}
        />
      }
      discordUrls={
        scope === "contacts"
          ? new Map(contacts?.map((c) => [c.id, getProfileContacts(c).discordUrl]))
          : undefined
      }
      emptyText={
        scope === "all"
          ? undefined
          : contacts?.length === 0
            ? "Nie masz jeszcze kontaktów. Dodawaj alumnów przyciskiem „Dodaj do kontaktów” na ich profilu."
            : "Brak kontaktów spełniających kryteria."
      }
      tagsQuery={tagsQuery}
      pageData={pageData}
      // The cards and their Discord buttons appear together.
      isPending={isPending || (scope === "contacts" && contactList.isPending)}
      isError={isError}
      isPlaceholderData={isPlaceholderData}
      refetch={refetch}
    />
  );
}

export function useAlumniDirectoryState() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The URL is read once: afterwards the state drives the URL, not the other way round.
  const [initial] = useState(() => parseAlumniSearchParams(searchParams));
  const [query, setQuery] = useState(initial.query);
  const [filters, setFilters] = useState<AlumniFilters>(initial.filters);
  const [sort, setSort] = useState<AlumniSortOption>(initial.sort);
  const [scope, setScope] = useState<AlumniScope>(initial.scope);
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
  const search = toAlumniSearchString({ query: debouncedQuery, filters, sort, scope, page });
  const currentSearch = searchParams.toString();
  useEffect(() => {
    if (search !== (currentSearch ? `?${currentSearch}` : "")) {
      // router.replace does nothing here after a full load of an address with a query.
      window.history.replaceState(null, "", `${pathname}${search}`);
    }
  }, [search, currentSearch, pathname]);

  const params = { ...buildAlumniParams(debouncedQuery, filters, sort), page };
  return {
    query,
    debouncedQuery,
    setQuery,
    filters,
    setFilters,
    sort,
    setSort,
    scope,
    setScope,
    page,
    setPage,
    params,
  };
}

type AlumniDirectoryViewProps = {
  directory: ReturnType<typeof useAlumniDirectoryState>;
  directoryHref: string;
  /** Takes the place of the "Wyniki" heading and the intro text under the title. */
  scopeTabs?: React.ReactNode;
  discordUrls?: ReadonlyMap<string, string | null>;
  emptyText?: string;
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
  scopeTabs,
  discordUrls,
  emptyText = "Brak alumnów spełniających kryteria.",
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
      <PageIntro contentClassName="flex flex-col gap-8">
        <PageHeader title="Alumni" description={scopeTabs ? undefined : PAGE_INTROS.alumni} />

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
      </PageIntro>

      <section className="bg-background px-4 pb-10 md:px-10 md:pb-20">
        <div className="page-width grid items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-6">
            <AlumniFiltersPanel tagsQuery={tagsQuery} value={filters} onChange={updateFilters} />
          </aside>

          <div ref={resultsRef} className="flex scroll-mt-6 flex-col gap-6">
            {scopeTabs}
            {isPending ? (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="bg-muted h-72 w-full rounded-xl" />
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
              <p className="text-muted-foreground">{emptyText}</p>
            ) : (
              <>
                {scopeTabs ? null : (
                  <div aria-live="polite">
                    <SectionHeading title={RESULTS_HEADING} count={totalElements} />
                  </div>
                )}
                <div
                  className={`grid grid-cols-1 gap-8 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${isPlaceholderData ? "opacity-60" : ""}`}
                >
                  {alumni.map((alumn) => (
                    <AlumniCard
                      key={alumn.id}
                      alumn={alumn}
                      directoryHref={directoryHref}
                      discordUrl={discordUrls?.get(alumn.id)}
                    />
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
