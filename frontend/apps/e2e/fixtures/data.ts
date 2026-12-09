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
