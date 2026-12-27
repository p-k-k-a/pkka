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

| Command                          | What it does                                                 |
| -------------------------------- | ------------------------------------------------------------ |
| `pnpm test tests/events`         | one folder, or one file                                      |
| `pnpm test -g "zapisuje się"`    | tests whose title matches                                    |
| `pnpm test:smoke`                | the `@smoke` tests: quick, and they create no data           |
| `pnpm test:ui`                   | UI mode: run tests one by one and step through what each did |
| `pnpm test --headed --workers=1` | a visible browser, one test after another                    |
| `pnpm test --debug`              | pauses before every step                                     |
| `pnpm report`                    | the last HTML report, with a trace of every failed test      |
| `pnpm lint`                      | ESLint with `eslint-plugin-playwright`                       |

Playwright starts the backend with `./gradlew bootRun` and the web app with `next build && next
start`. When either already runs on its e2e port, it is reused, which saves the build while writing
tests. UI mode stops the servers it started when it is reloaded: close it and run it again instead.

## Layout

```
playwright.config.ts    projects (setup → chromium) and the backend and web servers
env.ts                  ports, the fixed accounts, where their sessions are kept
docker-compose.yml      Keycloak, Postgres, Mailpit
keycloak/realm-e2e.json the test realm: roles, groups, the web and mobile clients, accounts
start-backend.ts        the backend against this stack, for both the web and the mobile tests
fixtures/
  test.ts               the `test` every spec imports, with this package's fixtures
  data.ts               creates what a test needs through the API: events, posts, surveys…
  api.ts                API client sharing a browser's session, with the CSRF header
  api-sign-in.ts        signs a new account in with HTTP requests, without a browser
  keycloak.ts           new Keycloak accounts, through the pkka-web service account
pages/                  page objects for the screens several tests go through
tests/
  auth.setup.ts         signs the fixed accounts in once (the setup project)
  <area>/<subject>-<activity>.spec.ts
mobile/                 the mobile app's tests, see "Mobile app"
```

## Conventions

**Folders follow the app.** One folder per area of the app, named like its menu: `events`,
`materials`, `surveys`, `topic-groups`. A feature belongs to its area whoever uses it, so the admin's
side of events is in `events/`, not in an `admin/` folder.

**File names say what is tested**, in kebab-case: `<subject>-<activity>.spec.ts`, such as
`event-registration.spec.ts` or `survey-management.spec.ts`. `-management` is the admin's side of
a subject, `-reading`, `-filling` and the like are the users'. No generic names (`content`,
`misc`, `admin`).

**One `test.describe` per file**, named after the feature in Polish ("Zapisy na wydarzenia").
Nested `describe` blocks group tests by role and carry that role's `storageState`.

**Test titles are sentences**: who does what, or what happens, in Polish and in the present tense:
"alumn wypisuje się z wydarzenia", "wniosek bez zgód nie zostaje wysłany". Inside a role's
`describe`, the role is left out: "alumn › wyszukuje materiał po tytule".

**One test, one behaviour.** A test checks one thing a person does. What it needs beforehand (an
event, a submitted application) is made through the API with `fixtures/data.ts`; only the behaviour
under test goes through the UI. A test is laid out as arrange, act, assert, with blank lines
between.

**Assert what a person sees**: a message, a changed button, a heading. Check through the API only
what the UI does not show, with `expect.poll`.

**Locators.**

- By role, label or text (`getByRole`, `getByLabel`, `getByText`), as a person or a screen reader
  finds things. Lint rejects CSS and XPath in `tests/`.
- Narrow down with `filter({ has })` and chained locators instead of `first()` or `nth()`.
- The few raw selectors live in `pages/`, each with the reason: the Keycloak form's ids, which a
  translated theme keeps, and the shadcn card's `data-slot`, as cards have no role.

**Waiting.** Web-first assertions (`await expect(locator).toBeVisible()`) wait on their own;
`waitForTimeout` is rejected by lint. Searches that wait before they run (debounce) are waited for
in their page object, until the query is in the address.

**Accounts.**

- The fixed `e2e-admin`, `e2e-alumn` and `e2e-user` (`keycloak/realm-e2e.json`) are signed in once
  by the setup project, through the real login form; a test picks one with
  `test.use({ storageState: storageStatePath("alumn") })`. Tests without one run as a guest.
- A test that changes an account for good (an application, a profile, a deletion) asks for a new
  one: `freshAccount`, or `freshAlumn` for a verified alumn, signed in on `page`.
- `newPerson()` makes another person with a session of their own, without a browser: the alumn the
  directory should find, the participant of an event.
- New accounts sign in through the API (`fixtures/api-sign-in.ts`): the same OAuth round trip,
  without rendering the pages. Signing in through the UI is tested once, in `tests/auth/`.
- The test realm hashes passwords once (`passwordPolicy: hashIterations(1)`) instead of Keycloak's
  slow default, which every sign-in and new account would pay for while many tests run at once.

**No cleanup.** Tests run in parallel on one database and leave their data behind. Every name
carries a random id (`uniqueId()`), and no test assumes a list is short. Lists that come in pages
are a trap: a test looks for its item where it is sure to be, by searching for its id or by making
it come first.

**Tags.** `@smoke` marks the tests that create nothing and check that the system is up: the pages,
sign-in, sign-out, access by role. They could later run against a deployed environment.

**Page objects** (`pages/`) are for screens several tests go through, and they are handed to tests
as fixtures (`alumniDirectory`, `materialsLibrary`, `loginPage`). A screen one test uses stays in
that test.

## Writing a test

1. Find the area folder and the file whose subject and activity fit, or start one, with its
   `test.describe`.
2. Import `test` and `expect` from `fixtures/test`, not from `@playwright/test`.
3. Pick the account: a role's `storageState`, `freshAccount` / `freshAlumn`, or none for a guest.
4. Make the data through `fixtures/data.ts`, with a `uniqueId()` in every name.
5. Find the locators in UI mode (`pnpm test:ui`, "Pick locator") or with `pnpm exec playwright
codegen localhost:13000`, and turn them into role-based ones.
6. Run it several times in parallel before pushing:
   `pnpm test tests/<area>/<file> --repeat-each=5 --workers=6`.

## Mobile app

`mobile/` tests the Android app with [Argent](https://argent.swmansion.com): YAML steps that run on
an emulator against the same Keycloak, Postgres and backend. CI runs them in the `E2E (Android)` job
after a merge to `main`, or by hand on any branch with `gh workflow run ci.yml --ref <branch>`.

```bash
npm i -g @swmansion/argent     # once
pnpm mobile:build              # a release APK for this stack
adb install -r ../mobile/android/app/build/outputs/apk/release/app-release.apk
pnpm mobile:device             # forwards the backend and Keycloak ports to the emulator

pnpm env:up
pnpm backend                   # keep it running
argent e2e run ./mobile -r --platform android
```

The build needs JDK 17 and the Android SDK, the backend JDK 25. With more than one device attached,
set `ANDROID_SERIAL` for `adb` and pass `--device` to Argent. The emulator has to be set to English,
as Keycloak's own messages follow its language. The build replaces the installed app and every test
clears its data.

- **One file, one test**: `mobile/<area>/<subject>-<activity>.yaml`, with the title in the first
  `echo`. The conventions above hold for the areas, names and titles.
- **Data** comes from `mobile/scripts/seed.ts`, which reuses `fixtures/`. `AS` makes the account the
  test signs in to (`user` or `alumn`), `SEED` names what else it needs. Later steps read the result
  as `{{output:event.slug}}`.
- **Signing in**: `mobile/.fragments/sign-in.yaml` signs in over HTTP and hands the app the link that
  ends a sign-in, while its login page is open. Only the tests in `mobile/auth` and
  `mobile/account` type a password. A test that signs in that way ends the Keycloak session in
  `shutdown`, or the browser would sign the next test in as the same person.
- **Typing** right after a new emulator starts can lose characters: the first one in an empty field
  makes Android restart the input. `account-deletion-confirmation.yaml` shows how to wait for it.
- **Absence** (`hidden`) is checked after an `await` for something on the loaded screen.
- **Notifications** (`mobile/notifications`) go through Expo and Firebase for real. They need
  `EXPO_PUSH_ACCESS_TOKEN` in the environment of `pnpm backend` and an emulator with Google Play.
