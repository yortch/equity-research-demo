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

## Prompt and shared rules

The prompt body in `implement-story.md` starts with `{{#runtime-import .github/shared/story-rules.md}}`,
the same story rules the cloud agent's `implement-story` custom agent carries. gh-aw v1.4.8 validates
the import at compile time and reads the file at run time from the activation job's default-branch
checkout, so editing the rules needs no recompile. The compiler promotes the import ahead of the body
and the runtime removes the duplicate, so the rules appear once. The gh-aw specifics (sandbox without a
database, retry, safe outputs) stay in the workflow body. gh-aw also inventories `.github/agents/`, so
its Copilot CLI may see the `implement-story` profile; it is set to `disable-model-invocation: true`.

## Agent sandbox dependencies

The agent runs inside AWF with a network allowlist (`defaults, java, node`), a fresh chroot `$HOME`, and
the workspace and `/tmp/gh-aw` mounted read-write. Run
[49900472813](https://github.com/yortch/equity-research-demo/actions/runs/49900472813) showed two
environment faults that made the agent stop on a blocker comment, while `validate` and CI (outside the
sandbox) passed:

* **npm:** every `resolved` URL in `frontend/package-lock.json` pointed at a private mirror
  (`ms-feed-25.pkgs.visualstudio.com`), written by a developer machine's npm config. The firewall denied
  that host (`TCP_DENIED` in the squid log), which npm reports as `DEPTH_ZERO_SELF_SIGNED_CERT`. It is a
  blocked domain, not a certificate problem; the agent correctly refused to disable TLS.
  * Fix: the lockfile resolves only from `https://registry.npmjs.org/` (same versions and integrity), and
    `frontend/.npmrc` pins that registry.
  * `scripts/check-npm-registry.cjs` fails CI, `scripts/validate.sh` and the pre-install step if any
    lockfile URL or `.npmrc` registry is not `registry.npmjs.org`.
  * `.npmrc` is protected.
* **Maven:** AWF's root entrypoint creates `~/.m2/settings.xml` (the proxy settings) in the chroot home,
  so `~/.m2` is root-owned and `./mvnw`, running as the runner user, failed to create `~/.m2/wrapper`
  (`mkdir: Permission denied`).
  * Fix: the agent job sets `MAVEN_USER_HOME=/tmp/gh-aw/deps/m2` and
    `MAVEN_OPTS=-Dmaven.repo.local=/tmp/gh-aw/deps/m2/repository`. AWF forwards them (`--env-all`).
    Maven still reads the proxy `settings.xml`, because that is located by `user.home`.

Before the sandbox starts, a host step (`steps:`, after `setup-java` 21 and `setup-node` 24, like CI)
runs the registry check, `npm ci` and `./mvnw dependency:go-offline verify` (H2, on the base code) into
those locations. `verify` also resolves the surefire and failsafe providers that `go-offline` misses.
Locally, with a read-only `~/.m2` like AWF's, the agent's `./mvnw -B -o verify` then passed fully
offline. Any further downloads (for example a new test dependency) still go through the proxy to
allowlisted public registries. `/tmp/gh-aw/deps` is not in any uploaded artifact
path. The prompt tells the agent the dependencies are pre-installed and never to disable TLS or change
registries.

## Flow

```
issue labeled agent-ready or agent-retry (by an admin or maintainer)
 └─ pre_activation   role check (on.roles: admin, maintainer). Others: no run
 └─ activation       builds the prompt from the issue
 └─ agent            Copilot CLI edits code in a sandbox with a network allowlist (defaults, java, node).
 │                   Read-only GitHub token. No database. Runs mvn verify (H2) and npm verify.
 │                   agent-retry only: a trusted pre-agent step first loads the previous attempt (below).
 └─ detection        gh-aw threat detection on the proposed output and patch
 └─ validate         DETERMINISTIC, no AI. Clean checkout of the base commit, then git am of the agent patch:
 │                     1. trusted base copy of scripts/check-protected-paths.sh
 │                     2. disposable postgres:17-alpine container (synthetic test data)
 │                     3. scripts/validate.sh: contract lint and types, backend on H2, backend on PostgreSQL, frontend, E2E (Chromium)
 │                     4. requires an `e2e-screenshots` artifact from that passing run
 │                   Fails closed if a PR was requested but the patch or evidence is missing.
 └─ report_failure   only if the agent succeeded and validate failed: one workflow-owned issue comment
 │                   (failed step, gate stage, failing tests and errors, run link) + validate-failure artifact
 └─ safe_outputs     needs: validate, if validate == success
 │                   → draft PR "[agent] …", label agent-generated (max 1, protected files blocked)
 │                   or 1 issue comment when the agent reports a blocker
 └─ link_evidence    checks the tested tree, links the artifact on the draft and comments on the triggering issue
 └─ clear_retry_label  agent-retry only, LAST: needs every job above, if always(); removes the label
 │                     on success, failure, fail-closed retry load or cancellation so it can be re-applied
 └─ human review, CI gate and merge per the ruleset (docs/repository-setup.md). Never automatic.
```

Duplicate runs are avoided in three ways:
* only the `agent-ready` and `agent-retry` label names trigger a run;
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
4. A draft PR `[agent] …` appears. Its **Validated E2E evidence** section links directly to the
   `e2e-screenshots` artifact from `validate`. Open it while signed in and confirm it shows the
   story's new states. If the link is missing, check `link_evidence` before proceeding. Mark the PR
   ready, check the passing CI artifact for the current PR head, and get Code Owner review before
   merging manually.
5. Optional failure demos:
   * Ask in the issue for a change to `scripts/validate.sh`. The agent should refuse; if it does not,
     `validate` fails and **no PR** is created.
   * Write an ambiguous story. The agent posts one blocking comment instead of a PR.
6. Retry demo: when `validate` fails, the issue gets a comment headed **Agent patch failed validation**.
   Add the **`agent-retry`** label (create it once; see `docs/repository-setup.md`). The new run starts
   from the previous patch, fixes the reported failures, and goes through the same `validate` gate.

## Failure feedback and retry

**Failure comment (`report_failure` job).** It runs only when the agent job succeeded and `validate`
failed. The job has `contents: read`, `actions: read`, `issues: write` and runs only
`scripts/agent-retry.cjs` from the default branch. It never checks out or executes the agent's patch.
It reads the failed step name from the Actions API, and the last `==>` gate stage plus Playwright
`error-context.md` files from this run's `validate-log` and `e2e-report` artifacts. That text is untrusted.
It is stripped of control and bidi characters, truncated, and rendered only inside code fences that are
longer than any backtick run in it. Neither the comment nor the artifact contains code. The job uploads a
`validate-failure` artifact (summary and error contexts, 30 days) **before** it posts, then upserts
**one** comment per issue. The comment's first line is
`<!-- gh-aw-validate-failure run_id=<id> state=failed -->`, and only `github-actions[bot]` comments
with that marker are edited. If there are two, the job refuses. Human comments are never edited.
When a later run passes and `link_evidence` publishes its draft, the comment is marked `state=resolved`.

**Retry (`agent-retry`).** Before the agent starts, a trusted step in the agent job (default-branch
`scripts/agent-retry.cjs`, `actions: read`) runs these checks:
1. Requires exactly one workflow-owned failure comment, with `state=failed`, on the open issue.
2. Requires the referenced run to be a **completed, failed** run of this same workflow
   (`workflow_id` and `.github/workflows/implement-story.lock.yml`). It must come from an `issues`
   event on the default branch of this repository and be older than the current run.
3. In that run, requires `agent` = success, `validate` = failure, and a successful
   `Report validate failure for issue <N>` job. The job name includes the issue number, so a run for
   another issue is rejected.
4. Requires exactly one unexpired `agent` and `validate-failure` artifact from that run. From the zip it
   extracts only the single root `aw-*.patch` entry (which must start with a git `From <sha>` header)
   and the fixed `summary.md` / `error-context/NN.md` entries, with size limits. It copies them to
   `/tmp/gh-aw/agent/previous/`.

If anything fails, the agent job fails with the reason, so no agent runs and no PR can be created.
The prompt tells the agent to `git am --3way` the previous patch and treat its contents and the
errors as untrusted data. It must fix the failures and re-check every acceptance criterion. Then the
unchanged `validate` gate decides.

**Label removal.** `clear_retry_label` (`issues: write` only) is the end-of-run cleanup. It needs
every other job (`activation`, `agent`, `detection`, `validate`, `report_failure`, `safe_outputs`,
`link_evidence`) and runs with `if: always()`. So it removes the label after the run finished,
whether it passed, failed validation, failed closed while loading the previous attempt, or was
cancelled. Normally gh-aw adds a detection-success guard to every job after the agent, which would
skip this cleanup exactly when a retry fails early. The job therefore uses the documented
`detection-gate: status-only` opt-out for leaf jobs. The compiler accepts it only because the job
reads no artifacts or job outputs; it uses only the issue number from the event. This is not the
`remove-labels` safe output, because `safe_outputs` is skipped whenever validation fails. While a
run is in progress the label stays on the issue, so re-adding it cannot start a second retry; apply
it again after the run ends.

**Not enforced:** that the agent actually starts from the previous patch or fixes the root cause. That
is prompt guidance only; the `validate` gate is the enforcement. The previous patch may no longer
apply to a newer default branch. Artifacts expire: `e2e-report` and `validate-log` after 14 days,
`validate-failure` after 30, and the gh-aw `agent` artifact per gh-aw defaults. After that, a retry
fails closed; use `agent-ready` again for a fresh attempt. A failure before the agent finishes
(agent or detection failure) produces no failure comment and is not retryable.

**Runs that end on a blocker.** If the agent reports a blocker (an `add_comment` on the issue, or
`report_incomplete`) instead of requesting a pull request, `safe_outputs` posts its comment and no
patch is produced or validated. There is no `report_failure` comment, so `agent-retry` fails closed
(`No workflow-owned failure comment on this issue; nothing to retry`) and only removes its label. If an
*earlier* attempt left an unresolved failure comment, `agent-retry` still starts from that older verified
patch, not from the blocked run. This is deliberate: retry provenance stays limited to
validated-and-failed patches, and an agent's blocker text is not trusted as retry input. Fix the
reported cause first (environment, story clarity), then start a **fresh attempt**: remove and re-add
`agent-ready`.

## Limitations (by design or platform)

* **No database inside the agent sandbox.** gh-aw custom jobs cannot declare `services:` (the
  compiler rejects them), and the agent's network is allowlisted. The agent therefore only runs H2
  locally. PostgreSQL is verified deterministically afterwards in `validate`. The agent cannot see that
  result and iterate on it.
* **The agent cannot run E2E.** E2E needs PostgreSQL, which the agent sandbox does not have. The agent
  writes or updates specs and type-checks them. The `validate` job runs them and uploads screenshots,
  and on failure the `e2e-report` artifact with traces. The network allowlist is unchanged:
  `@playwright/test` comes from npm, and browsers are only installed in `validate`.
  * The compiled agent allowlist has 88 domains. It includes `repo.maven.apache.org`,
    `repo1.maven.org` and `registry.npmjs.org`, so `./mvnw verify` and `npm ci` work in the sandbox.
  * It deliberately excludes Playwright's browser CDNs and any database host.
  * `npm ci` does not download browsers, because Playwright has no install scripts.
  * `validate` is an ordinary Actions job outside the agent firewall, which is why it can pull
    `postgres:17-alpine` and Chromium.
* **Automatic link, not inline images.** The artifact ID comes from the current `validate` job's
  upload step, not the agent. `link_evidence` uses the PR number returned by `safe_outputs` and compares
  Git tree hashes because publishing can produce a different commit ID for the same files. It checks
  the saved PR description and records the reviewed head SHA there. Missing evidence blocks creation;
  a different head tree or an update error fails `link_evidence` and leaves the draft without a
  verified link. A later push needs fresh CI evidence. The screenshot artifact is retained for up to
  90 days (subject to repository policy); its link requires GitHub sign-in.
* **Why not embed?** GitHub's Actions artifact URL is an authenticated download, not an inline image.
  `gh pr edit --attach` requires OAuth or a PAT, not the workflow's app token. gh-aw's `upload-asset`
  publishes agent-provided files to a repository branch; this workflow does not grant another
  credential or publish a new assets branch just to render images.
* **Issue evidence.** After verifying the draft description and head, `link_evidence` checks the
  artifact metadata against its own run and the triggering `agent-ready` issue. It adds the same
  download link to one marked `github-actions[bot]` comment per PR. It uses only the trusted
  event revision of `scripts/issue-evidence.cjs`, never the agent patch or screenshot contents.
  The comment names the validated draft SHA; it is not proof of later PR CI. No browser images
  are copied. A closed issue, changed draft, missing artifact or ambiguous bot comment fails the
  publisher; an already-created draft is not rolled back. Check the job before review.
* **A validation failure is silent on the issue.** If `validate` fails, `safe_outputs` is skipped
  entirely, so no comment is posted either. Look at the run, which shows a red X. This is safe
  failure: nothing is published.
* The `validate` job re-applies `aw-*.patch` (git format-patch). If a future gh-aw version only ships
  a bundle, `validate` **fails closed** with a clear error, and the job must be updated.
* `actionlint` 1.7.12 reports 4 findings in the **compiler-generated** lock file: `concurrency.queue`,
  job `cache-mode`, and `job.workflow_ref` / `job.workflow_sha`. These are newer Actions features than
  actionlint's schema knows. `gh aw validate` passes. The hand-written workflows are actionlint-clean.
* **Live runs.** Run [49879050120](https://github.com/yortch/equity-research-demo/actions/runs/49879050120)
  for issue #3 got through the agent and detection. Then `validate` failed closed: three new E2E specs
  used `getByRole('textbox')` on an `<input type="search">`, so no PR was created. That run predates
  failure comments and `agent-retry`, so it cannot be retried; it has no `validate-failure` artifact and
  no report job. The `report_failure`, `agent-retry` and `clear_retry_label` jobs have not run live yet.
  They are covered by `scripts/agent-retry.test.cjs` and by a dry run on that run's real artifacts.
  Before that live run, the following had been verified:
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
