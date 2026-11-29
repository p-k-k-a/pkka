import type { AdminApplicationResponse, ApplicationResponse } from "@pkka/api";
import {
  consentLabel,
  facultyLabel,
  formatDateTime,
  meetingPreferenceLabel,
  studyTypeLabel,
} from "@pkka/domain";
import {
  Check,
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  type LucideIcon,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Applicant = AdminApplicationResponse["applicant"];

export function applicantDisplayName(applicant: Applicant) {
  return [applicant.firstName, applicant.lastName].filter(Boolean).join(" ");
}

const selectedTile = "border-primary bg-primary/15 text-foreground rounded-md border";

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-foreground/10 bg-card overflow-hidden rounded-lg border">
      <header className="border-foreground/10 bg-muted/40 flex items-center gap-3 border-b px-4 py-3 md:px-5">
        <span className="bg-accent/10 text-accent flex size-8 shrink-0 items-center justify-center rounded-md">
          <Icon className="size-4" />
        </span>
        <h3 className="font-heading text-foreground text-base font-semibold">{title}</h3>
      </header>
      <div className="divide-foreground/10 divide-y px-4 md:px-5">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <dl className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="text-muted-foreground shrink-0 text-sm font-medium">{label}</dt>
      <dd className="text-foreground text-sm font-semibold [overflow-wrap:anywhere] sm:max-w-[65%] sm:text-right">
        {value}
      </dd>
    </dl>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <dl className="space-y-2.5 py-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd>{children}</dd>
    </dl>
  );
}

function Empty() {
  return <span className="text-muted-foreground text-sm">Nie wybrano</span>;
}

function Choice({
  checked,
  title,
  description,
}: {
  checked: boolean;
  title: string;
  description: string;
}) {
  const tone = checked ? "text-foreground" : "text-muted-foreground";
  return (
    <div
      className={cn(
        "flex gap-3 px-3 py-2.5",
        checked ? selectedTile : "border-foreground/10 rounded-md border border-dashed",
      )}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className={cn("text-sm font-semibold", tone)}>{title}</p>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>
      <span className={cn("shrink-0 text-xs font-bold tracking-widest uppercase", tone)}>
        {checked ? "Tak" : "Nie"}
      </span>
    </div>
  );
}

export function ApplicationSummary({
  application,
  applicant,
  hideRejectionReason = false,
}: {
  application: ApplicationResponse;
  applicant?: Applicant;
  hideRejectionReason?: boolean;
}) {
  const interests = application.interests ?? [];
  const meetingPreferences = application.meetingPreferences ?? [];
  const consents = application.consents ?? [];

  return (
    <div className="space-y-4">
      <Section icon={UserRound} title={applicant ? "Wnioskodawca" : "Dane kontaktowe"}>
        {applicant ? (
          <>
            <Row label="Imię i nazwisko" value={applicantDisplayName(applicant) || "—"} />
            <Row
              label="E-mail"
              value={
                applicant.email ? (
                  <a
                    href={`mailto:${applicant.email}`}
                    className="text-accent underline-offset-4 hover:underline"
                  >
                    {applicant.email}
                  </a>
                ) : (
                  "—"
                )
              }
            />
          </>
        ) : null}
        <Row label="Telefon" value={application.phoneNumber} />
      </Section>

      <Section icon={GraduationCap} title="Studia">
        <Row label="Wydział" value={facultyLabel(application.faculty)} />
        <Row label="Kierunek" value={application.fieldOfStudy} />
        <Row label="Rodzaj studiów" value={studyTypeLabel(application.studyType)} />
        <Row label="Rok ukończenia" value={application.graduationYear} />
      </Section>

      <Section icon={HeartHandshake} title="Oczekiwania i zaangażowanie">
        <Block label="Obszary zainteresowań">
          {interests.length > 0 ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {interests.map((interest) => (
                <li
                  key={interest}
                  className={cn(
                    selectedTile,
                    "flex items-center px-3 py-2.5 text-sm font-semibold [overflow-wrap:anywhere]",
                  )}
                >
                  {interest}
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )}
        </Block>
        <Block label="Preferowana forma spotkań">
          {meetingPreferences.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {meetingPreferences.map((preference) => (
                <li
                  key={preference}
                  className={cn(selectedTile, "px-3 py-1.5 text-sm font-semibold")}
                >
                  {meetingPreferenceLabel(preference)}
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )}
        </Block>
        <div className="grid gap-2 py-4 sm:grid-cols-2">
          <Choice
            checked={application.coCreationInterest}
            title="Chcę aktywnie współtworzyć klub"
            description="Prelegent, mentor lub organizator wydarzeń."
          />
          <Choice
            checked={application.newsletterSubscription}
            title="Subskrypcja newslettera"
            description="Informacje o wydarzeniach i aktualnościach."
          />
        </div>
      </Section>

      <Section icon={ClipboardCheck} title="Zgody i daty">
        <Block label="Zgody">
          {consents.length > 0 ? (
            <ul className="space-y-1.5">
              {consents.map((consent) => (
                <li
                  key={consent}
                  className="text-foreground flex items-start gap-2.5 text-sm font-semibold"
                >
                  <span className="bg-primary text-primary-foreground mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px]">
                    <Check className="size-3.5" />
                  </span>
                  {consentLabel(consent)}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground text-sm">—</span>
          )}
        </Block>
        <Row label="Data złożenia" value={formatDateTime(application.createdAt)} />
        {application.reviewedAt ? (
          <Row label="Data rozpatrzenia" value={formatDateTime(application.reviewedAt)} />
        ) : null}
        {!hideRejectionReason && application.rejectionReason ? (
          <Row label="Powód odrzucenia" value={application.rejectionReason} />
        ) : null}
      </Section>
    </div>
  );
}
