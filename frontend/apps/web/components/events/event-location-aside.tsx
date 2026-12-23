import { Calendar, CalendarClock, Clock, MapPin, Users } from "lucide-react";
import type { EventDetailsResponse, EventListItemResponse } from "@pkka/api";
import {
  eventLocationLabel,
  registrationDeadlineLabel,
  formatEventDateComma,
  formatSeatsRemaining,
  formatTimeRange,
  isEventRegistrationClosed,
  seatLimitLabel,
  seatsLeftLabel,
} from "@pkka/domain";
import { cn } from "@/lib/utils";

export type EventSchedule = Pick<
  EventListItemResponse,
  "type" | "startsAt" | "endsAt" | "location"
>;

function splitLocation(location: string) {
  const trimmed = location.trim();
  const comma = trimmed.indexOf(",");
  if (comma === -1) {
    return { primary: trimmed, secondary: null };
  }
  return {
    primary: trimmed.slice(0, comma).trim(),
    secondary: trimmed.slice(comma + 1).trim() || null,
  };
}

export function EventLocationAside({
  event,
  className,
}: {
  event: EventSchedule &
    Pick<EventDetailsResponse, "seatLimit" | "seatsTaken" | "registrationClosesAt">;
  className?: string;
}) {
  const location = eventLocationLabel(event.type, event.location);
  const { primary, secondary } = splitLocation(location);
  const closed = isEventRegistrationClosed(event);
  const seats = formatSeatsRemaining(event.seatLimit, event.seatsTaken);
  const deadline = event.registrationClosesAt
    ? registrationDeadlineLabel(event.registrationClosesAt, closed)
    : null;
  const full = seats != null && seats.remaining <= 0;

  return (
    <aside className={cn("border-accent border-l-2 pl-6", className)}>
      <p className="text-accent mb-6 text-xs font-semibold tracking-widest uppercase">
        Lokalizacja i czas
      </p>
      <ul className="space-y-5">
        <li className="flex items-start gap-3">
          <Calendar className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="text-foreground text-sm font-semibold">
            {formatEventDateComma(event.startsAt)}
          </p>
        </li>
        <li className="flex items-start gap-3">
          <Clock className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="text-foreground text-sm font-semibold">
            {formatTimeRange(event.startsAt, event.endsAt)}
          </p>
        </li>
        <li className="flex items-start gap-3">
          <MapPin className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-foreground text-sm font-semibold">{primary}</p>
            {secondary ? <p className="text-muted-foreground mt-1 text-sm">{secondary}</p> : null}
          </div>
        </li>
        {deadline ? (
          <li className="flex items-start gap-3">
            <CalendarClock
              className="text-muted-foreground mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p className="text-foreground text-sm font-semibold">{deadline}</p>
          </li>
        ) : null}
        {seats ? (
          <li className="flex items-start gap-3">
            <Users
              className={cn(
                "mt-0.5 size-4 shrink-0",
                full ? "text-destructive" : "text-muted-foreground",
              )}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm font-semibold",
                  full ? "text-destructive" : "text-foreground",
                )}
              >
                {seatsLeftLabel(seats.remaining)}
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                {seatLimitLabel(seats.limit, full && !closed)}
              </p>
            </div>
          </li>
        ) : null}
      </ul>
    </aside>
  );
}
