# Demo path B: assign a story to the GitHub Copilot cloud agent

The Copilot cloud agent is GitHub's hosted coding agent. You assign it an issue, it works on a
`copilot/…` branch, and it opens a **draft pull request** that it keeps updating. This path does not
use gh-aw. Use **one path per issue**: do not add `agent-ready` to an issue that is assigned to Copilot.

Checked against GitHub Docs in December 2026:
* [Copilot on GitHub](https://docs.github.com/en/copilot/concepts/copilot-surfaces/copilot-on-github)
* [Customizing the development environment](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/customize-the-agent-environment)
* [Firewall](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-the-firewall)
* [Risks and mitigations](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/risks-and-mitigations)

## What the repository provides

| File | Purpose |
|---|---|
| `.github/agents/implement-story.agent.md` | Custom agent **`implement-story`**: the shared story rules (generated copy of `.github/shared/story-rules.md`) plus cloud agent validation (`scripts/validate.sh`: H2, PostgreSQL, frontend, E2E), browser screenshots and PR requirements. `disable-model-invocation: true`, so it runs only when selected |
| `.github/shared/story-rules.md` | Single source of the story rules, also included by the gh-aw prompt. CI (`node scripts/story-rules.cjs --check`) fails if the agent copy drifts |
| `.github/copilot-instructions.md` | Repository layout and test commands for every Copilot task; points to the shared rules and the custom agent |
| `.github/workflows/copilot-setup-steps.yml` | Single `copilot-setup-steps` job. Java 21 (Temurin) and Maven cache, Node 24 and `npm ci`, `./mvnw test-compile`, contract lint and type check, an isolated, disposable **PostgreSQL 17** container (random per-session password, `scripts/start-test-postgres.sh`) seeded with `synthetic-test-v1` by running `./mvnw verify -Ppostgres`, Chromium, and an E2E smoke run (`npm run e2e`). Exports `ERD_TEST_DB_*` for the agent |
| `docs/demo-issues/minimum-upside-filter.md` | Ready-to-file story with acceptance criteria and edge cases. Deliberately **not implemented** |
| `.github/ISSUE_TEMPLATE/agent-story.yml` | Issue form for further stories |
| `.github/workflows/ci.yml` | Required `CI gate`, including *Agent guardrails* for `copilot/` branches |

## Prerequisites

1. Complete `docs/repository-setup.md`: publish the repo, use `main` as the default branch, add the
   ruleset and fill in CODEOWNERS. `copilot-setup-steps.yml` **only applies from the default branch**.
2. A Copilot plan that includes the cloud agent. The agent must be enabled for the repository: an org
   or enterprise policy, or *Settings → Copilot → Cloud agent*.
3. **Session environment: choose *GitHub Actions*.**
   * Sessions can run in GitHub's default **Cloud** sandbox or on **Actions**, chosen when a session
     starts.
   * `copilot-setup-steps.yml`, and therefore Java 21, the disposable PostgreSQL and `ERD_TEST_DB_*`,
     applies **only to Actions sessions**.
   * In a Cloud sandbox session the PostgreSQL build fails by design. The instructions tell the agent
     to report that instead of working around it, and CI still verifies PostgreSQL.
4. **Internet access (firewall):** *Settings → Copilot → Cloud agent → Internet access*.
   * Keep the firewall **on** with the **recommended allowlist**, which covers Maven Central and the
     npm registry. Do not disable it.
   * The firewall governs the agent's own processes, not the setup steps. The disposable PostgreSQL is
     `localhost:5432` on the same runner.
   * If something is blocked, the agent adds a warning to the PR body. Add only the specific host.
5. Run *Actions → Copilot Setup Steps → Run workflow* once on `main` and confirm that it is green. This
   is the cheapest way to prove the environment before a live demo.
6. Leave *Require approval for workflows on Copilot pull requests* at the default (approval required).

## Live walkthrough

1. **File the story.** Copy `docs/demo-issues/minimum-upside-filter.md` into a new issue, or use
   *New issue → Agent story*. Do not add `agent-ready`.
2. **Assign it.** In the issue, choose *Assignees → Copilot*. In the dialog, keep the repository and
   base branch `main`, open the **agent dropdown** and select **`implement-story`**, then add an optional
   extra prompt.
   * The dropdown lists custom agents from the default branch, so `.github/agents/implement-story.agent.md`
     must be merged to `main` first. Without a selection, the default agent runs and only
     `copilot-instructions.md` (which points to the shared rules) is applied.
   * `@copilot` comments on a PR created by the custom agent continue with the same agent.
   * Alternatives: the agents panel at github.com/copilot/agents, `@copilot` in a PR comment, or the
     GitHub CLI or MCP.
   * Copilot reacts with 👀 and opens a **draft PR** on `copilot/<slug>` almost immediately, *before*
     any code is validated. This is unlike gh-aw.
3. **Watch the session.** In the PR, choose *View session*.
   * You can follow the setup-steps log (Java, npm, PostgreSQL), the agent's plan, the edits to
     `api/openapi.yaml`, and its runs of `./mvnw verify`, `./mvnw verify -Ppostgres` and
     `npm run verify`.
   * You can steer it with PR comments that mention `@copilot`.
4. **Session finishes.** Copilot updates the PR description and requests your review. The PR stays a
   draft; Copilot cannot mark it ready, approve it or merge it.
   After Playwright passes on the changed code, the agent should use its built-in browser to capture
   the new states and embed them under **Agent browser screenshots**, with a **Test results** section.
   Check these sections and the session log; if evidence is missing, ask Copilot to add it or explain
   what it could not verify.
5. **Authorize CI.** Workflows do **not** run on Copilot pushes until a user with write access clicks
   **Approve and run workflows** in the PR. First check that the diff does not touch protected files,
   since this runs CI with the PR's code. Then:
   * `CI gate` runs: contract and frontend, backend on H2, backend on **PostgreSQL**, **E2E** on
     PostgreSQL, gh-aw lock freshness and **Agent guardrails**.
   * The *E2E (PostgreSQL)* job summary links the `e2e-screenshots` artifact and identifies the PR head
     and tested checkout. Open the artifact for the current head even if the agent embedded images.
   * Agent guardrails rejects any change to protected paths using the trusted base-commit script.
6. **Review.** Check that the embedded images show the new behaviour and the CI artifact contains the
   named E2E screenshots. These are separate sources of evidence. Request changes with `@copilot`
   comments; each push needs another *Approve and run workflows*. When satisfied, choose *Ready for
   review*.
7. **Merge.** The ruleset requires the `CI gate` check and a Code Owner approval from a human other
   than the person who assigned Copilot. GitHub does not count the assigner's approval on Copilot PRs.
   Merge manually.

## Copilot cloud agent and gh-aw compared

| | Copilot cloud agent (path B) | gh-aw `implement-story` (path A) |
|---|---|---|
| Trigger | Assign the issue to Copilot, or use the agents panel or `@copilot` | `agent-ready` label added by an admin or maintainer |
| Where it runs | GitHub-hosted session, in the Cloud sandbox (default) or on Actions | Your Actions workflow, defined in `implement-story.md` and the lock file |
| PostgreSQL during agent work | Yes, on Actions, via the setup-steps PostgreSQL container | No. Verified afterwards in the deterministic `validate` job |
| When the PR appears | Draft opened **immediately**, before validation | Draft opened **only after** `validate` passes |
| Pre-publication deterministic gate | None. CI runs only after a human approves the workflow run, and the ruleset blocks merge | `safe_outputs` `needs: validate` |
| PR screenshots | Agent instructed to embed browser captures after its E2E run; reviewers verify them and check the separate CI artifact | Workflow automatically links its passing validation artifact after checking the PR head tree; no inline images |
| Instructions | Custom agent `implement-story`: shared rules (verified copy) + cloud specifics | Prompt: shared rules (runtime import) + gh-aw specifics |
| Iteration | Conversational, through `@copilot` review comments (same custom agent) | `agent-retry` label: new run starting from the last failed run's verified patch and errors |
| Write access | Pushes to its `copilot/` branch; a separate default-branch job comments on the issue | The agent has none; `safe_outputs` opens the PR and `link_evidence` updates the PR description and issue evidence |
| Protected files | Instructions, then CI *Agent guardrails* and CODEOWNERS | gh-aw `protected-files: blocked`, the `validate` job, then CI |
| Cost | Copilot premium requests and Actions minutes | Copilot requests (`COPILOT_GITHUB_TOKEN`) and Actions minutes |

## Screenshots in the PR

* The setup steps install Chromium and run the E2E suite once, so the agent can run `npm run e2e` against
  PostgreSQL in Actions sessions. In a Cloud sandbox session it cannot, by design.
* [Copilot's built-in browser](https://github.blog/changelog/2025-07-02-copilot-coding-agent-now-has-its-own-web-browser/)
  can open apps on `localhost` and share screenshots in the PR. The repository instructions ask
  Copilot to do this after E2E passes on the changed code. The images are browser captures, not the
  output of that Playwright test job. The instructions cannot enforce the embed or verify the result.
* Images produced by the E2E run, in `frontend/e2e-artifacts/screenshots/`, are **not** embedded
  automatically. CI uploads them as the `e2e-screenshots` artifact and links the zip in the job
  summary for up to 90 days. If Copilot cannot run E2E or embed the images, it must report that;
  reviewers still check CI and decide how to address the missing evidence before approval.

## Known limitations

### Automatic issue evidence

After a successful PR run of `ci.yml`, the default-branch **Publish Copilot issue evidence** workflow
updates one `github-actions[bot]` comment per PR on its single open, same-repository closing issue.
It needs a `copilot/` branch with the Copilot bot assigned, a matching current head, unchanged CI
definition, passing guardrails, E2E and CI gate, and a unique unexpired screenshot artifact from
the upload step in that CI attempt. It does not run the PR code or download the artifact. Human
comments are never editing targets. A stale head, ambiguous issue or duplicate bot marker stops publication.

Use `### Agent browser screenshots` and standalone Markdown images. The publisher accepts up to eight
canonical GitHub attachment URLs that also appear as images in the rendered section. It copies no
PR captions, external URLs or signed links. This checks references, not who took the images or what
they depict. Reviewers still verify the images and the separate authenticated Playwright download.

If the images are missing when CI finishes, the comment explicitly says so. Editing the PR body alone
does not run the publisher. After adding images, use a fresh PR CI run (for example, mark the draft
ready when appropriate) and approve it when required. The next successful run refreshes the same
comment. A partial rerun without a fresh E2E upload is insufficient. The comment identifies the
tested revision; old comments are not proof for later pushes. No approval or merge is automated.

### Session limitations

* The draft PR is public to repository readers before any validation. Validation happens at review
  time, not at publication time.
* Instructions are guidance, not enforcement. Enforcement of protected paths is the CI guardrail and
  Code Owner review. That includes the custom agent: selecting `implement-story` does not prove it ran
  `scripts/validate.sh` or embedded screenshots; CI and the reviewer check.
* The custom agent copy of the shared rules is enforced to be identical to `.github/shared/story-rules.md`
  by CI, not by GitHub: custom agent profiles cannot include other files.
* The guardrail recognises agent PRs by the `copilot/` head branch, the `Copilot` author or the
  `agent-generated` label. A human-authored PR is not checked by it; CODEOWNERS covers those files.
* If a setup step fails, Copilot **skips the remaining setup steps and continues**. For example, if
  PostgreSQL is unhealthy, the agent will lack a seeded database, and its PostgreSQL build will fail
  loudly rather than silently pass.
* `timeout-minutes` above 59 is ignored, and so are job keys other than steps, permissions, runs-on,
  services, snapshot and timeout-minutes.
* **Not verified on hosted infrastructure from this workspace.** The setup-steps file has been linted,
  and its commands were run locally against PostgreSQL 17. Two things are documented but were not
  observed:
  * that `GITHUB_ENV` values from setup steps reach the agent's shell;
  * that the agent can reach the `localhost:5432` database under the firewall.

  Step 5 of the prerequisites, plus one trial session, should be done before a live audience.
