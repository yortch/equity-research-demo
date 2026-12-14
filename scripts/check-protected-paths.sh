#!/usr/bin/env bash
# Fails if the changes between BASE and HEAD touch files that agents must not modify.
#   scripts/check-protected-paths.sh <base-ref> [<head-ref>]
# Used for agent-authored changes (gh-aw validate job, CI on Copilot cloud agent PRs). Humans changing
# these files go through CODEOWNERS review instead.
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${1:?usage: check-protected-paths.sh <base-ref> [<head-ref>]}"
HEAD="${2:-HEAD}"

# Extended regular expressions matched against repository-relative paths.
PROTECTED=(
  '^\.github/'                                     # workflows, gh-aw sources/locks, CODEOWNERS, instructions
  '^scripts/'                                      # this gate
  '^docker-compose\.yml$'
  '^\.gitattributes$'
  '^api/redocly\.yaml$'                            # contract lint rules
  '^backend/(pom\.xml|mvnw(\.cmd)?|\.mvn/)'        # build, enforcer rules, Postgres target allowlist
  '^backend/Dockerfile$'
  '^frontend/(package(-lock)?\.json|scripts/)'     # dependencies and contract:check
  '^backend/src/main/resources/application[^/]*\.yml$'   # environment/database targets
  '^backend/src/main/resources/db/fixtures/'       # synthetic datasets
  '^backend/src/main/resources/META-INF/'
  '^backend/src/main/java/com/example/equity/db/'  # TargetDatabaseGuard
  '^backend/src/main/java/com/example/equity/config/StartupPreflight\.java$'
  '^backend/src/test/resources/application-verify-h2\.yml$'
  '^backend/src/test/java/com/example/equity/(ApiOnH2IT|ApiOnPostgresIT|ContractValidatorSanityTest)\.java$'
  '^backend/src/test/java/com/example/equity/db/'
)

changed="$(git diff --name-status --no-renames "$BASE" "$HEAD")"
violations=()
while IFS=$'\t' read -r status path; do
  [[ -z "${path:-}" ]] && continue
  for pattern in "${PROTECTED[@]}"; do
    if [[ "$path" =~ $pattern ]]; then violations+=("$status $path (protected)"); fi
  done
  # Applied Flyway migrations are immutable: only new files may be added.
  if [[ "$path" =~ ^backend/src/main/resources/db/migration/ && "$status" != "A" ]]; then
    violations+=("$status $path (existing migrations are immutable; add a new V<n>__*.sql)")
  fi
done <<< "$changed"

if ((${#violations[@]})); then
  echo "Protected-path check FAILED:" >&2
  printf '  %s\n' "${violations[@]}" >&2
  exit 1
fi
echo "Protected-path check passed ($(grep -c . <<< "$changed" || true) changed files)."
