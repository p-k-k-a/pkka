# pkka

[![Backend quality gate](https://sonarcloud.io/api/project_badges/measure?project=p-k-k-a_pkka-backend&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=p-k-k-a_pkka-backend)
[![Backend coverage](https://sonarcloud.io/api/project_badges/measure?project=p-k-k-a_pkka-backend&metric=coverage)](https://sonarcloud.io/component_measures?id=p-k-k-a_pkka-backend&metric=coverage)
[![Frontend quality gate](https://sonarcloud.io/api/project_badges/measure?project=p-k-k-a_pkka-frontend&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=p-k-k-a_pkka-frontend)

Spring Boot backend + TypeScript frontend (Next.js web, Expo mobile) sharing a typed API client generated from the backend's OpenAPI spec.

## Approximate layout

```
pkka/
├── backend/                Spring Boot service
└── frontend/               pnpm + Turborepo workspace
    ├── apps/
    │   ├── web/            Next.js
    │   └── mobile/         Expo
    └── packages/
        └── api/            Generated API client (web + mobile)
```

## Setup

### Requirements

- Java 25 (the Gradle toolchain asks for it)
- Node 22 and pnpm 10.33 (`packageManager` in `frontend/package.json`)
- Docker, for the databases, Keycloak and Mailpit
- [pre-commit](https://pre-commit.com), for the git hooks

Install the hooks once after cloning. They format and lint staged files, look for secrets and check the commit
message format, so most CI failures show up before you push:

```bash
pre-commit install --hook-type pre-commit --hook-type commit-msg
```

### 1. Start the services the backend needs

```bash
cd backend
docker compose up -d
```

| Service | Address |
| --- | --- |
| Postgres (application) | `localhost:5433`, database, user and password `pkka` |
| Keycloak | http://localhost:8081 |
| Mailpit (mails sent locally) | http://localhost:8025 |

Keycloak starts with an empty database. The `pkka` realm is not in this repository: ask the team for the
development realm export and import it in the admin console (Create realm → Browse).

### 2. Run the backend

Run it from the IDE (IntelliJ recommended). It uses the `dev` profile by default, listens on
`http://localhost:8080` and loads the sample data from `db/dev` on startup. It also rewrites `backend/openapi.json`
(relative to its working directory, so run it from `backend/`); commit that file together with any API change.

### 3. Generate the API client

```bash
cd frontend
cp .env.example .env
```

Set `OPENAPI_INPUT` in `.env`. The spec committed in the repository works without a running backend:

```env
OPENAPI_INPUT=../../../backend/openapi.json
```

(The path is relative to `frontend/packages/api`.) To use a running backend instead, set
`OPENAPI_INPUT=http://localhost:8080/v3/api-docs`.

```bash
pnpm install
pnpm --filter @pkka/api generate
```

The generated files are not committed. Rerun `generate` whenever the backend's API changes; it empties
`packages/api/src/generated` first, so files of removed schemas do not stay behind.

### 4. Run an app

The mobile app has its own env file:

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

```bash
pnpm --filter web dev       # http://localhost:3000
pnpm --filter mobile dev    # press `a` for Android, `i` for iOS
```

## More docs

- [RELEASING.md](RELEASING.md): versions, releases and deploys
- [docs/discord-lokalnie.md](docs/discord-lokalnie.md): the Discord bot and `/setup` on a local machine

## Local testing notes

### Android emulator

`localhost` inside the emulator is the emulator itself, not your computer. The app needs the backend (8080) and
Keycloak (8081), so before starting it run:

```bash
adb reverse tcp:8080 tcp:8080
adb reverse tcp:8081 tcp:8081
```

Run it again after every emulator restart. Setting `EXPO_PUBLIC_API_URL=http://10.0.2.2:8080` reaches the API too,
but login still redirects to Keycloak at `localhost:8081`, so `adb reverse` is the simpler option.

### Test accounts

The seeded alumni (`seed-alumn-N`) exist only in the database: they have no Keycloak accounts and you cannot log in
as them. Create test accounts yourself (sign up through the app, or add users in the Keycloak admin console at
http://localhost:8081). For testing roles, three are enough:

- an admin (in the Keycloak console, give the user the admin role: Role mapping, or the `/administrators` group if
  your local realm has it),
- a verified alumnus (application approved),
- an account without an application.

### Fresh sample data

The `R__` seeds in `backend/src/main/resources/db/dev` compute dates from `now()` only when the rows are first
inserted. Upcoming sample events start about a year after that, so they stay upcoming for months. A database
seeded before that change, or one you have filled with test data, can be replaced by a fresh one:

```bash
docker exec pkka-postgres psql -U pkka -d pkka -c "create database pkka_fresh"
```

Then start the backend with `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5433/pkka_fresh`. Flyway creates the
schema and inserts the seeds with current dates.
