import { expect, request } from "@playwright/test";
import { ACCOUNTS, type Account } from "../../env.ts";
import { Api } from "../../fixtures/api.ts";
import { signInLinkForMobile } from "../../fixtures/api-sign-in.ts";
import {
  answerSurvey,
  becomeAlumn,
  closeSurvey,
  createEvent,
  createMaterial,
  createPost,
  createSurvey,
  createTopicGroup,
  eventInput,
  pastTimes,
  submitApplication,
  uniqueId,
  updateEvent,
  yesNoQuestion,
} from "../../fixtures/data.ts";
import { createAccount } from "../../fixtures/keycloak.ts";

declare global {
  /** What the script hands to the later steps of the test, which read it as {{output:name}}. */
  var output: Record<string, unknown>;
}

async function signIn(account: Account) {
  const link = await signInLinkForMobile(await request.newContext(), account);
  const token = new URLSearchParams(new URL(link).hash.slice(1)).get("at")!;
  return { link, api: new Api(await request.newContext(), token) };
}

const { api: admin } = await signIn(ACCOUNTS.admin);

async function newUser(name?: { firstName: string; lastName: string }) {
  const account = await createAccount(name);
  return { account, ...(await signIn(account)) };
}

async function newAlumn(name?: { firstName: string; lastName: string }) {
  const user = await newUser(name);
  await becomeAlumn(user.api, admin);
  return user;
}

/** The feedback survey of an event `participant` signed up for, which has ended since. */
async function openFeedbackSurvey(participant: Api) {
  const input = eventInput({ feedbackSurvey: { questions: [yesNoQuestion] } });
  const event = await createEvent(admin, input);
  await participant.post(`/api/events/${event.id}/registration`);
  await updateEvent(admin, event.id, { ...input, ...pastTimes() });
  const { feedbackSurvey } = await admin.get<{ feedbackSurvey: { id: string } }>(
    `/api/admin/events/by-slug/${event.slug}`,
  );
  // The backend opens it on its next survey round, every five seconds in this stack.
  await expect(() => participant.get(`/api/surveys/${feedbackSurvey.id}`)).toPass({
    timeout: 20_000,
  });
  return feedbackSurvey;
}

// The app lists surveys by deadline, so a close one keeps a new survey near the top of a list that
// grows with every run.
const soon = () => new Date(Date.now() + 5 * 60_000).toISOString();

/** What a test needs besides the person it is signed in as, whose API each function gets. */
const seeds = {
  publicEvent: async () => ({ event: await createEvent(admin) }),
  alumniEvent: async () => ({ event: await createEvent(admin, { audience: "ALL_ALUMNI" }) }),
  endedEvent: async () => ({ event: await createEvent(admin, pastTimes()) }),
  fullEvent: async () => ({ event: await createEvent(admin, { seatLimit: 0 }) }),
  joinedEvent: async (user: Api) => {
    const event = await createEvent(admin);
    await user.post(`/api/events/${event.id}/registration`);
    return { event };
  },

  publicPost: async () => ({ post: await createPost(admin) }),
  alumniPost: async () => ({ post: await createPost(admin, { audience: "ALUMNI" }) }),

  application: async (user: Api) => ({ application: await submitApplication(user) }),
  rejectedApplication: async (user: Api) => {
    const { id } = await submitApplication(user);
    await admin.post(`/api/admin/applications/${id}/reject`, {
      reason: "Brak potwierdzenia ukończenia studiów",
    });
  },
  approval: async () => {
    await admin.post(`/api/admin/applications/${process.env.APPLICATION_ID}/approve`);
  },

  alumni: async () => {
    const id = uniqueId();
    const [mentor, , hidden] = await Promise.all([
      newAlumn({ firstName: "Mentor", lastName: `Osoba ${id}` }),
      newAlumn({ firstName: "Bezmentora", lastName: `Osoba ${id}` }),
      newAlumn({ firstName: "Ukryta", lastName: `Osoba ${id}` }),
    ]);
    await mentor.api.patch("/api/profiles/me", {
      willingToMentor: true,
      currentPosition: "Backend Developer",
      company: "Firma E2E",
    });
    await hidden.api.patch("/api/profiles/me", { visibility: { name: false } });
    return { id };
  },

  contact: async (user: Api) => {
    const id = uniqueId();
    const [contact] = await Promise.all([
      newAlumn({ firstName: "Kontakt", lastName: `Osoba ${id}` }),
      // Not a contact. The directory sorts by last name, so this one heads the unfiltered results.
      newAlumn({ firstName: "Obcy", lastName: `Nieznany ${id}` }),
    ]);
    const profile = await contact.api.get<{ id: string }>("/api/profiles/me");
    await user.put(`/api/alumni/me/contacts/${profile.id}`);
    return { id };
  },

  materials: async () => {
    const id = uniqueId();
    await createMaterial(admin, { title: `E2E slajdy ${id}`, type: "PRESENTATION" });
    await createMaterial(admin, { title: `E2E nagranie ${id}`, type: "RECORDING" });
    return { id };
  },
  publicAndAlumniMaterial: async () => {
    const id = uniqueId();
    await createMaterial(admin, { title: `E2E publiczny ${id}` });
    await createMaterial(admin, { title: `E2E alumnów ${id}`, audience: "ALL_ALUMNI" });
    return { id };
  },

  topicGroup: async () => ({ group: await createTopicGroup((await newAlumn()).api, admin) }),
  joinedTopicGroup: async (user: Api) => {
    const group = await createTopicGroup((await newAlumn()).api, admin);
    await user.put(`/api/alumni/topic-groups/${group.id}/members/me`);
    return { group };
  },

  survey: async () => ({ survey: await createSurvey(admin, { endsAt: soon() }) }),
  surveyForEveryone: async () => ({
    survey: await createSurvey(admin, { audience: "ALL_USERS", endsAt: soon() }),
  }),
  answeredSurvey: async (user: Api) => {
    const survey = await createSurvey(admin, { endsAt: soon() });
    await answerSurvey(user, survey);
    return { survey, unanswered: await createSurvey(admin, { endsAt: soon() }) };
  },
  closedSurvey: async () => {
    const survey = await createSurvey(admin);
    await closeSurvey(admin, survey.id);
    return { survey };
  },
  feedbackSurvey: async (user: Api) => ({ survey: await openFeedbackSurvey(user) }),
  feedbackSurveyOfOthers: async () => ({
    survey: await openFeedbackSurvey((await newAlumn()).api),
  }),
};

// AS: "user" or "alumn", a new account for the test to sign in to. SEED: a key of `seeds`.
const { AS, SEED } = process.env;
const person = AS ? await (AS === "alumn" ? newAlumn() : newUser()) : undefined;
if (person) output.user = { ...person.account, link: person.link };
if (SEED) Object.assign(output, await seeds[SEED as keyof typeof seeds](person?.api as Api));
