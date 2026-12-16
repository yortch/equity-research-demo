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
