# H2 locally, PostgreSQL in dev/test

H2 makes `local` start instantly with no infrastructure. **H2 passing is not evidence of PostgreSQL
compatibility**, so the same API scenario suite runs against a real PostgreSQL database in CI, in the
gh-aw `validate` job and in Copilot cloud agent sessions on Actions.

## How equivalence is proven

The scenario suite, `ApiScenarios`, runs twice:

* `ApiOnH2IT`, using the `verify-h2` profile on H2;
* `ApiOnPostgresIT`, using the `test` profile on PostgreSQL.

Both load the same `synthetic-test-v1` fixture SQL.

Both runs must match **one shared golden file**, `backend/src/test/resources/golden/synthetic-test-v1.json`.
It contains:

* a SHA-256 digest of the canonicalised fixture rows, read back from the database, so it covers types,
  scale and text;
* the full status and body of every request in `GOLDEN_REQUESTS`, which covers sorting, filters,
  errors and detail.

So a difference between the engines fails the build on whichever engine differs. Regenerate the file
with `./mvnw verify -Derd.golden.update=true` and review the diff.

## Relevant differences and how this repo handles them

| Area | H2 (even in `MODE=PostgreSQL`) | PostgreSQL | Handling |
|---|---|---|---|
| Text ordering and collation | Java `String` order (case-sensitive, code point) | Locale collation (for example `en_US.UTF-8` puts `delta` next to `Delta`) | Sort in Java; the fixtures include `delta Quarry Labs` and `Delta Quarry Partners` |
| Compatibility mode | Emulates a subset of syntax | Native | Plain portable SQL only; PostgreSQL is tested for real |
| Identifier case | Upper-case unless `DATABASE_TO_LOWER=TRUE` | Lower-case | `DATABASE_TO_LOWER=TRUE`, lower-case identifiers |
| `NULL` ordering | Nulls first by default | Nulls last ascending | `DEFAULT_NULL_ORDERING=HIGH`; no nullable sort keys |
| NUMERIC scale and rounding | Some casts and division differ | Exact | `NUMERIC(12,2)` with `BigDecimal` and `setScale(2, UNNECESSARY)`; rounding is in Java |
| `ILIKE`, regex functions, `ON CONFLICT` upsert | Partial or different | Full | Not used |
| Transactional DDL | Limited | Fully transactional | Small, forward-only migrations |
| Timestamps and time zones | Different defaults for `TIMESTAMP WITH TIME ZONE` | Converted to UTC | Only `DATE` is used |
| Identity and sequences | Different syntax corners | `GENERATED ... AS IDENTITY` | Natural key (`ticker`) |
| Error codes and messages | H2 codes | SQLSTATE | The API never exposes database errors (`INTERNAL_ERROR`) |
| Concurrency and locking | MVStore | MVCC with real isolation levels | Read-only API; not exercised |

## Running PostgreSQL locally

With Docker:

```bash
eval "$(scripts/start-test-postgres.sh)"      # 127.0.0.1:5432, tmpfs, random password; exports ERD_TEST_DB_*
cd backend && ./mvnw verify -Ppostgres
```

CI, the gh-aw `validate` job and Copilot setup steps use the same script, so no database password is
stored in the repository. Docker Compose (`postgres-test` on port 5434) reads its password from the
git-ignored `.env` file; see the README.

Without Docker, use any disposable local PostgreSQL 17 with a database named `equity_test`. This
repository was verified that way, with Homebrew `postgresql@17` on port 55432.
