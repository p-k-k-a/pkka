"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Audience, EventTimeframe, useListEvents } from "@pkka/api";
import { SCREEN_STATE_COPY } from "@pkka/domain";
import { ScreenState } from "@/components/content/screen-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EventBadges,
  EventCalendarCard,
  EventScheduleList,
} from "@/components/events/event-calendar-card";
import { FeaturedCard } from "@/components/content/featured-card";
import { PageHeader, PageIntro } from "@/components/content/page-header";
import { cardCoverImageSrc } from "@/lib/content-images";
import { EventsArchiveBand } from "@/components/events/events-archive-band";
import { eventDetailHref, eventsListHref, type EventPathVariant } from "@/lib/event-paths";
import { useVerificationStatus } from "@/lib/use-verification-status";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { PAGE_INTROS } from "@pkka/domain";

const PAGE_SIZE = 20;

type EventsListProps = {
  variant?: EventPathVariant;
  archive?: boolean;
};

const AUDIENCE_CHIPS = [
  { alumniOnly: false, label: "Wszystkie" },
  { alumniOnly: true, label: "Dla alumnów" },
];

function AudienceChips({ value, onChange }: { value: boolean; onChange: (next: boolean) => void }) {
  return (
    <div role="radiogroup" aria-label="Rodzaj wydarzeń" className="flex flex-wrap gap-2">
      {AUDIENCE_CHIPS.map((chip) => {
        const selected = chip.alumniOnly === value;
        return (
          <button
            key={chip.label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(chip.alumniOnly)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              selected
                ? "bg-band-foreground border-band-foreground text-band"
                : "border-border text-foreground hover:bg-muted",
            )}
          >
            {selected ? <Check className="size-4" aria-hidden="true" /> : null}
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}

function EventCardSkeleton() {
  return <Skeleton className="bg-muted h-72 w-full rounded-xl" />;
}

export function EventsList({ variant = "public", archive = false }: EventsListProps) {
  const [page, setPage] = useState(0);
  const [alumniOnly, setAlumniOnly] = useState(false);
  const { isVerified } = useVerificationStatus();
  const timeframe = archive ? EventTimeframe.PAST : EventTimeframe.UPCOMING;
  const {
    data: response,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListEvents({
    page,
    size: PAGE_SIZE,
    timeframe,
    ...(isVerified && alumniOnly ? { audience: Audience.ALL_ALUMNI } : {}),
    ...(archive ? { sort: ["startsAt,desc"] } : {}),
  });
  const pageData = response?.data;
  const events = pageData?.content ?? [];
  const totalPages = pageData?.totalPages ?? 0;
  const currentPage = pageData?.number ?? page;

  return (
    <div className="flex min-h-full flex-col">
      <PageIntro className={variant === "dashboard" ? undefined : "bg-muted"}>
        <PageHeader
          title={archive ? "Archiwum wydarzeń" : "Wydarzenia"}
          description={archive ? undefined : PAGE_INTROS.events}
        >
          {archive ? (
            <Button asChild variant="link" size="lg" className="h-auto px-0 underline">
              <Link href={eventsListHref(variant)}>
                <ArrowLeft data-icon="inline-start" />
                Wróć do nadchodzących wydarzeń
              </Link>
            </Button>
          ) : null}
        </PageHeader>
      </PageIntro>

      <section
        id="kalendarz"
        className={`bg-background flex-1 px-4 md:px-10 ${variant === "dashboard" ? "pb-10 md:pb-20" : "py-10 md:py-20"}`}
      >
        <div className="page-width space-y-8">
          {isVerified ? (
            <AudienceChips
              value={alumniOnly}
              onChange={(next) => {
                setAlumniOnly(next);
                setPage(0);
              }}
            />
          ) : null}
          {isLoading ? (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <EventCardSkeleton key={i} />
              ))}
            </div>
          ) : isError ? (
            <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />
          ) : events.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted-foreground">
                {archive ? "Brak wydarzeń w archiwum." : "Brak nadchodzących wydarzeń."}
              </p>
              {alumniOnly ? (
                <Button type="button" variant="outline" onClick={() => setAlumniOnly(false)}>
                  {SCREEN_STATE_COPY.clearFilters}
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                {events.map((event, index) =>
                  index === 0 && !archive && currentPage === 0 ? (
                    <FeaturedCard
                      key={event.id}
                      href={eventDetailHref(event.slug, variant)}
                      imageSrc={cardCoverImageSrc(event.coverImageUrl)}
                      imageAlt=""
                      unoptimized
                      badge={<EventBadges event={event} />}
                      title={event.title}
                      meta={<EventScheduleList event={event} />}
                      className="md:col-span-2 lg:col-span-3"
                    />
                  ) : (
                    <EventCalendarCard key={event.id} event={event} variant={variant} />
                  ),
                )}
              </div>
              {totalPages > 1 ? (
                <div className="flex items-center justify-between gap-4 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 0}
                    onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  >
                    <ArrowLeft data-icon="inline-start" />
                    Poprzednia
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages - 1}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Następna
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {archive ? null : <EventsArchiveBand variant={variant} />}
    </div>
  );
}
