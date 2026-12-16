# Analyst minimum-upside filter and upside sort

> **Ready to file.** Copy everything below the line into a new GitHub issue titled
> **"Analyst: filter and sort coverage by minimum upside"**. It is intentionally **not implemented**
> in this repository so it can be implemented live, either by the gh-aw workflow (add the
> `agent-ready` label) or by GitHub Copilot cloud agent (assign the issue to Copilot). Use only one
> path per issue. All values below come from the synthetic `synthetic-test-v1` dataset.

---

## User story

As an **equity analyst**, I want to **see each company's upside to target price and show only companies
with at least a minimum upside, sorted by upside**, so that I can focus on the most attractive ideas.

## Definitions (normative)

* **Upside %** = `(targetPrice − price) / price × 100`, computed with exact decimal arithmetic (no
  binary floating point), then rounded **half-up to 2 decimals**. It is exposed as a string like the
  other monetary fields: `"19.95"`, `"0.00"`, `"-18.48"` (never `"-0.00"`).
* Filtering and sorting use this **rounded** value, so what the analyst sees is exactly what is
  filtered and sorted.

## Scope

1. **Contract first** (`api/openapi.yaml`), with examples and error examples:
   * `CompanySummary` and `CompanyDetail` gain required `upsidePercent` (string, pattern
     `^-?(0|[1-9][0-9]*)\.[0-9]{2}$`).
   * `GET /api/v1/companies` gains optional `minUpside`: decimal string matching
     `^-?(0|[1-9][0-9]{0,3})(\.[0-9]{1,2})?$`, inclusive range `-100` to `1000`. Companies with
     `upsidePercent >= minUpside` are returned. It combines with `sector` and `rating` using AND.
   * `SortKey` gains `upside` and `-upside`. Ties are broken by `ticker` ascending, as for every key.
   * The response `filters` object echoes `minUpside` (normalised to 2 decimals, e.g. `"5.00"`) or `null`.
2. **Backend**: identical results on H2 and PostgreSQL. Do not change existing migrations or fixtures.
3. **Frontend**: an "Upside %" column, a "Min upside %" input (validated with a clear message before
   calling the API; API problem messages are also shown), and the two new sort options.

## Acceptance criteria (TEST dataset; each must have an automated test)

| # | Request | Expected |
|---|---------|----------|
| 1 | `GET /api/v1/companies/AURX` | `upsidePercent: "19.95"` |
| 2 | `GET /api/v1/companies/FNXA` (very large prices) | `"15.00"`, no overflow or exponent notation |
| 3 | `GET /api/v1/companies?minUpside=5` | 8 items, by ticker: AURX, DLTB, FNXA, GLWS, HRBR, KLVN, LMWL, MOSS |
| 4 | `GET /api/v1/companies?minUpside=5&sort=-upside` | GLWS (100.00), LMWL (30.00), KLVN (25.01), DLTB (20.00), AURX (19.95), FNXA (15.00), MOSS (9.99), HRBR (5.00) |
| 5 | Boundary: `minUpside=5` vs `5.00` vs `4.99` | HRBR (exact 5.0040 → "5.00") is included for all three; IVRY (exact 4.9879 → "4.99") is included only for `4.99` |
| 6 | `GET /api/v1/companies?minUpside=4.99&sector=Financials` | DLTB, HRBR, IVRY |
| 7 | `GET /api/v1/companies?minUpside=0&rating=SELL` | `200` with `items: []`, `count: 0` (CRSK −18.48, JADE −0.08) |
| 8 | `GET /api/v1/companies?minUpside=-0.08&rating=SELL` | JADE only |
| 9 | `GET /api/v1/companies?minUpside=0` | includes DLTA (`"0.00"`, price = target), excludes JADE |
| 10 | `GET /api/v1/companies?sort=upside` | starts CRSK (−18.48), JADE (−0.08), DLTA (0.00), EMBR (3.33), BLMD (4.39), IVRY (4.99), HRBR (5.00) |
| 11 | `minUpside=100` / `minUpside=100.01` | GLWS only / empty list |
| 12 | Invalid `minUpside`: `` (empty), `abc`, `5.123`, `1e2`, `+5`, ` 5`, `-100.01`, `1000.01`, repeated parameter | `400 application/problem+json`, `code: INVALID_PARAMETER`, an `errors[]` entry with `parameter: "minUpside"`; other invalid parameters are still reported in the same response |
| 13 | Existing behaviour | All existing scenarios still pass on H2 **and** PostgreSQL; the cross-engine golden file is regenerated and reviewed, with both engines matching it |
| 14 | UI | Upside column shows `-18.48` with a minus sign; entering `abc` shows a validation message without calling the API; an empty result shows the existing "no companies match" state |
| 15 | E2E evidence | New Playwright specs in `frontend/e2e/` cover rows 4, 5 and 14 in the UI (TEST dataset on PostgreSQL) and pass in CI (`E2E (PostgreSQL)`, part of `CI gate`). Use `capture(...)` for `upside-sorted-desc` and `upside-invalid-input` and follow the PR evidence requirements below. |

**PR evidence (use the path that ran):**

* **Copilot cloud agent:** After Playwright passes on the changed code, use the built-in browser to
  capture the new states and embed the images in the PR description as **Agent browser screenshots**.
  Summarize the test results. These images are separate from CI's deterministic E2E artifact.
* **gh-aw:** The draft PR description links the `e2e-screenshots` artifact from the passing deterministic
  validation run. A missing or stale link is not evidence.

Before approving either path, open the artifact in the passing CI run for the current PR head (linked
in the E2E job summary) and verify that it contains the named new states.

## Out of scope

Authentication, persistence of user preferences, new fixtures or schema changes, currency conversion.

## Notes for the implementer

* Follow the shared story rules (`.github/shared/story-rules.md`; the `implement-story` custom agent and
  the gh-aw prompt both include them): change the contract first, regenerate frontend types, then implement.
* Prefer computing upside in Java with `BigDecimal` (like the existing sorting) so H2 and PostgreSQL
  cannot diverge on rounding.
