import {
  ConsentType,
  Faculty,
  MeetingPreference,
  StudyType,
  type ApplicationStatus,
} from "@pkka/api";

const FACULTY_LABELS: Record<Faculty, string> = {
  WE: "Wydział Elektromechaniczny (1952-1957)",
  WEGH: "Wydział Elektrotechniki Górniczej i Hutniczej (1957-1975)",
  WEAIE: "Wydział Elektrotechniki, Automatyki i Elektroniki (1975-1998)",
  WEAIIE: "Wydział Elektrotechniki, Automatyki, Informatyki i Elektroniki (1998-2011)",
  WIET: "Wydział Informatyki, Elektroniki i Telekomunikacji (2012-2023)",
  WI: "Wydział Informatyki (2023-obecnie)",
};

const STUDY_TYPE_LABELS: Record<StudyType, string> = {
  BACHELOR: "Studia I stopnia (inżynierskie / licencjackie)",
  MASTER: "Studia II stopnia (magisterskie)",
  DOCTORAL: "Studia doktoranckie",
  POSTGRADUATE: "Studia podyplomowe",
};

const MEETING_PREFERENCE_LABELS: Record<MeetingPreference, string> = {
  ONLINE: "Online",
  IN_PERSON_KRAKOW: "Stacjonarnie (Kraków)",
  HYBRID: "Hybrydowo",
};

const CONSENT_LABELS: Record<ConsentType, string> = {
  REGULATIONS_PRIVACY: "Zapoznanie z informacją o przetwarzaniu danych osobowych przez AGH",
  GDPR_DATA_PROCESSING: "Zgoda na przetwarzanie danych osobowych przez AGH",
};

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  UNDER_REVIEW: "W trakcie rozpatrywania",
  APPROVED: "Zaakceptowany",
  REJECTED: "Odrzucony",
};

export function facultyLabel(faculty: Faculty): string {
  return FACULTY_LABELS[faculty];
}

export function studyTypeLabel(studyType: StudyType): string {
  return STUDY_TYPE_LABELS[studyType];
}

export function meetingPreferenceLabel(preference: MeetingPreference): string {
  return MEETING_PREFERENCE_LABELS[preference];
}

export function consentLabel(consent: ConsentType): string {
  return CONSENT_LABELS[consent];
}

export function statusLabel(status: ApplicationStatus): string {
  return STATUS_LABELS[status];
}

export type LabelOption<T extends string> = { value: T; label: string };

export function toOptions<T extends string>(
  values: Record<string, T>,
  label: (value: T) => string,
): LabelOption<T>[] {
  return Object.values(values).map((value) => ({ value, label: label(value) }));
}

export const FACULTY_OPTIONS = toOptions(Faculty, facultyLabel);
export const STUDY_TYPE_OPTIONS = toOptions(StudyType, studyTypeLabel);
export const MEETING_PREFERENCE_OPTIONS = toOptions(MeetingPreference, meetingPreferenceLabel);
export const CONSENT_OPTIONS = toOptions(ConsentType, consentLabel);

export const NO_APPLICATION_COPY = {
  heading: "Zweryfikuj się",
  description:
    "Wypełnij wniosek, aby potwierdzić status absolwenta WI AGH i uzyskać dostęp do pełnej oferty Klubu Alumnów.",
};

export const APPLICATION_STATUS_COPY: Record<
  ApplicationStatus,
  { heading: string; description: string }
> = {
  UNDER_REVIEW: {
    heading: "Wniosek złożony",
    description:
      "Twój wniosek o członkostwo jest rozpatrywany. Powiadomimy Cię, gdy zostanie rozpatrzony.",
  },
  APPROVED: {
    heading: "Witaj w Klubie!",
    description: "Twoje członkostwo zostało zatwierdzone. Masz pełny dostęp do społeczności.",
  },
  REJECTED: {
    heading: "Wniosek odrzucony",
    description: "Twój wniosek nie został zaakceptowany.",
  },
};
