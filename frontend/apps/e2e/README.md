# e2e

End-to-end tests of the web app in [Playwright](https://playwright.dev): a real Chromium against the
whole system — Next.js, the backend, Postgres and Keycloak.

## Running

Docker must be running, and Gradle needs Java 25 (the backend's toolchain): with a newer default
JDK, point `JAVA_HOME` at a 25 before `pnpm test`. Everything listens on ports in the 1xxxx range,
so the usual dev setup can keep running beside it.

```bash
cd frontend/apps/e2e
pnpm exec playwright install chromium   # once
pnpm env:up                             # Keycloak :18081, Postgres :15433, Mailpit :18025
pnpm test                               # starts the backend (:18080) and the web app (:13000)
pnpm env:down                           # drops the database and the realm
```

`pnpm test:ui` opens the UI mode, the easiest way to write and debug a test. `pnpm report` opens
the last HTML report with a trace of every failed test.

Playwright starts the backend with `./gradlew bootRun` and the web app with `next build && next
start`. When either already runs on its e2e port, it is reused, which saves the build while
writing tests:

```bash
pnpm --filter web exec next dev --port 13000   # with NEXT_PUBLIC_API_URL=http://localhost:18080
```

## How the tests are built

- **One test, one feature.** A test checks a single thing a person does: sign up for an event,
  reject an application. Long journeys across features belong to no single test.
- **The scene through the API, the feature through the UI.** What a test needs beforehand (an
  event, a submitted application) is created with `fixtures/data.ts` against the API; only the
  feature under test is clicked through.
- **Accounts.** `keycloak/realm-e2e.json` holds three fixed accounts — `e2e-admin`, `e2e-alumn`,
  `e2e-user` — signed in once by `tests/auth.setup.ts`; a test picks one with
  `test.use({ storageState: storageStatePath("alumn") })`. A test that changes an account for good
  (an application, a deleted account) asks for the `freshAccount` fixture, a new Keycloak account
  signed in on `page`.
- **No cleanup.** Tests run in parallel on one database and leave their data behind, so every name
  carries a random id (`uniqueId()`) and no test assumes a list is short or empty.
- **Locators by role and label** (`getByRole`, `getByLabel`), never by CSS classes. The Keycloak
  form is the exception: its field ids (`#username`, `#password`) outlive a change of login theme.

## Layout

```
env.ts                  ports, test accounts
playwright.config.ts    projects (setup → chromium) and the backend and web servers
docker-compose.yml      Keycloak, Postgres, Mailpit
keycloak/realm-e2e.json the test realm: roles, groups, the pkka-web client, accounts
fixtures/               sign-in, API client with CSRF, Keycloak accounts, test data
tests/                  one folder per area, one spec file per feature group
```
