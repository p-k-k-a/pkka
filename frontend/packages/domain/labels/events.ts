import { Audience, EventRegistrationStatus, EventType, RegistrationSource } from "@pkka/api";
import { formatRegistrationClosedDate, formatRegistrationDeadline } from "../format/datetime";
import { VISIBLE_TO_EVERYONE, VISIBLE_TO_VERIFIED_ALUMNI } from "./common";

const EVENT_TYPE_LABELS: Record<EventType, string> = {
  ONLINE: "Online",
  IN_PERSON: "Stacjonarnie",
  HYBRID: "Hybrydowo",
};

const REGISTRATION_STATUS_LABELS: Record<EventRegistrationStatus, string> = {
  REGISTERED: "Zapisano",
  WAITLISTED: "Lista rezerwowa",
};

const AUDIENCE_LABELS: Record<Audience, string> = {
  PUBLIC: "Publiczne",
  ALL_ALUMNI: "Alumni",
  SPECIFIC_GROUP: "Wybrana grupa",
};

const SIGN_UP_SOURCE_LABELS: Record<RegistrationSource, string> = {
  DISCORD: "Discord",
  EMAIL: "E-mail",
  WEB: "Strona WWW",
  MOBILE: "Aplikacja mobilna",
};

const AUDIENCE_OPTION_LABELS: Record<Audience, string> = {
  PUBLIC: VISIBLE_TO_EVERYONE,
  ALL_ALUMNI: VISIBLE_TO_VERIFIED_ALUMNI,
  SPECIFIC_GROUP: "Wybrana grupa",
};

export const EVENT_ACTION_LABELS = {
  signUp: "Zapisz się",
  signUpToWaitlist: "Zapisz się na listę rezerwową",
  signingUp: "Zapisywanie…",
  leave: "Wypisz się",
  leaveWaitlist: "Opuść listę rezerwową",
  leaving: "Wypisywanie…",
  leavingWaitlist: "Opuszczanie…",
  joinMeeting: "Dołącz do spotkania",
  addToCalendar: "Dodaj do kalendarza",
  logInToSignUp: "Zaloguj się, aby się zapisać",
  registrationClosed: "Zapisy zamknięte",
} as const;

export function eventLeaveConfirm(waitlisted: boolean) {
  return waitlisted
    ? {
        title: "Opuścić listę rezerwową?",
        description: "Stracisz pozycję na liście rezerwowej.",
      }
    : {
        title: "Wypisać się z wydarzenia?",
        description: "Twoje miejsce zostanie zwolnione i może je zająć ktoś z listy rezerwowej.",
      };
}

export function registrationDeadlineLabel(closesAt: string, closed: boolean) {
  return closed
    ? `Zapisy zamknięto ${formatRegistrationClosedDate(closesAt)}`
    : `Zapisy do: ${formatRegistrationDeadline(closesAt)}`;
}

export function eventTypeLabel(type: EventType) {
  return EVENT_TYPE_LABELS[type];
}

export function registrationStatusLabel(status: EventRegistrationStatus) {
  return REGISTRATION_STATUS_LABELS[status];
}

export function audienceLabel(audience: Audience) {
  return AUDIENCE_LABELS[audience];
}

export const EVENT_TYPE_OPTIONS = Object.values(EventType).map((value) => ({
  value,
  label: EVENT_TYPE_LABELS[value],
}));

export const AUDIENCE_OPTIONS = Object.values(Audience)
  .filter((value) => value !== Audience.SPECIFIC_GROUP)
  .map((value) => ({
    value,
    label: AUDIENCE_OPTION_LABELS[value],
  }));

export function audienceOptionLabel(audience: Audience) {
  return AUDIENCE_OPTION_LABELS[audience];
}

export function eventLocationLabel(type: EventType, location?: string) {
  if (location?.trim()) return location;
  if (type === EventType.ONLINE) return "Online";
  return "Miejsce do ustalenia";
}

export function formatSeatsCompact(seatLimit?: number, seatsTaken?: number) {
  if (seatLimit == null) return null;
  return `${seatsTaken ?? 0}/${seatLimit} miejsc`;
}

export function formatSeatsRemaining(seatLimit?: number, seatsTaken?: number) {
  if (seatLimit == null) return null;
  return {
    remaining: seatLimit - (seatsTaken ?? 0),
    limit: seatLimit,
  };
}

export function seatsLeftLabel(remaining: number) {
  return remaining > 0 ? `Wolne miejsca: ${remaining}` : "Brak wolnych miejsc";
}

export function seatLimitLabel(limit: number, waitlistOpen = false) {
  return `Limit miejsc: ${limit}${waitlistOpen ? ", działa lista rezerwowa" : ""}`;
}

export function signUpSourceLabel(source: RegistrationSource) {
  return SIGN_UP_SOURCE_LABELS[source];
}
