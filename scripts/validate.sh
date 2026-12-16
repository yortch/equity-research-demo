#!/usr/bin/env bash
# Deterministic validation gate. Used by CI, by the gh-aw `validate` job and locally.
#
#   scripts/validate.sh            # full gate: contract + backend on H2 AND PostgreSQL + frontend + E2E
#   scripts/validate.sh --h2-only  # local convenience ONLY; prints a warning and is never used by CI
#
# PostgreSQL verification needs ERD_TEST_DB_URL / ERD_TEST_DB_USER / ERD_TEST_DB_PASSWORD pointing at a
# disposable equity_test database on an approved host (enforced by backend/pom.xml). Missing variables
# make the gate FAIL; it never silently skips PostgreSQL.
set -euo pipefail
cd "$(dirname "$0")/.."

H2_ONLY=false
[[ "${1:-}" == "--h2-only" ]] && H2_ONLY=true

step() { printf '\n==> %s\n' "$*"; }

step "npm lockfiles resolve only from registry.npmjs.org"
node scripts/check-npm-registry.cjs

step "Frontend dependencies (npm ci)"
(cd frontend && npm ci --no-audit --no-fund)

step "Contract lint (Redocly) and generated TypeScript types in sync"
(cd frontend && npm run contract:lint && npm run contract:check)

step "Backend on H2 (unit tests + contract scenarios + golden comparison)"
(cd backend && ./mvnw -B -ntp verify)

if $H2_ONLY; then
  echo "WARNING: --h2-only: PostgreSQL was NOT verified. H2 passing does not prove PostgreSQL compatibility." >&2
else
  step "Backend on PostgreSQL (same scenarios + same golden file)"
  : "${ERD_TEST_DB_URL:?ERD_TEST_DB_URL is required (or pass --h2-only for a local, non-gating run)}"
  (cd backend && ./mvnw -B -ntp verify -Ppostgres)
fi

step "Frontend typecheck, tests and build"
(cd frontend && npm run verify)

if $H2_ONLY; then
  echo "WARNING: --h2-only: end-to-end tests were NOT run (they need PostgreSQL)." >&2
else
  # Real backend jar (built by `verify` above) on PostgreSQL + production frontend build, in Chromium.
  # Needs `npx playwright install chromium` once; a missing browser fails the gate.
  step "End-to-end tests (Playwright) on PostgreSQL"
  (cd frontend && npm run e2e)
fi

echo
echo "Validation passed$($H2_ONLY && echo ' (H2 only - NOT a complete gate)')."
