# pkka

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

### 1. Run the backend first

IntelliJ is recommended for development

It must be reachable so the frontend can read its OpenAPI spec at `http://localhost:8080/v3/api-docs`.

### 2. Configure the frontend env

```bash
cd frontend
cp .env.example .env
```

Set `OPENAPI_INPUT` in `.env` to the spec URL:

```env
OPENAPI_INPUT=http://localhost:8080/v3/api-docs
```

### 3. Install and generate the API client

```bash
pnpm install
pnpm --filter @pkka/api generate
```

The generated files are not committed — rerun `generate` whenever the backend's API changes.

### 4. Run an app

```bash
pnpm --filter web dev       # http://localhost:3000
pnpm --filter mobile dev    # press `a` for Android, `i` for iOS
```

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

### Seed data gets old

The `R__` seeds in `backend/src/main/resources/db/dev` compute dates from `now()` only when the rows are first
inserted. A few weeks later all seeded events are in the archive. To start over, create a fresh database in the
local Postgres and point the backend at it:

```bash
docker exec pkka-postgres psql -U pkka -d pkka -c "create database pkka_fresh"
```

Then start the backend with `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5433/pkka_fresh`. Flyway creates the
schema and inserts the seeds with current dates.
