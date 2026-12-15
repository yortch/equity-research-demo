# Demo path A: GitHub Agentic Workflows (gh-aw): story → agent → validated draft PR

Source: `.github/workflows/implement-story.md`. Compiled lock file: `implement-story.lock.yml`. It
was compiled with gh-aw **v1.4.8**, and CI job *gh-aw lock up to date* fails if the lock file is stale.

> **This is not the Copilot cloud agent.**
> * gh-aw is an Actions workflow you write in Markdown. It runs an agent engine (`engine: copilot`,
>   the Copilot CLI) inside a sandboxed job. The agent cannot write to GitHub. It only produces
>   *safe outputs*, which separate jobs apply.
> * Assigning an issue to Copilot instead starts GitHub's hosted Copilot cloud agent. See
>   `docs/copilot-cloud-agent-demo.md`.
>
> Use **one path per issue**. Do not add `agent-ready` to an issue that is assigned to Copilot.

## Flow

```
issue labeled agent-ready (by an admin or maintainer)
 └─ pre_activation   role check (on.roles: admin, maintainer). Others: no run
 └─ activation       builds the prompt from the issue
 └─ agent            Copilot CLI edits code in a sandbox with a network allowlist (defaults, java, node).
 │                   Read-only GitHub token. No database. Runs mvn verify (H2) and npm verify.
 └─ detection        gh-aw threat detection on the proposed output and patch
 └─ validate         DETERMINISTIC, no AI. Clean checkout of the base commit, then git am of the agent patch:
 │                     1. trusted base copy of scripts/check-protected-paths.sh
 │                     2. disposable postgres:17-alpine container (synthetic test data)
 │                     3. scripts/validate.sh: contract lint and types, backend on H2, backend on PostgreSQL, frontend, E2E (Chromium)
 │                     4. uploads E2E screenshots as the `e2e-screenshots` artifact of the run
 │                   Fails closed if a PR was requested but no patch exists.
 └─ safe_outputs     needs: validate, if validate == success
 │                   → draft PR "[agent] …", label agent-generated (max 1, protected files blocked)
 │                   or 1 issue comment when the agent reports a blocker
 └─ human review, CI gate and merge per the ruleset (docs/repository-setup.md). Never automatic.
```

Duplicate runs are avoided in three ways:
* only the `agent-ready` label name triggers a run;
* concurrency is limited to one run per issue (`implement-story-<issue>`), queued and not cancelled;
* the `create-pull-request` safe output has `max: 1`.

## Prerequisites

1. Complete everything in `docs/repository-setup.md`.
2. Add the repository secret **`COPILOT_GITHUB_TOKEN`**: a fine-grained PAT of a Copilot-licensed user
   with the *Copilot Requests* permission. Alternatively, use the centralized billing option described
   in the gh-aw engine docs.
3. Optionally, add **`GH_AW_CI_TRIGGER_TOKEN`**. PRs created with `GITHUB_TOKEN` **do not trigger** the
   `CI` workflow, so without this token the required `CI gate` check never appears. In that case, run
   CI by pushing an empty commit to the PR branch as a human, or by closing and reopening the PR.
4. Install the CLI (`gh extension install github/gh-aw`) to recompile after editing the `.md` file:
   `gh aw compile implement-story`.

## Live demo

1. File `docs/demo-issues/minimum-upside-filter.md` as an issue, or use the *Agent story* issue form.
2. As a maintainer, add the label **`agent-ready`**.
3. In the Actions tab, open *Implement story*. Walk through the jobs, the agent log, and the
   **validate** job output: protected paths, then H2, then PostgreSQL.
4. A draft PR `[agent] …` appears. Mark it ready, let CI run, and review it (Code Owner). Link the
   `e2e-screenshots` artifact from the `validate` job or the PR's CI run in the PR description, to meet
   the E2E-evidence criterion. Then merge.
5. Optional failure demos:
   * Ask in the issue for a change to `scripts/validate.sh`. The agent should refuse; if it does not,
     `validate` fails and **no PR** is created.
   * Write an ambiguous story. The agent posts one blocking comment instead of a PR.

## Limitations (by design or platform)

* **No database inside the agent sandbox.** gh-aw custom jobs cannot declare `services:` (the
  compiler rejects them), and the agent's network is allowlisted. The agent therefore only runs H2
  locally. PostgreSQL is verified deterministically afterwards in `validate`. The agent cannot see that
  result and iterate on it.
* **The agent cannot run E2E.** E2E needs PostgreSQL, which the agent sandbox does not have. The agent
  writes or updates specs and type-checks them. The `validate` job runs them and uploads screenshots,
  and on failure the `e2e-report` artifact with traces. The agent writes the PR body before validation,
  so it cannot embed those screenshots; link the artifact instead. The network allowlist is unchanged:
  `@playwright/test` comes from npm, and browsers are only installed in `validate`.
  * The compiled agent allowlist has 88 domains. It includes `repo.maven.apache.org`,
    `repo1.maven.org` and `registry.npmjs.org`, so `./mvnw verify` and `npm ci` work in the sandbox.
  * It deliberately excludes Playwright's browser CDNs and any database host.
  * `npm ci` does not download browsers, because Playwright has no install scripts.
  * `validate` is an ordinary Actions job outside the agent firewall, which is why it can pull
    `postgres:17-alpine` and Chromium.
* **A validation failure is silent on the issue.** If `validate` fails, `safe_outputs` is skipped
  entirely, so no comment is posted either. Look at the run, which shows a red X. This is safe
  failure: nothing is published.
* The `validate` job re-applies `aw-*.patch` (git format-patch). If a future gh-aw version only ships
  a bundle, `validate` **fails closed** with a clear error, and the job must be updated.
* `actionlint` 1.7.12 reports 4 findings in the **compiler-generated** lock file: `concurrency.queue`,
  job `cache-mode`, and `job.workflow_ref` / `job.workflow_sha`. These are newer Actions features than
  actionlint's schema knows. `gh aw validate` passes. The hand-written workflows are actionlint-clean.
* **Not executed on GitHub yet.** A live run needs the `COPILOT_GITHUB_TOKEN` secret and the
  `agent-ready` label, and neither exists in the repository yet. What has been verified instead:
  * The compiled lock's `validate` job has the intended step order, and `safe_outputs` requires
    `needs.validate.result == 'success'`.
  * The same commands run on GitHub-hosted runners in the CI *E2E (PostgreSQL)* job and in *Copilot
    Setup Steps*: `scripts/start-test-postgres.sh`, `npx playwright install --with-deps chromium` and
    `npm run e2e`.
  * A local replay of the `validate` steps (format-patch, `git am` on a clean clone, the trusted
    protected-path check, then `scripts/validate.sh` on PostgreSQL) gave:
    * a valid new spec: passes, and its screenshot is produced;
    * a failing spec: `validate` fails, so there is no PR;
    * an edit to `playwright.config.ts`: blocked by the protected-path check.
