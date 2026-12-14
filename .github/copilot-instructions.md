# Repository instructions for Copilot

Demo equity-research app: **fictional companies and synthetic data only**. Nothing here is real
financial data and there are no production systems, credentials or customer data. Never try to reach
external databases or services.

## Layout

* `api/openapi.yaml` – the normative API contract (OpenAPI 3.1). Read its `info.description` for the
  decimal, filtering, sorting and error rules.
* `backend/` – Java 21, Spring Boot, Maven wrapper, Flyway, JDBC (`JdbcClient`). Profiles: `local`
  (H2 in-memory), `dev` and `test` (PostgreSQL), and `verify-h2` (tests only).
* `frontend/` – React, TypeScript and Vite. `src/api/schema.d.ts` is generated from the contract.

## Workflow (contract first)

1. Change `api/openapi.yaml` first, with examples for new fields and error cases. Then run
   `cd frontend && npm run contract:lint && npm run contract:types`.
2. Implement the backend and the frontend against the contract. Keep sorting and decimal logic in Java
   with `BigDecimal`, so H2 and PostgreSQL behave identically. Money and percentages are strings with
   exactly 2 decimals.
3. Add tests for every acceptance criterion:
   * Backend API scenarios go in `backend/src/test/java/com/example/equity/ApiScenarios.java`. They
     run on both H2 and PostgreSQL, and every response is validated against the contract.
   * If you add entries to `GOLDEN_REQUESTS`, regenerate the golden file with
     `./mvnw -B verify -Derd.golden.update=true` and check the diff. Both engines must match it.
   * Frontend tests live next to the components (Vitest and Testing Library).

## Commands

* Backend on H2: `cd backend && ./mvnw -B verify`
* Backend on PostgreSQL: `cd backend && ./mvnw -B verify -Ppostgres`
  * In Copilot cloud agent sessions on GitHub Actions, `ERD_TEST_DB_URL`, `ERD_TEST_DB_USER` and
    `ERD_TEST_DB_PASSWORD` are already set by `copilot-setup-steps.yml`. They point at a disposable
    PostgreSQL container on `localhost:5432/equity_test` with a random per-session password.
  * If they are missing (for example in a Cloud sandbox session), or the database is unreachable, the
    build **fails by design**. Do not work around it. Say in the pull request that PostgreSQL was not
    verified in the session; CI verifies it.
* Frontend: `cd frontend && npm ci && npm run verify` (contract check, typecheck, tests, build).
* Full gate (what CI and the gh-aw `validate` job run): `scripts/validate.sh`.

## Protected files (do not modify)

CI rejects agent pull requests that touch any of these:

* `.github/**`, `scripts/**`, `docker-compose.yml`, `.gitattributes` and `api/redocly.yaml`
* `backend/pom.xml`, `backend/mvnw*`, `backend/.mvn/**` and `backend/Dockerfile`
* `frontend/package.json`, `frontend/package-lock.json` and `frontend/scripts/**`
* `backend/src/main/resources/application*.yml` and `backend/src/main/resources/db/fixtures/**`, `backend/src/main/resources/META-INF/**`
* Existing Flyway migrations (add a new `V<n>__*.sql` instead)
* The database guard: `backend/src/main/java/com/example/equity/db/**` and
  `backend/src/main/java/com/example/equity/config/StartupPreflight.java`
* The test harness classes `ApiOnH2IT`, `ApiOnPostgresIT`, `ContractValidatorSanityTest` and
  `backend/src/test/java/com/example/equity/db/**`

If a story seems to need one of these changed, stop and explain why in the pull request description
instead of changing it. Do not add dependencies.

## Pull requests

Reference the issue (`Closes #N`). List each acceptance criterion and the test that covers it. State
which checks you ran (H2, PostgreSQL, frontend) and which you could not run.
