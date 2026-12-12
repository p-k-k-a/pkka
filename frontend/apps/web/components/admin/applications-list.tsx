"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  GraduationCap,
} from "lucide-react";
import { ApplicationStatus, useListAdminApplications } from "@pkka/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CardHeading } from "@/components/content/card-heading";
import { SectionShell } from "@/components/content/section-shell";
import { LabeledDetails } from "@/components/labeled-details";
import { StatusBadge } from "@/components/applications/status-badge";
import { ADMIN_APPLICATIONS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";
import { alumnName, facultyLabel, formatPublishedAt, isAdmin, studyTypeLabel } from "@pkka/domain";

const PAGE_SIZE = 20;

export function ApplicationsList() {
  const router = useRouter();
  const { isLoading, user } = useAuth();
  const admin = isAdmin(user?.roles);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!isLoading && !admin) {
      router.replace("/dashboard");
    }
  }, [admin, isLoading, router]);

  const {
    data: response,
    isLoading: isListLoading,
    isError,
  } = useListAdminApplications(
    { status: ApplicationStatus.UNDER_REVIEW, page, size: PAGE_SIZE },
    { query: { enabled: admin } },
  );

  if (isLoading || !admin) {
    return (
      <SectionShell title="Wnioski" as="section">
        <Skeleton className="h-40 w-full max-w-3xl rounded-2xl" />
      </SectionShell>
    );
  }

  const pageData = response?.data;
  const applications = pageData?.content ?? [];
  const totalElements = pageData?.totalElements ?? 0;
  const totalPages = pageData?.totalPages ?? 0;
  const currentPage = pageData?.number ?? page;

  return (
    <SectionShell
      title="Wnioski"
      description="Nierozpatrzone wnioski weryfikacyjne oczekujące na decyzję."
      as="section"
    >
      {isListLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-destructive font-medium">Nie udało się załadować wniosków.</p>
      ) : applications.length === 0 ? (
        <p className="text-muted-foreground">Brak nierozpatrzonych wniosków.</p>
      ) : (
        <div className="space-y-4">
          {totalElements > applications.length ? (
            <p className="text-muted-foreground text-sm">
              Wyświetlono {applications.length} z {totalElements} wniosków
              {totalPages > 1 ? ` · strona ${currentPage + 1} z ${totalPages}` : ""}.
            </p>
          ) : null}

          {applications.map((item) => {
            const { application, applicant } = item;
            const applicantName = alumnName(applicant, applicant.email || "Bez imienia i nazwiska");
            const { dateLabel } = formatPublishedAt(application.createdAt);

            return (
              <Link
                key={application.id}
                href={`${ADMIN_APPLICATIONS_PATH}/${application.id}`}
                className="group focus-visible:ring-ring block rounded-xl focus-visible:ring-2 focus-visible:outline-none"
              >
                <Card className="bg-muted gap-5 rounded-xl p-6 shadow-none ring-0 transition-opacity group-hover:opacity-90">
                  <StatusBadge status={application.status} />
                  <CardHeading as="h2">{applicantName}</CardHeading>
                  <LabeledDetails
                    items={[
                      { icon: CalendarDays, label: "Złożono", value: dateLabel },
                      { icon: BookOpen, label: "Kierunek", value: application.fieldOfStudy ?? "—" },
                      {
                        icon: Building2,
                        label: "Wydział",
                        value: facultyLabel(application.faculty),
                      },
                      {
                        icon: GraduationCap,
                        label: "Studia",
                        value: `${studyTypeLabel(application.studyType)}, ${application.graduationYear ?? "—"}`,
                      },
                    ]}
                  />
                </Card>
              </Link>
            );
          })}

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
    </SectionShell>
  );
}
