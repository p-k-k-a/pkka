import { ApiError } from "@pkka/api";

export type ScreenStateKind = "not-found" | "no-access" | "error";

export type ScreenStateEntity =
  | "event"
  | "post"
  | "group"
  | "alumn"
  | "application"
  | "material"
  | "survey"
  | "page";

export function screenStateFrom(error: unknown): ScreenStateKind {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 404) return "not-found";
  if (status === 401 || status === 403) return "no-access";
  return "error";
}

const NOT_FOUND_TITLES: Record<ScreenStateEntity, string> = {
  event: "Nie znaleziono wydarzenia",
  post: "Nie znaleziono wpisu",
  group: "Nie znaleziono grupy",
  alumn: "Nie znaleziono profilu",
  application: "Nie znaleziono wniosku",
  material: "Nie znaleziono materiału",
  survey: "Nie znaleziono ankiety",
  page: "Nie znaleziono strony",
};

export const SCREEN_STATE_COPY = {
  notFoundTitle: (entity: ScreenStateEntity) => NOT_FOUND_TITLES[entity],
  notFoundDescription: "Ten adres nie istnieje albo nie jest już dostępny.",
  errorTitle: "Nie udało się załadować",
  errorDescription: "Sprawdź połączenie i spróbuj ponownie.",
  noAccessTitle: "Brak dostępu",
  noAccessDescription: "Nie masz uprawnień do tej strony.",
  crashTitle: "Coś poszło nie tak",
  crashDescription: "Spróbuj ponownie albo wróć na stronę główną.",
  retry: "Spróbuj ponownie",
  backToList: "Wróć do listy",
  backToNews: "Wróć do aktualności",
  clearFilters: "Wyczyść filtry",
  loginRequired: "Zaloguj się, aby zobaczyć tę stronę.",
} as const;

export const TOAST_COPY = {
  joinedGroup: "Dołączono do grupy.",
  leftGroup: "Opuszczono grupę.",
  profileSaved: "Zapisano profil.",
  registered: "Zapisano Cię na wydarzenie.",
  waitlisted: "Jesteś na liście rezerwowej. Dostaniesz miejsce, gdy ktoś zrezygnuje.",
  unregistered: "Wypisano Cię z wydarzenia.",
  leftWaitlist: "Opuszczono listę rezerwową.",
} as const;

export const SAVE_FAILED = "Nie udało się zapisać. Spróbuj ponownie.";
export const DECISION_ALREADY_MADE = "Ten wniosek został już rozpatrzony.";

const FIELD_ERROR_FALLBACK = "Nieprawidłowa wartość.";

function polishFieldError(message: string): string {
  const size = /size must be between (\d+) and (\d+)/i.exec(message);
  if (size) return `Od ${size[1]} do ${size[2]} znaków.`;
  if (/must not be (blank|empty|null)/i.test(message)) return "To pole jest wymagane.";
  if (/https/i.test(message)) return "Podaj link zaczynający się od https://.";
  if (/must be after/i.test(message)) return "Koniec musi być po początku.";
  if (/phone/i.test(message)) return "Podaj poprawny numer telefonu.";
  return FIELD_ERROR_FALLBACK;
}

export function fieldErrorsFrom(
  error: unknown,
  labels: Record<string, string> = {},
): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 400) return {};
  const errors = (error.body as { errors?: unknown } | null)?.errors;
  if (!errors || typeof errors !== "object") return {};
  const result: Record<string, string> = {};
  for (const [field, message] of Object.entries(errors)) {
    result[field] = labels[field] ?? polishFieldError(String(message));
  }
  return result;
}
