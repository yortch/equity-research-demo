# Equity Research Demo

A deliberately small, **API-first** demo app used to show the full lifecycle of a story:

* the story is written as a GitHub issue;
* an AI agent implements it;
* deterministic validation runs on H2 **and real PostgreSQL**;
* a human reviews, approves and merges.

There are two agent paths:

* **A: GitHub Agentic Workflows (gh-aw).** See [docs/gh-aw-demo.md](docs/gh-aw-demo.md).
* **B: GitHub Copilot cloud agent.** See [docs/copilot-cloud-agent-demo.md](docs/copilot-cloud-agent-demo.md).

All companies, tickers and numbers are **fictional synthetic data**. There are no production systems
and no authentication.

The app shows a coverage table with sector and rating filters and sorting, a company detail view, an
environment and dataset badge, a health check, and loading, error and empty states.

| Part | Stack |
|---|---|
| Contract | `api/openapi.yaml`: OpenAPI 3.1, linted with Redocly, with examples and problem+json errors |
| Backend | Java 21, Spring Boot 4, Maven wrapper, Flyway, JDBC. H2 for `local`; PostgreSQL 17 for `dev` and `test` |
| Frontend | React 19, TypeScript, Vite. Types are generated from the contract; Vitest and Testing Library |

## Quick start (local: H2, no infrastructure)

Requires JDK 21+ and Node 20+ (CI uses 24).

```bash
cd backend && ./mvnw spring-boot:run           # profile "local" (default), dataset synthetic-local-v1, http://localhost:8080
cd frontend && npm ci && npm run dev           # http://localhost:5173 (proxies /api to :8080)
```

To point the UI at another backend, start it with `VITE_API_PROXY_TARGET=http://localhost:18080 npm run dev`.

`frontend/.npmrc` pins `https://registry.npmjs.org/`, and CI fails if the lockfile resolves from anywhere
else (the gh-aw agent sandbox can only reach the public registry). Behind a private mirror, override it
for your own installs without changing the files: `npm_config_registry=https://<mirror>/ npm ci`. npm's
default `replace-registry-host=npmjs` fetches the same tarballs from the mirror and verifies their integrity.
Don't commit lockfile changes made with a mirror configured; CI rejects mirror URLs.

## Dev environment (PostgreSQL, dataset synthetic-dev-v1)

No database passwords are stored in this repository. Generate local ones once, into the git-ignored
`.env` file that Docker Compose reads:

```bash
printf 'ERD_DEV_DB_PASSWORD=%s\nERD_TEST_DB_PASSWORD=%s\n' "$(openssl rand -hex 16)" "$(openssl rand -hex 16)" > .env
set -a; . ./.env; set +a                           # load them into your shell too
```

```bash
docker compose up -d postgres-dev                  # 127.0.0.1:5433, database equity_dev
cd backend
SPRING_PROFILES_ACTIVE=dev ERD_DB_URL=jdbc:postgresql://localhost:5433/equity_dev \
  ERD_DB_USER=erd_dev ERD_DB_PASSWORD="$ERD_DEV_DB_PASSWORD" ./mvnw spring-boot:run
# or run everything in containers:  docker compose up --build backend   (backend on 127.0.0.1:8080)
```

## Tests

```bash
cd frontend && npm ci && npm run contract:lint && npm run verify   # contract check, typecheck, tests, build
cd backend && ./mvnw verify                                        # unit tests + API scenarios on H2

docker compose up -d postgres-test                                 # disposable: tmpfs, 127.0.0.1:5434
cd backend && ERD_TEST_DB_URL=jdbc:postgresql://localhost:5434/equity_test \
  ERD_TEST_DB_USER=erd_test ./mvnw verify -Ppostgres               # ERD_TEST_DB_PASSWORD comes from .env

# or, without Compose: a throwaway container with a random password, as CI uses
eval "$(scripts/start-test-postgres.sh)" && (cd backend && ./mvnw verify -Ppostgres)

# end-to-end (Playwright): real backend jar on PostgreSQL + production frontend build, in Chromium
(cd frontend && npx playwright install chromium)                   # once
(cd backend && ./mvnw -B package -DskipTests) && (cd frontend && npm run e2e)   # needs ERD_TEST_DB_*
# screenshots: frontend/e2e-artifacts/screenshots/; HTML report: frontend/e2e-artifacts/report/

ERD_TEST_DB_URL=... ERD_TEST_DB_USER=... ERD_TEST_DB_PASSWORD=... scripts/validate.sh   # the full gate used by CI and gh-aw
```

`-Ppostgres` **refuses to run**, and never skips, unless `ERD_TEST_DB_URL` points at an approved
disposable host and the `equity_test` database. Both engines must produce the same contract-valid
responses and match one shared golden file. See [docs/databases.md](docs/databases.md) for why H2
passing is not enough, and the H2/PostgreSQL differences.

## Safety

* The environment profile must be exactly one of `local`, `dev` or `test`.
* `dev` and `test` require explicit `ERD_DB_*` settings. There is no default and **no silent fallback
  to H2**.
* A target guard refuses databases that:
  * are not allowlisted;
  * have the wrong name;
  * hold a foreign dataset;
  * are non-empty and unmanaged.
* Flyway clean is disabled, and nothing is dropped or truncated.

See [docs/architecture.md](docs/architecture.md).

## Docs

* [docs/architecture.md](docs/architecture.md): contract-first design, semantics, environments, guards
* [docs/databases.md](docs/databases.md): H2 versus PostgreSQL and the equivalence testing
* [docs/repository-setup.md](docs/repository-setup.md): **ruleset, permissions and labels.** The
  human merge gate is a GitHub setting; repository files alone cannot enforce it.
* [docs/gh-aw-demo.md](docs/gh-aw-demo.md): path A
* [docs/copilot-cloud-agent-demo.md](docs/copilot-cloud-agent-demo.md): path B
* [docs/slides.md](docs/slides.md): interactive HTML slide deck (`slides/index.html`) on the agentic
  development model, and how to publish it with GitHub Pages
* [docs/demo-issues/minimum-upside-filter.md](docs/demo-issues/minimum-upside-filter.md): the example
  story, intentionally **not implemented**
