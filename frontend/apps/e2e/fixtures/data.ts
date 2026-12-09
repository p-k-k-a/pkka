import { randomUUID } from "node:crypto";
import type { Api } from "./api";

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
