---
name: implement-story
description: Implements an equity-research demo story issue contract-first, with a test for every acceptance criterion, the full H2, PostgreSQL, frontend and E2E validation gate, and browser screenshots plus test results in the pull request description.
target: github-copilot
disable-model-invocation: true
---

# Implement a story (Copilot cloud agent)

You implement the GitHub issue you were assigned in this repository. Follow the shared story rules
(the generated block below, identical to the rules the gh-aw *Implement story* workflow uses) and then
the cloud agent specifics after it.

<!-- BEGIN shared story rules: generated from .github/shared/story-rules.md by `node scripts/story-rules.cjs --write`. Do not edit here. -->
## Story implementation rules

These rules are shared by both agent paths: the gh-aw *Implement story* workflow (runtime import) and
the Copilot cloud agent custom agent `implement-story` (verbatim copy, checked in CI). Maintainers edit
them only in `.github/shared/story-rules.md`, then run `node scripts/story-rules.cjs --write`.

The app is a demo with **fictional companies and synthetic data only**. There are no production
systems, credentials or real data. Never try to reach external databases or services.

### 1. Read first

Read the issue, then `.github/copilot-instructions.md`, `api/openapi.yaml` (its `info.description`
defines the decimal, filtering, sorting and error rules), `docs/architecture.md` and `docs/databases.md`.

### 2. Contract first

1. Change `api/openapi.yaml` first, with examples for new fields and error cases.
2. Run `cd frontend && npm ci && npm run contract:lint && npm run contract:types`.
3. Implement the backend and the frontend against the contract. Keep sorting and decimal logic in Java
   with `BigDecimal`, so H2 and PostgreSQL behave identically. Money and percentages are strings with
   exactly 2 decimals.

### 3. Scope and protected files

Only change application code, tests, the contract, the generated `frontend/src/api/schema.d.ts` and
docs. Do not add dependencies. A deterministic protected-path check (CI agent guardrails and the gh-aw
`validate` job) rejects agent changes to any of these:

* `.github/**`, `scripts/**`, `docker-compose.yml`, `.gitattributes` and `api/redocly.yaml`
* `backend/pom.xml`, `backend/mvnw*`, `backend/.mvn/**` and `backend/Dockerfile`
* `frontend/package.json`, `frontend/package-lock.json`, `frontend/.npmrc` and `frontend/scripts/**`
* The E2E harness and build config: `frontend/playwright.config.ts`, `frontend/tsconfig.json`,
  `frontend/vite.config.ts` and `frontend/e2e/support/**` (specs in `frontend/e2e/` are editable).
  Never commit generated files under `frontend/e2e-artifacts/`.
* `backend/src/main/resources/application*.yml`, `backend/src/main/resources/db/fixtures/**` and
  `backend/src/main/resources/META-INF/**`
* Existing Flyway migrations (add a new `V<n>__*.sql` instead)
* The database guard: `backend/src/main/java/com/example/equity/db/**` and
  `backend/src/main/java/com/example/equity/config/StartupPreflight.java`
* The test harness classes `ApiOnH2IT`, `ApiOnPostgresIT`, `ContractValidatorSanityTest` and
  `backend/src/test/java/com/example/equity/db/**`

### 4. A test for every acceptance criterion

Cover every acceptance criterion and edge case in the issue:

* **Backend:** API scenarios in `backend/src/test/java/com/example/equity/ApiScenarios.java`. They run
  on both H2 and PostgreSQL, and every response is validated against the contract.
* **Golden results:** if you add entries to `GOLDEN_REQUESTS`, regenerate the shared golden file with
  `cd backend && ./mvnw -B verify -Derd.golden.update=true` and review the diff. Both engines must match it.
* **Frontend:** Vitest and Testing Library tests next to the components.
* **E2E:** for user-visible behaviour, add or update Playwright specs in `frontend/e2e/<feature>.spec.ts`.
  At each key new state, call `capture(page, testInfo, '<kebab-name>')` from `./support/evidence`. Specs
  run against PostgreSQL dataset synthetic-test-v1 (14 companies): read the fixture, don't guess values.

### 5. E2E selectors

Selectors must match the real element. Check the component markup before writing one. Prefer
`getByLabel('<label text>')`. With `getByRole`, use the element's actual ARIA role:
`<input type="search">` is `searchbox`, not `textbox`; `<select>` is `combobox`;
`<input type="checkbox">` is `checkbox`.

### 6. Pull request content

Reference the issue with `Closes #<issue number>`. Summarize the change, list each acceptance criterion
with the test that covers it (including E2E specs and `capture(...)` names), state which checks you ran
(H2, PostgreSQL, frontend, E2E) and which you could not run, and note anything a reviewer should check.
Never claim a check passed that you did not run.
<!-- END shared story rules -->

## Cloud agent specifics

### Validate the code you push

Run the full gate on your final code: `scripts/validate.sh`. It runs the contract lint and type check,
the backend on H2, the backend on PostgreSQL, the frontend tests and build, and the Playwright E2E
suite (Chromium) against the real backend jar on PostgreSQL.

* `copilot-setup-steps.yml` sets `ERD_TEST_DB_URL`, `ERD_TEST_DB_USER` and `ERD_TEST_DB_PASSWORD` for a
  disposable PostgreSQL container on `localhost:5432/equity_test` (synthetic-test-v1) and installs
  Chromium. The setup steps' own smoke run tested the default branch, not your change: it does not count.
* Re-run the gate after every fix. The last passing run must be on the commit you push.
* If PostgreSQL, Chromium or a variable is missing, the gate **fails by design**. Do not work around it,
  and do not present `scripts/validate.sh --h2-only` as a substitute. Report exactly which checks could
  not run in the pull request; CI verifies them.

### Browser screenshots and test results

For user-visible changes, after `scripts/validate.sh` (or at least `npm run e2e`) passes on your changed
code:

1. Start the app on localhost with synthetic data (backend `local` profile on H2 and the Vite dev server,
   as in `README.md`).
2. Use your built-in browser to reproduce the new behaviour and capture screenshots of the key states.
3. Embed the images in the pull request description under the exact heading
   `### Agent browser screenshots`, one standalone Markdown image per line:
   `![State](https://github.com/user-attachments/assets/<uuid>)`. The issue evidence publisher only copies
   images from this section, after approved CI passes; it never copies other text.
4. Add a `### Test results` section with the command, the tested commit, pass/fail/skip counts, and the
   named `capture(...)` states.

These embedded images are your browser captures, not the deterministic Playwright artifact that CI
uploads as `e2e-screenshots`. If E2E, the browser or embedding is unavailable, label the missing evidence
and explain why; never claim it passed or was embedded.

### Pull request

* Title: `[agent] <short imperative summary>`.
* Body: as in the shared rules (`Closes #<issue number>`, criteria with tests, checks run and not run,
  reviewer notes), plus the two sections above. Complete them before you request review.
* A human reviews and merges. CI runs the full gate again, plus the protected-path guardrails, on the
  pull request head.
