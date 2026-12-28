import {
  QuestionType,
  SurveyAudience,
  SurveyStatus,
  type QuestionResult,
  type SurveyQuestionRequest,
} from "@pkka/api";
import { pluralPl } from "../format/plural";
import { VISIBLE_TO_SIGNED_IN } from "../labels/common";

// Mirrors the constraints on the backend's survey requests.
export const SURVEY_TITLE_MAX = 300;
export const SURVEY_OPTION_MAX = 500;
// The backend stores a question as unbounded text; this keeps it a question, not an essay.
export const SURVEY_QUESTION_MAX = 500;

// A choice between fewer than two answers is no question. The backend accepts one.
export const SURVEY_MIN_OPTIONS = 2;
// Keeps a survey short enough to finish; the backend sets no limit of its own.
export const SURVEY_MAX_QUESTIONS = 30;
export const SURVEY_MAX_OPTIONS = 15;
// A grid with one row is a single choice; more than this stops fitting on a phone.
export const SURVEY_MIN_ROWS = 2;
export const SURVEY_MAX_ROWS = 15;

// The backend stores a text answer without a limit; this one keeps it readable in the results.
export const SURVEY_TEXT_ANSWER_MAX = 2000;

export const SURVEYS_PAGE_SIZE = 20;

// What a survey after an event starts with; the admin can change it like any question.
export const EVENT_RATING_QUESTION = "Jak oceniasz to wydarzenie?";
export const EVENT_RATING_ROWS = ["Ogólna ocena", "Organizacja", "Wartość merytoryczna"];
export const EVENT_RATING_SCALE = ["1", "2", "3", "4", "5"];
export const EVENT_FEEDBACK_QUESTION = "Co możemy poprawić?";

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Jedna odpowiedź",
  MULTI_CHOICE: "Wiele odpowiedzi",
  TEXT: "Odpowiedź tekstowa",
  GRID: "Siatka",
};

export function questionTypeLabel(type: QuestionType) {
  return QUESTION_TYPE_LABELS[type];
}

export const QUESTION_TYPE_OPTIONS = Object.values(QuestionType).map((value) => ({
  value,
  label: QUESTION_TYPE_LABELS[value],
}));

export function isQuestionType(value: unknown): value is QuestionType {
  return Object.values(QuestionType).includes(value as QuestionType);
}

export function isChoiceQuestion(type: QuestionType) {
  return type !== QuestionType.TEXT;
}

/** What the respondent is told to do with a question of this type. */
export function questionTypeHint(type: QuestionType) {
  if (type === QuestionType.SINGLE_CHOICE) return "Wybierz jedną odpowiedź.";
  if (type === QuestionType.MULTI_CHOICE) return "Możesz zaznaczyć kilka odpowiedzi.";
  if (type === QuestionType.GRID) return "Wybierz jedną odpowiedź w każdym wierszu.";
  return "Odpowiedz własnymi słowami.";
}

const SURVEY_AUDIENCE_LABELS: Record<SurveyAudience, string> = {
  ALL_USERS: VISIBLE_TO_SIGNED_IN,
  VERIFIED_ALUMNI: "Zweryfikowani alumni",
  EVENT_PARTICIPANTS: "Uczestnicy wydarzenia",
};

export function surveyAudienceLabel(audience: SurveyAudience) {
  return SURVEY_AUDIENCE_LABELS[audience];
}

/** Who answers this survey; for one after an event, that event's participants by name. */
export function surveyAudienceDescription(survey: {
  audience: SurveyAudience;
  event?: { title: string };
}) {
  if (survey.audience !== SurveyAudience.EVENT_PARTICIPANTS) {
    return SURVEY_AUDIENCE_LABELS[survey.audience];
  }
  return survey.event
    ? `Uczestnicy wydarzenia „${survey.event.title}”`
    : "Uczestnicy usuniętego wydarzenia";
}

// Event participants are the audience of a survey added from the event form only, so the
// survey editor never offers them.
export const SURVEY_AUDIENCE_OPTIONS = Object.values(SurveyAudience)
  .filter((value) => value !== SurveyAudience.EVENT_PARTICIPANTS)
  .map((value) => ({ value, label: SURVEY_AUDIENCE_LABELS[value] }));

export function isSurveyAudience(value: unknown): value is SurveyAudience {
  return Object.values(SurveyAudience).includes(value as SurveyAudience);
}

// The status alone doesn't say whether people can still answer: an ACTIVE survey past
// its deadline is over, exactly like a CLOSED one. A survey after an event waits as
// SCHEDULED until the event ends.
export type SurveyPhase = "scheduled" | "active" | "ended";

export function surveyPhase(
  survey: { status: SurveyStatus; endsAt: string },
  now = Date.now(),
): SurveyPhase {
  if (Date.parse(survey.endsAt) <= now || survey.status === SurveyStatus.CLOSED) return "ended";
  if (survey.status === SurveyStatus.SCHEDULED) return "scheduled";
  return "active";
}

const SURVEY_PHASE_LABELS: Record<SurveyPhase, string> = {
  scheduled: "Po wydarzeniu",
  active: "Aktywna",
  ended: "Zakończona",
};

export function surveyPhaseLabel(phase: SurveyPhase) {
  return SURVEY_PHASE_LABELS[phase];
}

export function formatSurveyCount(count: number) {
  return `${count} ${pluralPl(count, "ankieta", "ankiety", "ankiet")}`;
}

export function formatQuestionCount(count: number) {
  return `${count} ${pluralPl(count, "pytanie", "pytania", "pytań")}`;
}

/** A submission is one person's filled-in survey, not a single answer. */
export function formatSubmissionCount(count: number) {
  return `${count} ${pluralPl(count, "wypełnienie", "wypełnienia", "wypełnień")}`;
}

export function formatAnswerCount(count: number) {
  return `${count} ${pluralPl(count, "odpowiedź", "odpowiedzi", "odpowiedzi")}`;
}

/** Share of the people who answered a question, as a whole percent. */
export function answerShare(count: number, answerCount: number) {
  return answerCount === 0 ? 0 : Math.round((count / answerCount) * 100);
}

/** `id` is set for what is already saved: sending it back edits it and keeps its answers. */
export type SurveyOptionDraft = { key: string; id?: string; label: string };

export type SurveyQuestionDraft = {
  key: string;
  id?: string;
  content: string;
  type: QuestionType;
  required: boolean;
  /** The answers to choose from; the columns of a grid. */
  options: SurveyOptionDraft[];
  /** Used by a grid only, kept for the other types so switching back restores them. */
  rows: SurveyOptionDraft[];
};

function listIssue(
  items: SurveyOptionDraft[],
  min: number,
  noun: { empty: string; few: string; same: string },
) {
  const labels = items.map((item) => item.label.trim());
  if (labels.some((label) => label === "")) return noun.empty;
  if (labels.length < min) return noun.few;
  const unique = new Set(labels.map((label) => label.toLocaleLowerCase("pl")));
  if (unique.size !== labels.length) return noun.same;
  return null;
}

/** The first thing wrong with a question in the survey builder, or null when it can be saved. */
export function surveyQuestionIssue(question: SurveyQuestionDraft) {
  if (question.content.trim() === "") return "Wpisz treść pytania.";
  if (!isChoiceQuestion(question.type)) return null;

  if (question.type === QuestionType.GRID) {
    return (
      listIssue(question.rows, SURVEY_MIN_ROWS, {
        empty: "Uzupełnij lub usuń puste wiersze.",
        few: `Dodaj co najmniej ${SURVEY_MIN_ROWS} wiersze.`,
        same: "Wiersze nie mogą się powtarzać.",
      }) ??
      listIssue(question.options, SURVEY_MIN_OPTIONS, {
        empty: "Uzupełnij lub usuń puste kolumny.",
        few: `Dodaj co najmniej ${SURVEY_MIN_OPTIONS} kolumny.`,
        same: "Kolumny nie mogą się powtarzać.",
      })
    );
  }
  return listIssue(question.options, SURVEY_MIN_OPTIONS, {
    empty: "Uzupełnij lub usuń puste odpowiedzi.",
    few: `Dodaj co najmniej ${SURVEY_MIN_OPTIONS} odpowiedzi do wyboru.`,
    same: "Odpowiedzi nie mogą się powtarzać.",
  });
}

function toChoiceRequest(choice: SurveyOptionDraft) {
  return { id: choice.id, label: choice.label.trim() };
}

export function toSurveyQuestionRequest(question: SurveyQuestionDraft): SurveyQuestionRequest {
  return {
    id: question.id,
    content: question.content.trim(),
    type: question.type,
    required: question.required,
    // Options typed before switching a question to text stay in the draft, so switching
    // back restores them, but the API refuses a text question that carries any.
    options: isChoiceQuestion(question.type) ? question.options.map(toChoiceRequest) : [],
    rows: question.type === QuestionType.GRID ? question.rows.map(toChoiceRequest) : [],
  };
}

/** Answers a save would delete: those given to a removed question, option, row or column. */
export type LostAnswers = {
  question: string;
  /** What goes, e.g. `odpowiedź „Kotlin”`; null when the whole question loses its answers. */
  part: string | null;
  /** People for a question, an option or a row; ticks for a grid column, where one person can tick it in many rows. */
  count: number;
  unit: "people" | "ticks";
};

function removedChoices(
  saved: { id: string; label: string; count: number }[],
  kept: SurveyOptionDraft[],
) {
  const keptIds = new Set(kept.map((choice) => choice.id));
  return saved.filter((choice) => choice.count > 0 && !keptIds.has(choice.id));
}

/**
 * Compares the questions being edited with the results so far. A question the admin removed or
 * whose type changed loses all of its answers; one that keeps its type loses the answers that
 * chose a removed option, row or column.
 */
export function lostAnswers(questions: SurveyQuestionDraft[], results: QuestionResult[]) {
  const lost: LostAnswers[] = [];
  for (const result of results) {
    if (result.answerCount === 0) continue;
    const draft = questions.find((question) => question.id === result.questionId);
    if (!draft || draft.type !== result.type) {
      lost.push({
        question: result.content,
        part: null,
        count: result.answerCount,
        unit: "people",
      });
      continue;
    }
    if (result.type === QuestionType.GRID) {
      const rows = (result.rowResults ?? []).map((row) => ({
        id: row.rowId,
        label: row.label,
        count: row.optionCounts.reduce((sum, option) => sum + option.count, 0),
      }));
      for (const row of removedChoices(rows, draft.rows)) {
        lost.push({
          question: result.content,
          part: `wiersz „${row.label}”`,
          count: row.count,
          unit: "people",
        });
      }
      const columns = (result.rowResults?.[0]?.optionCounts ?? []).map((option) => ({
        id: option.optionId,
        label: option.label,
        count: (result.rowResults ?? []).reduce(
          (sum, row) =>
            sum + (row.optionCounts.find((o) => o.optionId === option.optionId)?.count ?? 0),
          0,
        ),
      }));
      for (const column of removedChoices(columns, draft.options)) {
        lost.push({
          question: result.content,
          part: `kolumna „${column.label}”`,
          count: column.count,
          unit: "ticks",
        });
      }
    } else if (result.type !== QuestionType.TEXT) {
      const options = (result.optionCounts ?? []).map((option) => ({
        id: option.optionId,
        label: option.label,
        count: option.count,
      }));
      for (const option of removedChoices(options, draft.options)) {
        lost.push({
          question: result.content,
          part: `odpowiedź „${option.label}”`,
          count: option.count,
          unit: "people",
        });
      }
    }
  }
  return lost;
}

export function formatLostAnswers({ count, unit }: LostAnswers) {
  return unit === "ticks"
    ? `${count} ${pluralPl(count, "zaznaczenie", "zaznaczenia", "zaznaczeń")}`
    : `${count} ${pluralPl(count, "osoba", "osoby", "osób")}`;
}

// An answer travels the way the API stores it: the option id for a single choice, option
// ids joined with commas for a multiple choice, `rowId:optionId` pairs joined with commas
// for a grid, the text itself for a text question.
export function selectedOptionIds(value: string) {
  return value === "" ? [] : value.split(",");
}

export function toggleSelectedOption(value: string, optionId: string, selected: boolean) {
  const others = selectedOptionIds(value).filter((id) => id !== optionId);
  return (selected ? [...others, optionId] : others).join(",");
}

export function isSurveyAnswerGiven(value: string | undefined) {
  return value !== undefined && value.trim() !== "";
}

/** The option picked in each row of a grid answer, by row id. */
export function gridChoices(value: string): Record<string, string> {
  const choices: Record<string, string> = {};
  for (const pair of value === "" ? [] : value.split(",")) {
    const [rowId, optionId] = pair.split(":");
    if (rowId && optionId) choices[rowId] = optionId;
  }
  return choices;
}

export function setGridChoice(value: string, rowId: string, optionId: string) {
  const choices = { ...gridChoices(value), [rowId]: optionId };
  return Object.entries(choices)
    .map(([row, option]) => `${row}:${option}`)
    .join(",");
}

/** A grid counts as answered only once every row has an option picked. */
export function isSurveyQuestionAnswered(
  question: { type: QuestionType; rows?: { id: string }[] },
  value: string | undefined,
) {
  if (!isSurveyAnswerGiven(value)) return false;
  if (question.type !== QuestionType.GRID) return true;
  const choices = gridChoices(value ?? "");
  return (question.rows ?? []).every((row) => choices[row.id] !== undefined);
}

/** How long a survey stays open, e.g. "3 dni"; null once the deadline has passed. */
export function surveyTimeLeft(endsAt: string, now = Date.now()) {
  const left = Date.parse(endsAt) - now;
  if (Number.isNaN(left) || left <= 0) return null;
  const hours = Math.floor(left / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days >= 1) return `${days} ${pluralPl(days, "dzień", "dni", "dni")}`;
  if (hours >= 1) return `${hours} ${pluralPl(hours, "godzina", "godziny", "godzin")}`;
  return "mniej niż godzina";
}

export type SurveyProblem = "submitted" | "ended" | "missing" | "session" | "invalid" | "unknown";

/**
 * Why a survey could not be loaded or sent. Reads `status` and `body.reason` structurally,
 * the way `ApiError` carries them, since this package must not import the client's mutator.
 */
export function surveyProblem(error: unknown): SurveyProblem {
  const { status, body } = (error ?? {}) as { status?: unknown; body?: unknown };
  const reason = (body as { reason?: unknown } | null | undefined)?.reason;

  if (status === 401) return "session";
  if (reason === "ALREADY_SUBMITTED") return "submitted";
  if (reason === "NOT_ACTIVE") return "ended";
  if (status === 404) return "missing";
  // The answers no longer match the questions: the survey was edited after it was opened.
  if (status === 400) return "invalid";
  return "unknown";
}
