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
* End-to-end (Playwright, Chromium) against the real backend on PostgreSQL and the production frontend
  build: `cd backend && ./mvnw -B package -DskipTests && cd ../frontend && npm run e2e`.
  * Needs `ERD_TEST_DB_*` (as for the PostgreSQL build) and Chromium. Setup steps install Chromium; locally,
    run `npx playwright install chromium` once. Without them the run **fails by design**.
  * Rebuild the jar after backend changes; E2E uses `backend/target/*.jar`.
  * Add specs as `frontend/e2e/<feature>.spec.ts`. At each key new state, call
    `capture(page, testInfo, '<kebab-name>')` from `./support/evidence`. It writes
    `frontend/e2e-artifacts/screenshots/<name>.png`, which CI uploads as the `e2e-screenshots` artifact.
  * Assertions use dataset synthetic-test-v1 (14 companies). Read the fixture, don't guess values.
  * Selectors must match the real element. Prefer `getByLabel('<label text>')`; with `getByRole`, use the
    element's actual ARIA role. Check the component markup first: `<input type="search">` is role
    `searchbox`, not `textbox`; `<select>` is `combobox`; `<input type="checkbox">` is `checkbox`.
* Full gate (what CI and the gh-aw `validate` job run): `scripts/validate.sh`.

## Protected files (do not modify)

CI rejects agent pull requests that touch any of these:

* `.github/**`, `scripts/**`, `docker-compose.yml`, `.gitattributes` and `api/redocly.yaml`
* `backend/pom.xml`, `backend/mvnw*`, `backend/.mvn/**` and `backend/Dockerfile`
* `frontend/package.json`, `frontend/package-lock.json` and `frontend/scripts/**`
* The E2E harness and build config: `frontend/playwright.config.ts`, `frontend/tsconfig.json`,
  `frontend/vite.config.ts` and `frontend/e2e/support/**` (specs in `frontend/e2e/` are editable).
  Never commit generated files under `frontend/e2e-artifacts/`.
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
which checks you ran (H2, PostgreSQL, frontend, E2E) and which you could not run.

For user-visible changes, use the evidence flow for your agent:

* **Copilot cloud agent:** After `npm run e2e` passes on your changed code, start the app on localhost
  with synthetic data. Use your built-in browser to reproduce the new behaviour, capture screenshots,
  and **embed the images in the PR description** under **Agent browser screenshots**. Add a **Test
  results** section with the command, tested commit, pass/fail/skip counts, and named `capture(...)`
  states. Do not count the setup smoke run as testing your changes. The embedded images are separate
  browser captures, not the Playwright E2E artifact. If E2E, the browser, or embedding is unavailable,
  label the missing evidence and explain why; don't claim it passed or was embedded.
  Use the exact heading `### Agent browser screenshots` and one standalone Markdown image per line
  (`![State](https://github.com/user-attachments/assets/<uuid>)`). Include these before requesting
  review. The issue publisher checks this section after approved CI passes; it never copies other text.
* **gh-aw:** Describe the specs and `capture(...)` states; do not claim to have run E2E. The workflow
  links the deterministic validation artifact to the matching draft PR.

Reviewers should open the CI `e2e-screenshots` artifact for the current PR head and check that it
contains the named new states before approval. Embedded browser images do not replace that check.
