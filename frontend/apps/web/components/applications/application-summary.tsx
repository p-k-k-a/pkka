import type { AdminApplicationResponse, ApplicationResponse } from "@pkka/api";
import {
  consentLabel,
  facultyLabel,
  formatDateTime,
  meetingPreferenceLabel,
  studyTypeLabel,
} from "@pkka/domain";
import {
  CircleCheck,
  ClipboardCheck,
  GraduationCap,
  type LucideIcon,
  HeartHandshake,
  UserRound,
} from "lucide-react";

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
      <dl className="divide-foreground/10 divide-y px-4 md:px-5">{children}</dl>
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="text-muted-foreground shrink-0 text-sm font-medium">{label}</dt>
      <dd className="text-foreground text-sm font-semibold [overflow-wrap:anywhere] sm:max-w-[65%] sm:text-right">
        {value}
      </dd>
    </div>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5 py-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground text-sm">{children}</span>;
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
  return (
    <div
      className={
        checked
          ? "border-accent/30 bg-accent/5 flex gap-3 rounded-md border px-3 py-2.5"
          : "border-foreground/10 flex gap-3 rounded-md border border-dashed px-3 py-2.5"
      }
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <p
          className={
            checked
              ? "text-foreground text-sm font-semibold"
              : "text-muted-foreground text-sm font-semibold"
          }
        >
          {title}
        </p>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>
      <span
        className={
          checked
            ? "text-accent shrink-0 text-xs font-bold tracking-widest uppercase"
            : "text-muted-foreground shrink-0 text-xs font-bold tracking-widest uppercase"
        }
      >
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
  applicant?: AdminApplicationResponse["applicant"];
  hideRejectionReason?: boolean;
}) {
  const interests = application.interests ?? [];
  const meetingPreferences = application.meetingPreferences ?? [];
  const consents = application.consents ?? [];
  const applicantName = applicant
    ? [applicant.firstName, applicant.lastName].filter(Boolean).join(" ")
    : "";

  return (
    <div className="space-y-4">
      <Section icon={UserRound} title={applicant ? "Wnioskodawca" : "Dane kontaktowe"}>
        {applicant ? (
          <>
            <Row label="Imię i nazwisko" value={applicantName || "—"} />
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
              {[...interests].map((interest) => (
                <li
                  key={interest}
                  className="border-accent/30 bg-accent/5 text-foreground flex items-center rounded-md border px-3 py-2.5 text-sm font-semibold"
                >
                  {interest}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nie wybrano</Empty>
          )}
        </Block>
        <Block label="Preferowana forma spotkań">
          {meetingPreferences.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {[...meetingPreferences].map((preference) => (
                <li
                  key={preference}
                  className="bg-accent/10 text-accent rounded-md px-3 py-1.5 text-sm font-semibold"
                >
                  {meetingPreferenceLabel(preference)}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nie wybrano</Empty>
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
        <div className="space-y-2 py-3">
          <dt className="text-muted-foreground text-sm font-medium">Zgody</dt>
          <dd>
            {consents.length > 0 ? (
              <ul className="space-y-1.5">
                {consents.map((consent) => (
                  <li
                    key={consent}
                    className="text-foreground flex items-start gap-2 text-sm font-semibold"
                  >
                    <CircleCheck className="text-accent mt-0.5 size-4 shrink-0" />
                    {consentLabel(consent)}
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-foreground text-sm font-semibold">—</span>
            )}
          </dd>
        </div>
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
