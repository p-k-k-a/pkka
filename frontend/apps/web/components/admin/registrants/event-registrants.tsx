"use client";

import { StatusPill } from "@/components/content/status-pill";
import Link from "next/link";
import { ADMIN_ALUMNI_PATH } from "@/lib/admin-paths";
import { format, parseISO } from "date-fns";
import { Download } from "lucide-react";
import {
  EventRegistrationStatus,
  useListEventRegistrations,
  type AdminEventRegistrationResponse,
} from "@pkka/api";
import { formatDateTime, pluralPl, registrationStatusLabel } from "@pkka/domain";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenState } from "@/components/content/screen-state";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv, toCsv } from "@/lib/csv";

function statusLabel(registration: AdminEventRegistrationResponse) {
  const label = registrationStatusLabel(registration.status);
  return registration.status === EventRegistrationStatus.WAITLISTED
    ? `${label} #${registration.waitlistPosition ?? "?"}`
    : label;
}

function exportCsv(eventSlug: string, registrations: AdminEventRegistrationResponse[]) {
  const csv = toCsv(
    ["Imię i nazwisko", "E-mail", "Status", "Pozycja na liście rezerwowej", "Data dołączenia"],
    registrations.map((registration) => [
      registration.displayName ?? "Usunięte konto",
      registration.email,
      registrationStatusLabel(registration.status),
      registration.waitlistPosition,
      format(parseISO(registration.registeredAt), "yyyy-MM-dd HH:mm"),
    ]),
  );
  downloadCsv(`zapisani-${eventSlug}-${format(new Date(), "yyyy-MM-dd")}.csv`, csv);
}

type EventRegistrantsProps = {
  eventId: string;
  eventSlug: string;
  eventTitle: string;
};

export function EventRegistrants({ eventId, eventSlug, eventTitle }: EventRegistrantsProps) {
  const {
    data: response,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListEventRegistrations(eventId);

  const registrations = response?.data ?? [];
  const seated = registrations.filter(
    (r) => r.status === EventRegistrationStatus.REGISTERED,
  ).length;
  const queued = registrations.length - seated;

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-end justify-between gap-4 px-6 pt-6 pb-4">
        <div className="space-y-1">
          <h2 className="font-heading text-foreground text-[23px] font-semibold tracking-tight">
            Zapisani{isLoading || isError ? "" : ` (${seated})`}
          </h2>
          <p className="text-muted-foreground text-sm">
            {isLoading || isError
              ? "Osoby zapisane na wydarzenie i lista rezerwowa."
              : queued > 0
                ? `Oraz ${queued} ${pluralPl(queued, "osoba", "osoby", "osób")} na liście rezerwowej, w kolejności awansu.`
                : "Nikt nie czeka na liście rezerwowej."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={registrations.length === 0}
          onClick={() => exportCsv(eventSlug, registrations)}
        >
          <Download data-icon="inline-start" />
          Eksport CSV
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2 px-6 pb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />
      ) : registrations.length === 0 ? (
        <p className="text-muted-foreground px-6 pb-6">Brak zapisanych osób.</p>
      ) : (
        <div className="@container">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Osoby zapisane na wydarzenie „{eventTitle}”</caption>
            <thead className="bg-muted text-muted-foreground text-xs tracking-widest uppercase @max-[560px]:sr-only">
              <tr>
                <th scope="col" className="px-6 py-3 font-semibold">
                  Uczestnik
                </th>
                <th scope="col" className="px-6 py-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="px-6 py-3 text-right font-semibold">
                  Data dołączenia
                </th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((registration) => (
                <tr
                  key={registration.registrationId}
                  className="border-border border-t @max-[560px]:grid @max-[560px]:py-2"
                >
                  <td className="min-w-0 px-6 py-3 @max-[560px]:py-1">
                    {registration.alumnusId ? (
                      <Link
                        href={`${ADMIN_ALUMNI_PATH}/${registration.alumnusId}`}
                        title={registration.displayName ?? undefined}
                        className="card-preview text-foreground font-semibold underline-offset-4 hover:underline"
                      >
                        {registration.displayName}
                      </Link>
                    ) : (
                      <p
                        title={registration.displayName ?? undefined}
                        className="card-preview text-foreground font-semibold"
                      >
                        {registration.displayName ?? "Usunięte konto"}
                      </p>
                    )}
                    <p
                      title={registration.email ?? undefined}
                      className="card-preview text-muted-foreground text-xs"
                    >
                      {registration.email}
                    </p>
                  </td>
                  <td className="min-w-0 px-6 py-3 @max-[560px]:py-1">
                    <StatusPill
                      tone={
                        registration.status === EventRegistrationStatus.WAITLISTED
                          ? "amber"
                          : "blue"
                      }
                    >
                      {statusLabel(registration)}
                    </StatusPill>
                  </td>
                  <td className="text-muted-foreground px-6 py-3 text-right tabular-nums @max-[560px]:py-1 @max-[560px]:text-left">
                    {formatDateTime(registration.registeredAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
