import { endSessions } from "../../fixtures/keycloak.ts";

await endSessions(process.env.USER_ID!);
