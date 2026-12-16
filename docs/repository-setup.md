# Repository setup: permissions, rulesets and the human merge gate

Files in a repository **cannot** enforce human review or block merges. Those guarantees come from
GitHub settings that a repository admin configures, and an admin can later change them. Configure
the settings below after publishing the repository. Until you do, nothing stops a direct push or a
merge.

## 1. Publish

```bash
gh repo create <owner>/equity-research-demo --private --source . --push
```

Keep `main` as the default branch. `copilot-setup-steps.yml` and gh-aw workflows only take effect from
the default branch.

## 2. Actions permissions (Settings → Actions → General)

* **Actions permissions:** allow GitHub-authored actions and actions by Marketplace verified creators.
  The workflows pin every action to a full commit SHA. gh-aw also uses `github/gh-aw-actions`.
* **Fork pull request workflows:** require approval for all outside collaborators.
* **Workflow permissions:** *Read repository contents and packages permissions* (read-only
  `GITHUB_TOKEN`). Every workflow also declares minimal `permissions:` itself.
* **Allow GitHub Actions to create and approve pull requests:** enable it **only** if you use the gh-aw
  path with the default token. Its `safe_outputs` job opens the draft PR with `GITHUB_TOKEN`.
  * The setting also allows *approving*. Section 3 makes such approvals insufficient for merging,
    because the ruleset requires review from a Code Owner who is a human.
  * Alternatively, leave it disabled and give gh-aw a dedicated fine-grained token, `GH_AW_GITHUB_TOKEN`.

## 3. Branch ruleset (Settings → Rules → Rulesets → New branch ruleset)

* **Name:** `protect-main`. **Enforcement:** Active. **Target:** Include default branch.
* **Bypass list:** empty. Do not add admins or bots.
* Enable these rules:
  * **Restrict deletions** and **Block force pushes**.
  * **Require a pull request before merging:**
    * Required approvals: **1** or more.
    * **Dismiss stale pull request approvals when new commits are pushed.**
    * **Require review from Code Owners.** First edit `.github/CODEOWNERS` and replace `@OWNER`.
    * **Require approval of the most recent reviewable push.**
    * **Require conversation resolution before merging.**
  * **Require status checks to pass:**
    * Add **`CI gate`**, from workflow *CI*. It fails unless contract and frontend, backend on H2,
      backend on PostgreSQL, E2E on PostgreSQL, the gh-aw lock freshness check and (for agent PRs) the agent guardrails
      all succeed.
    * Enable **Require branches to be up to date before merging**.
  * Optionally, **Require linear history**.

Approval of the most recent push means that whoever pushed last cannot be the only approver. GitHub's
Copilot cloud agent controls add the following:

* Copilot cannot approve, merge, or mark its draft PR *Ready for review*.
* The developer who asked Copilot to do the work cannot approve that PR.
* A PR opened under Copilot's own app identity needs one additional approval when approvals are required.

See [Risks and mitigations](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/risks-and-mitigations).
With a single-maintainer repository you therefore need a second human reviewer.

## 4. Agent-specific settings

* **Labels:**
  * `agent-ready` is the trigger for the gh-aw path.
  * `agent-retry` retries a failed gh-aw attempt from its verified patch and errors. The workflow removes it at the
    end of every run (pass, fail or cancel), so it can be re-applied. gh-aw does not create labels; create it once.
  * `agent-generated` is applied to gh-aw PRs and enables the CI agent guardrails.
  * `story` is used by the issue template.

  ```bash
  gh label create agent-ready -c 0E8A16 -d "Story is complete; run the gh-aw implementer"
  gh label create agent-retry -c FBCA04 -d "Retry the failed gh-aw attempt from its patch and errors"
  gh label create agent-generated -c 5319E7 -d "Opened by an agent workflow"
  gh label create story -c C5DEF5
  ```

* **Who can trigger gh-aw:** `on.roles: [admin, maintainer]` in `implement-story.md`. Users with only
  write or triage access can add the label, but the workflow's activation check stops the run.
* **Copilot cloud agent:** see `docs/copilot-cloud-agent-demo.md`. Keep *Require approval for
  workflows on Copilot pull requests* at its default (approval required).

## What is enforced where

| Guarantee | Enforced by | Holds only if |
|---|---|---|
| Human approval before merge; no automated merge | Ruleset (section 3) | Ruleset active with an empty bypass list |
| CI green on H2 **and** PostgreSQL, including E2E, before merge | Ruleset required check `CI gate` | Same as above |
| gh-aw PR only after deterministic validation | `safe_outputs` `needs: validate` in the compiled lock file | Lock file is not edited by hand; CI fails if it is stale |
| Agents cannot change pipeline, gate, build, config or fixtures | `scripts/check-protected-paths.sh` in the gh-aw `validate` job and CI `Agent guardrails`, plus gh-aw `protected-files: blocked` | PR is identifiable as an agent PR (branch `copilot/`, author Copilot, or label `agent-generated`); Code Owner review covers the rest |
| Both agent paths get the same story rules | CI `node scripts/story-rules.cjs --check`: the `implement-story` custom agent copy equals `.github/shared/story-rules.md`, and the gh-aw prompt imports it exactly once | Checks text only; following the rules is not enforced. Both files are under protected `.github/` |
| No access to production data | No credentials or production hosts exist anywhere; database allowlists in config and the Maven enforcer | Nobody adds secrets or hosts. CODEOWNERS covers config |
