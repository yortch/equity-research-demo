#!/usr/bin/env bash
# Starts a disposable PostgreSQL 17 container for the synthetic TEST dataset (database equity_test) and
# exports ERD_TEST_DB_URL / ERD_TEST_DB_USER / ERD_TEST_DB_PASSWORD for `mvn verify -Ppostgres`.
#
# * The password is random per run and never stored in the repository.
# * The container is bound to 127.0.0.1 only and uses tmpfs, so nothing persists. Flyway seeds the data.
# * In GitHub Actions, the password is masked in logs and the variables are written to $GITHUB_ENV for
#   later steps. Locally, use:  eval "$(scripts/start-test-postgres.sh)"
#
# Usage: scripts/start-test-postgres.sh [host-port]   (default 5432)
set -euo pipefail
PORT="${1:-5432}"
NAME="erd-postgres-test-${PORT}"
PASSWORD="$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')"

if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::add-mask::${PASSWORD}"; fi

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -p "127.0.0.1:${PORT}:5432" \
  -e POSTGRES_DB=equity_test -e POSTGRES_USER=erd_test -e POSTGRES_PASSWORD="$PASSWORD" \
  --tmpfs /var/lib/postgresql/data postgres:17-alpine >/dev/null

ready=false
for _ in $(seq 1 30); do
  # -h 127.0.0.1 forces TCP, so the post-init server (not the init-time socket-only server) is reached.
  if docker exec "$NAME" pg_isready -q -h 127.0.0.1 -U erd_test -d equity_test; then ready=true; break; fi
  sleep 2
done
if [[ "$ready" != true ]]; then
  echo "PostgreSQL did not become ready" >&2
  docker logs "$NAME" >&2 || true
  exit 1
fi

vars=(
  "ERD_TEST_DB_URL=jdbc:postgresql://localhost:${PORT}/equity_test"
  "ERD_TEST_DB_USER=erd_test"
  "ERD_TEST_DB_PASSWORD=${PASSWORD}"
)
if [[ -n "${GITHUB_ENV:-}" ]]; then
  printf '%s\n' "${vars[@]}" >> "$GITHUB_ENV"
  echo "Disposable PostgreSQL ready on 127.0.0.1:${PORT}; ERD_TEST_DB_* exported to later steps." >&2
else
  printf 'export %s\n' "${vars[@]}"
  echo "Disposable PostgreSQL ready on 127.0.0.1:${PORT} (container ${NAME}). Stop: docker rm -f ${NAME}" >&2
fi
