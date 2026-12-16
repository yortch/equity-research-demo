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

## Implementing a story

Story rules live in one file: **`.github/shared/story-rules.md`** (contract first, scope and protected
files, a test for every acceptance criterion, golden results, E2E selectors, pull request content).
Read and follow it before you change code.

* **Copilot cloud agent:** assign the issue with the custom agent **`implement-story`**
  (`.github/agents/implement-story.agent.md`). It carries the same rules plus the cloud agent validation,
  browser screenshot and pull request requirements. Without it, follow the shared rules and that
  agent's *Cloud agent specifics* section.
* **gh-aw:** the *Implement story* workflow includes the shared rules in its prompt.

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
  * `capture(page, testInfo, '<kebab-name>')` writes `frontend/e2e-artifacts/screenshots/<name>.png`,
    which CI uploads as the `e2e-screenshots` artifact. Spec and selector rules are in the shared story rules.
* Full gate (what CI and the gh-aw `validate` job run): `scripts/validate.sh`.

## Protected files and pull requests

The protected-file list and the pull request content rules are in `.github/shared/story-rules.md`.
CI rejects agent pull requests that touch a protected file (`scripts/check-protected-paths.sh`). Don't
change protected files; if a story seems to need one changed, say so in the pull request description
for the reviewer.

Reviewers should open the CI `e2e-screenshots` artifact for the current PR head and check that it
contains the named new states before approval. Agent browser screenshots do not replace that check.
