---
name: Implement story
description: >-
  When a maintainer labels a well-defined story issue `agent-ready`, an AI agent implements it on
  synthetic data, a deterministic job re-validates the agent's patch (protected paths, contract,
  H2 + PostgreSQL, frontend), and only then is a draft pull request requested for human review.
on:
  issues:
    types: [labeled]
    names: [agent-ready]
  roles: [admin, maintainer]
permissions:
  contents: read
  issues: read
  pull-requests: read
concurrency:
  group: implement-story-${{ github.event.issue.number }}
  cancel-in-progress: false
engine: copilot
timeout-minutes: 45
network:
  allowed: [defaults, java, node]
tools:
  github:
    toolsets: [issues, repos]
  edit:
  bash: true
jobs:
  # Deterministic, non-AI gate. Runs after the agent and threat detection, re-applies the agent's
  # patch to a clean checkout and runs the same gate as CI. safe_outputs (the only job that can push a
  # branch or open the PR) depends on it, so a failure here means no pull request is created.
  validate:
    needs: [agent, detection]
    if: needs.agent.result == 'success' && needs.detection.result == 'success'
    runs-on: ubuntu-latest
    timeout-minutes: 30
    permissions:
      contents: read
    env:
      WANTS_PR: ${{ contains(needs.agent.outputs.output_types, 'create_pull_request') }}
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
          fetch-depth: 0
      - name: Keep trusted copy of the protected-path check (from the base commit)
        run: cp scripts/check-protected-paths.sh "$RUNNER_TEMP/check-protected-paths.sh"
      - name: Download agent patch
        uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2
        with:
          name: agent
          path: ${{ runner.temp }}/agent
      - name: Apply agent patch to a clean checkout (fail closed)
        id: apply
        run: |
          shopt -s nullglob
          patches=("$RUNNER_TEMP"/agent/aw-*.patch)
          bundles=("$RUNNER_TEMP"/agent/aw-*.bundle)
          if [[ "$WANTS_PR" != "true" ]]; then
            echo "Agent did not request a pull request; no code to validate."
            echo "has_patch=false" >> "$GITHUB_OUTPUT"
            exit 0
          fi
          if (( ${#patches[@]} == 0 )); then
            echo "::error::Agent requested a pull request but no patch was found (bundles: ${#bundles[@]}). Refusing."
            exit 1
          fi
          git config user.name "validate" && git config user.email "validate@invalid"
          git am --keep-cr "${patches[@]}"
          echo "has_patch=true" >> "$GITHUB_OUTPUT"
      - name: Protected paths unchanged
        if: steps.apply.outputs.has_patch == 'true'
        run: bash "$RUNNER_TEMP/check-protected-paths.sh" "$GITHUB_SHA" HEAD
      - uses: actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0
        if: steps.apply.outputs.has_patch == 'true'
        with:
          distribution: temurin
          java-version: "21"
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        if: steps.apply.outputs.has_patch == 'true'
        with:
          node-version: "24"
      # scripts/ is unchanged by the agent at this point (protected-path check above).
      - name: Start isolated, disposable PostgreSQL (synthetic test dataset, random password)
        if: steps.apply.outputs.has_patch == 'true'
        run: scripts/start-test-postgres.sh
      # package.json and the lockfile are protected, so these are the base commit's dependencies.
      - name: Install Chromium for end-to-end tests
        if: steps.apply.outputs.has_patch == 'true'
        working-directory: frontend
        run: npm ci --no-audit --no-fund && npx playwright install --with-deps chromium
      - name: Full deterministic gate (contract, backend on H2 and PostgreSQL, frontend, E2E)
        if: steps.apply.outputs.has_patch == 'true'
        run: scripts/validate.sh
      - name: Upload E2E screenshots of the validated patch
        if: steps.apply.outputs.has_patch == 'true' && success()
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: e2e-screenshots
          path: frontend/e2e-artifacts/screenshots/
          if-no-files-found: error
          retention-days: 30
      - name: Upload E2E report and traces
        if: steps.apply.outputs.has_patch == 'true' && failure()
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: e2e-report
          path: frontend/e2e-artifacts/
          if-no-files-found: ignore
          retention-days: 14
  safe_outputs:
    needs: [validate]
    if: needs.validate.result == 'success'
safe-outputs:
  create-pull-request:
    title-prefix: "[agent] "
    labels: [agent-generated]
    draft: true
    max: 1
    if-no-changes: error
    fallback-as-issue: false
    protected-files: blocked
  add-comment:
    max: 1
---

# Implement an agent-ready story

You are implementing GitHub issue #${{ github.event.issue.number }} in this repository, a demo
equity-research app with **synthetic data only**. Read the issue with the GitHub tools. Then read
`.github/copilot-instructions.md`, `api/openapi.yaml`, `docs/architecture.md` and `docs/databases.md`.

## Rules

1. **Contract first.** Change `api/openapi.yaml` first (with examples and error cases), then run
   `cd frontend && npm ci && npm run contract:lint && npm run contract:types`, then implement the backend
   and the frontend against the contract.
2. Only change application code, tests, the contract, the generated `frontend/src/api/schema.d.ts`
   and docs. **Never** modify `.github/`, `scripts/`, `.gitattributes`, `api/redocly.yaml`, build files (`pom.xml`, `package.json`,
   lockfiles), `application*.yml`, fixtures under `db/fixtures/`, existing Flyway migrations, the
   database guard, or the E2E harness (`frontend/playwright.config.ts`, `frontend/tsconfig.json`,
   `frontend/vite.config.ts`, `frontend/e2e/support/`). A deterministic job rejects such changes and no pull request will be created.
3. Add tests for every acceptance criterion and edge case in the issue: backend scenarios in
   `backend/src/test/java/com/example/equity/ApiScenarios.java` (they run on H2 and on PostgreSQL)
   and frontend tests next to the components. For user-visible behaviour, add or update Playwright
   specs in `frontend/e2e/*.spec.ts` that call `capture(page, testInfo, '<kebab-name>')` at the key new
   states (they run against PostgreSQL dataset synthetic-test-v1). If you add requests to `GOLDEN_REQUESTS`, regenerate
   the golden file with `./mvnw -B verify -Derd.golden.update=true` and review the diff.
4. Validate before finishing: `cd backend && ./mvnw -B verify` and `cd frontend && npm run verify`.
   You do **not** have database network access in this sandbox, so you cannot run `npm run e2e`; run
   `npm run typecheck` to check the specs. PostgreSQL verification and the E2E suite are performed by the
   deterministic `validate` job after you finish, on an isolated PostgreSQL container; it uploads the
   screenshots as the `e2e-screenshots` artifact of this workflow run.
5. There are no production systems, credentials or real data. Do not try to reach any.

## Output

If the work is complete and local validation passes, create exactly one pull request with the
`create-pull-request` safe output. Title: a short imperative summary. Body: `Closes #${{ github.event.issue.number }}`,
a summary, how each acceptance criterion is tested (including the E2E specs and screenshot names), and
anything a reviewer should check. State that screenshots are in the `e2e-screenshots` artifact of this
workflow run and of the PR's CI run.

If the story is ambiguous or you could not make validation pass, do not create a pull request; instead
post one `add-comment` on the issue explaining what is blocking.
