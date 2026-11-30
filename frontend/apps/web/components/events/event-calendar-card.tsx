import { AlumniOnlyBadge } from "@/components/content/alumni-only-badge";
import type { ReactNode } from "react";
import Link from "next/link";
import { Calendar, Check, Clock, MapPin, UserRound } from "lucide-react";
import { Audience, EventRegistrationStatus } from "@pkka/api";
import { LabeledDetails } from "@/components/labeled-details";
import { CardCover } from "@/components/content/card-cover";
import { CardLinkFooter } from "@/components/content/card-link-footer";
import { Card } from "@/components/ui/card";
import { eventDetailHref, type EventPathVariant } from "@/lib/event-paths";
import {
  eventLocationLabel,
  eventTypeLabelUpper,
  formatEventDateComma,
  formatTimeRange,
  registrationStatusLabelUpper,
} from "@pkka/domain";
import { cn } from "@/lib/utils";
import { type EventSchedule } from "@/components/events/event-location-aside";
import { eventTypeBadgeClass } from "@/lib/event-type-badge";

export type EventCalendarCardData = EventSchedule & {
  slug: string;
  title: string;
  /** The viewer's own sign-up, when the list endpoint knows it. */
  registrationStatus?: EventRegistrationStatus;
  audience?: Audience;
  coverImageUrl?: string;
};

export function EventBadges({ event }: { event: EventCalendarCardData }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={cn(
          "inline-flex w-fit rounded-lg px-3 py-1 text-[11px] font-semibold tracking-widest uppercase",
          eventTypeBadgeClass(event.type),
        )}
      >
        {eventTypeLabelUpper(event.type)}
      </span>
      {event.audience === Audience.ALL_ALUMNI ? <AlumniOnlyBadge /> : null}
      {event.registrationStatus ? (
        <span className="border-primary bg-primary/15 text-foreground inline-flex w-fit items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-semibold tracking-widest uppercase">
          {event.registrationStatus === EventRegistrationStatus.WAITLISTED ? (
            <Clock className="size-3" aria-hidden="true" />
          ) : (
            <Check className="size-3" aria-hidden="true" />
          )}
          {registrationStatusLabelUpper(event.registrationStatus)}
        </span>
      ) : null}
    </div>
  );
}

export function EventScheduleList({ event }: { event: EventCalendarCardData }) {
  const location = eventLocationLabel(event.type, event.location);
  return (
    <ul className="text-muted-foreground space-y-3 text-sm">
      <li className="flex items-start gap-3">
        <Calendar className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{formatEventDateComma(event.startsAt)}</span>
      </li>
      <li className="flex items-start gap-3">
        <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{formatTimeRange(event.startsAt, event.endsAt)}</span>
      </li>
      <li className="flex items-start gap-3">
        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{location}</span>
      </li>
    </ul>
  );
}

type EventCalendarCardProps = {
  event: EventCalendarCardData;
  variant?: EventPathVariant;
  href?: string;
  preview?: boolean;
  footer?: ReactNode;
  labeled?: { author?: string };
  className?: string;
};

export function EventCalendarCard({
  event,
  variant = "public",
  href,
  preview = false,
  footer,
  labeled,
  className,
}: EventCalendarCardProps) {
  const location = eventLocationLabel(event.type, event.location);
  const target = href ?? eventDetailHref(event.slug, variant);

  const inner = (
    <Card
      className={cn(
        "bg-muted flex h-full flex-col gap-6 overflow-hidden rounded-xl p-6 shadow-none ring-0",
        className,
      )}
    >
      <CardCover imageUrl={event.coverImageUrl} className="-mx-6 -mt-6 w-auto" />
      <EventBadges event={event} />
      <h3 className="font-heading text-foreground text-lg leading-snug font-semibold">
        {event.title.trim() || "Tytuł wydarzenia"}
      </h3>
      {labeled ? (
        <LabeledDetails
          items={[
            {
              icon: Calendar,
              label: "Termin",
              value: `${formatEventDateComma(event.startsAt)}, ${formatTimeRange(event.startsAt, event.endsAt)}`,
            },
            { icon: MapPin, label: "Miejsce", value: location },
            { icon: UserRound, label: "Autor", value: labeled.author ?? "nieznany" },
          ]}
        />
      ) : (
        <EventScheduleList event={event} />
      )}
      {footer ?? <CardLinkFooter>Czytaj dalej</CardLinkFooter>}
    </Card>
  );

  if (preview || footer) {
    return inner;
  }

  return (
    <Link
      href={target}
      className="group focus-visible:ring-ring block h-full rounded-xl transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none"
    >
      {inner}
    </Link>
  );
}
