import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import type { Api } from "./api.ts";

// Every name carries a short random id: tests run in parallel against one database and never
// clean up, so no test may rely on a name being unique or on a list being short.
export const uniqueId = () => randomUUID().slice(0, 8);

const inDays = (days: number, hour: number) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
};

export type EventInput = {
  title: string;
  fullDescription?: string;
  type: "ONLINE" | "IN_PERSON" | "HYBRID";
  audience: "PUBLIC" | "ALL_ALUMNI" | "SPECIFIC_GROUP";
  startsAt: string;
  endsAt: string;
  location?: string;
  transmissionUrl?: string;
  seatLimit?: number;
  registrationClosesAt?: string;
  tags?: string[];
  feedbackSurvey?: { questions: SurveyQuestionInput[] };
};

export type CreatedEvent = { id: string; slug: string; title: string };

export function eventInput(overrides: Partial<EventInput> = {}): EventInput {
  return {
    title: `E2E wydarzenie ${uniqueId()}`,
    fullDescription: "Wydarzenie utworzone przez test end-to-end.",
    type: "ONLINE",
    audience: "PUBLIC",
    startsAt: inDays(5, 16),
    endsAt: inDays(5, 18),
    transmissionUrl: "https://meet.google.com/e2e-test-room",
    ...overrides,
  };
}

/** A future event, public and without a seat limit unless the overrides say otherwise. Admin API. */
export function createEvent(
  admin: Api,
  overrides: Partial<EventInput> = {},
): Promise<CreatedEvent> {
  return admin.post<CreatedEvent>("/api/admin/events", eventInput(overrides));
}

/** Replaces an event with `input`, which has to be whole: a field left out is cleared. Admin API. */
export function updateEvent(admin: Api, id: string, input: EventInput): Promise<CreatedEvent> {
  return admin.put<CreatedEvent>(`/api/admin/events/${id}`, input);
}

/** Two hours that ended an hour ago, for moving an event into the past. */
export function pastTimes(): Pick<EventInput, "startsAt" | "endsAt"> {
  const hour = 60 * 60 * 1000;
  return {
    startsAt: new Date(Date.now() - 3 * hour).toISOString(),
    endsAt: new Date(Date.now() - hour).toISOString(),
  };
}

export type CreatedApplication = { id: string; status: string };

/** An application's status as the admin sees it. */
export async function applicationStatus(admin: Api, id: string): Promise<string> {
  const detail = await admin.get<{ application: CreatedApplication }>(
    `/api/admin/applications/${id}`,
  );
  return detail.application.status;
}

/** Submits an alumnus application as the account behind the given API. */
export function submitApplication(applicant: Api): Promise<CreatedApplication> {
  return applicant.post<CreatedApplication>("/api/applications", {
    faculty: "WI",
    fieldOfStudy: "Informatyka",
    studyType: "MASTER",
    graduationYear: 2020,
    phoneNumber: "+48 600 700 800",
    // Plain booleans in the backend's record: leaving them out fails the request.
    coCreationInterest: false,
    newsletterSubscription: false,
    consents: ["REGULATIONS_PRIVACY", "GDPR_DATA_PROCESSING"],
  });
}

/** Makes the account behind `applicant` a verified alumn: an application the admin approves. */
export async function becomeAlumn(applicant: Api, admin: Api): Promise<void> {
  const application = await submitApplication(applicant);
  await admin.post(`/api/admin/applications/${application.id}/approve`);
}

export type CreatedPost = { id: string; slug: string; title: string };

/** A published post, public unless the audience says otherwise. Admin API. */
export function createPost(
  admin: Api,
  overrides: { title?: string; content?: string; audience?: "PUBLIC" | "ALUMNI" } = {},
): Promise<CreatedPost> {
  return admin.post<CreatedPost>("/api/admin/posts", {
    title: `E2E ogłoszenie ${uniqueId()}`,
    content: "Ogłoszenie utworzone przez test end-to-end.",
    audience: "PUBLIC",
    ...overrides,
  });
}

export type CreatedMaterial = { id: string; title: string };

/** A link material not tied to an event. Admin API. */
export function createMaterial(
  admin: Api,
  overrides: {
    title?: string;
    type?: "RECORDING" | "PRESENTATION" | "OTHER";
    audience?: "PUBLIC" | "ALL_ALUMNI";
  } = {},
): Promise<CreatedMaterial> {
  return admin.post<CreatedMaterial>("/api/admin/materials", {
    title: `E2E materiał ${uniqueId()}`,
    description: "Materiał utworzony przez test end-to-end.",
    type: "RECORDING",
    url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
    audience: "PUBLIC",
    ...overrides,
  });
}

export type TopicGroupRequest = {
  id: string;
  name: string;
  status: string;
  createdGroup?: { id: string; slug: string };
};

/** Asks for a new topic group as the alumn behind `requester`. */
export function requestTopicGroup(requester: Api, name = `E2E grupa ${uniqueId()}`) {
  return requester.post<TopicGroupRequest>("/api/alumni/me/topic-group-requests", {
    name,
    description: "Grupa utworzona przez test end-to-end.",
  });
}

/** A working topic group: requested by `requester`, approved by the admin. */
export async function createTopicGroup(
  requester: Api,
  admin: Api,
): Promise<{ id: string; slug: string; name: string }> {
  const request = await requestTopicGroup(requester);
  const approved = await admin.post<TopicGroupRequest>(
    `/api/admin/topic-group-requests/${request.id}/approve`,
  );
  return { ...approved.createdGroup!, name: request.name };
}

export type SurveyQuestionInput = {
  content: string;
  type: "SINGLE_CHOICE" | "MULTI_CHOICE" | "TEXT" | "GRID";
  required?: boolean;
  options?: { label: string }[];
  rows?: { label: string }[];
};

/** One required single-choice question, the question the survey tests answer. */
export const yesNoQuestion: SurveyQuestionInput = {
  content: "Czy wydarzenie spełniło Twoje oczekiwania?",
  type: "SINGLE_CHOICE",
  required: true,
  options: [{ label: "Tak" }, { label: "Nie" }],
};

export type CreatedSurvey = {
  id: string;
  title: string;
  status: string;
  questions: { id: string; options?: { id: string; label: string }[] }[];
};

/**
 * An open survey with the yes-or-no question and an optional text one, ending in three days unless
 * `endsAt` says otherwise. Admin API. Publishing tells every recipient by e-mail, which Mailpit
 * takes in.
 */
export function createSurvey(
  admin: Api,
  overrides: { audience?: "ALL_USERS" | "VERIFIED_ALUMNI"; endsAt?: string } = {},
): Promise<CreatedSurvey> {
  return admin.post<CreatedSurvey>("/api/admin/surveys", {
    title: `E2E ankieta ${uniqueId()}`,
    description: "Ankieta utworzona przez test end-to-end.",
    endsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    audience: "VERIFIED_ALUMNI",
    questions: [yesNoQuestion, { content: "Co możemy poprawić?", type: "TEXT", required: false }],
    ...overrides,
  });
}

/**
 * A deadline an hour away. The survey list shows the nearest deadlines first, 20 to a page, and
 * every test adds surveys ending in three days, so a survey a test looks for in the list ends
 * sooner than those.
 */
export const inAnHour = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

type SurveyListPage = { content: { id: string; event?: { id: string } }[] };

/**
 * Waits until the feedback survey of `eventId` is open to `participant` and returns its id. The
 * backend opens it on its next survey round once the event has ended.
 */
export async function openedFeedbackSurvey(participant: Api, eventId: string): Promise<string> {
  let surveyId: string | undefined;
  await expect
    .poll(
      async () => {
        const surveys = await participant.get<SurveyListPage>("/api/surveys?size=100");
        surveyId = surveys.content.find((survey) => survey.event?.id === eventId)?.id;
        return surveyId;
      },
      { message: "the feedback survey to open", timeout: 30_000 },
    )
    .toBeDefined();
  return surveyId!;
}

/** Answers "Tak" to the survey's first question, as the account behind `respondent`. */
export async function answerSurvey(respondent: Api, survey: CreatedSurvey): Promise<void> {
  const [question] = survey.questions;
  const yes = question.options!.find((option) => option.label === "Tak")!;
  await respondent.post(`/api/surveys/${survey.id}/submissions`, {
    answers: [{ questionId: question.id, value: yes.id }],
  });
}

/** Closes a survey now, as the admin's "Zakończ teraz" does. */
export function closeSurvey(admin: Api, id: string): Promise<unknown> {
  return admin.put(`/api/admin/surveys/${id}/availability`, {
    status: "CLOSED",
    endsAt: new Date().toISOString(),
  });
}
