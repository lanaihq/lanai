# Spec — Data refresh pipeline

**Status:** shipped. Approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); built 2026-12-07 on `sdlc/26-data-refresh-pipeline-build` · **Intent:** [intent.md](intent.md)

## Design

Extend the law checks that already exist; don't build a parallel pipeline. Laws are already covered by two jobs:
`scripts/verify.ts` runs nightly and opens one `rule-drift` issue per rule whose quoted phrase is gone from its
official page, and `scripts/watch.ts` runs weekly and opens a `law-watch` issue and a hash PR when a rule's page
changes. Both stay as they are, and they gain the `data-refresh` label and the five issue fields described below.

Two pieces are new:

1. **Non-statute data.** `scripts/refresh.ts` covers the published numbers the research collected that no statute
   holds. It reuses the law-sync shape ([03-law-sync spec](../03-law-sync/spec.md)): a pure
   `plan(sources, today, fetched)`, `main()` from `scripts/cli.ts`, the `--dry-run` fixture test, `dedupe()` from
   `scripts/lib.ts` and `apply()` from `scripts/gh.ts`.
2. **The Scout.** It works any issue labeled `data-refresh`, whether `verify.ts`, `watch.ts` or `refresh.ts` opened
   it.

- **Rejected:** a new job that also re-checks statutes. It duplicates `verify.ts` and `watch.ts`, which work and have
  tests.
- **Rejected:** starting the Scout on `issues: opened`. `trigger-guard` fails any workflow that holds the Claude
  token on an event an outsider can start, and a public issue is untrusted input to an agent.

### How the collected laws and data are verified

There are three layers, and each one catches what the one before it can't:

1. **Machine checks.** `verify.ts` (nightly) confirms each rule's quoted phrase is still on its official page.
   `watch.ts` (weekly) notices any edit to a rule's page. `refresh.ts` (new, weekly) notices a change to a published
   number. Each opens one issue with a `data-refresh` label, and the Scout turns that issue into a PR. Pages that a
   script can't read go to the quarterly `manual-check` issue (`watch.ts --manual`).
2. **Evals** ([intent 25](../25-report-evals/intent.md)). Golden closings, a second independent computation from the
   statute text, a check that each Citation is current, and property tests. These catch a rule that still matches its
   page but computes the wrong number.
3. **Human sign-off.** The law-inventory review in row 9 of
   [docs/legal/sign-offs.md](../../../docs/legal/sign-offs.md). Any Scout PR that changes a rule waits for a human.

### Data sources

`apps/florida-calculator/rules/sources.json` lists every non-statute Data source, and its schema check rejects an
entry that is missing a field. Each entry has: `id`, `url` (public), `citation` (the statute it applies, or the
publisher and page for market data), `asOf`, `rules` (ids of the rules that use it), `extract` (a regex with one
capture group, or `hash` for the whole page), `public: true`, and `cadence`.

The first sources are the ones the intent names. The law pages already in rules (HB 7031-E and ss. 718.111, 718.116)
stay with `verify.ts` and `watch.ts`. Their published values (the estoppel dollar amounts, the date a bill takes
effect) and the market data go in `sources.json`:

| id                   | url                                                 | Citation                                | extract                                                |
| -------------------- | --------------------------------------------------- | --------------------------------------- | ------------------------------------------------------ |
| `hb7031e-2026`       | `https://www.flsenate.gov/Session/Bill/2026E/7031E` | HB 7031-E (2026), ch. 196, F.S.         | the effective date and chapter-law number              |
| `estoppel-cap`       | s. 718.116, F.S., on `leg.state.fl.us`              | s. 718.116(8)(a)–(b), F.S.              | each dollar amount in (8)(a), plus any DBPR CPI notice |
| `citizens-pif`       | Citizens' published policies-in-force page          | s. 627.351(6), F.S.                     | the latest count and the date it is "as of"            |
| `condo-records-1021` | s. 718.111, F.S., on `leg.state.fl.us`              | s. 718.111(12)(g), F.S.; HB 1021 (2024) | the unit-count threshold for the website requirement   |
| `oir-cancellations`  | OIR's published cancellation and nonrenewal data    | s. 624.307, F.S.; OIR data page         | the latest rate per period                             |
| `stellar-vendor-fee` | Stellar MLS's published vendor fee page             | publisher page (market practice)        | the listed fee and its effective date                  |

The build step confirms each URL and regex against the live page and records them in the fixture. Version 1 accepts
only sources with `public: true`. A confidential source would need a keyed hash, because a plain hash of a small
number can be guessed. That needs its own spec, and until then the schema check rejects one.

### State

- **Git** keeps the accepted state: `apps/florida-calculator/rules/refresh-state.json` maps each source id to
  `{ sha256, value, checkedOn }`. `value` is there only because every source is public. A change is accepted when the
  PR that updates this file merges.
- **The private store** keeps the history: each run appends `{ source_id, fetched_on, sha256, value, run_url }` to
  `lanai.source_snapshots` (insert and select only). The current row is the one whose `sha256` is in git, so a merge is
  the acceptance and no second workflow is needed. Nothing is ever read back from the store into an issue.

### Refresh issue and dedup

A change opens an issue titled `Data refresh: <id> changed`, with these labels: `data-refresh`, `source:<id>`, and
`rule:<id>` for each rule that uses the source. The body has five required fields: **Source** (URL), **Citation**,
**Old → new** (the value, or the hash and the matched passage when `extract` is a hash), **Affected rules**, and
**Checked on**. It also links the run. `verify.ts` (`rule-drift`) and `watch.ts` (`law-watch`) issues add `data-refresh` and the same five fields.

Dedup extends `dedupe()`, which matches on its labels:

- An open issue with `data-refresh` and `source:<id>`, for the same new sha, is skipped.
- The same, for a different new sha (the source changed again): a comment with the new old → new, through a new
  `op: 'comment'`. No second issue.
- A closed issue doesn't match. The state in git only moves when a PR merges, so a change that was closed without a
  PR is opened again on the next run. That is deliberate: a rejected change is closed by a PR that records it.
- A source that can't be reached is skipped and listed in the step summary. After three runs it joins the quarterly
  `manual-check` issue (`planManual` in `watch.ts`).

### Scout

`.github/workflows/scout.yml` runs `on: schedule` (daily) and `workflow_dispatch` only. When `refresh.yml` or
`watch.yml` creates an issue, it starts the Scout right away with `gh workflow run scout.yml`. A `workflow_dispatch`
sent with `GITHUB_TOKEN` is the one kind of event that still starts a run.

Each run does two things:

1. **New work.** It picks the oldest open issue that has `data-refresh` and no `scout:working` label, and whose author
   is `github-actions[bot]`. It ignores issues anyone else opened. It labels the issue `scout:working`. Then
   `anthropics/claude-code-action`, pinned by SHA, opens a PR from `scout/<source-id>` with `Closes #n`. The PR
   updates `refresh-state.json`, plus any rule the issue names, with its Citation. It pushes with the Claude App token,
   not `GITHUB_TOKEN`, so CI runs on the PR.
2. **Open PRs.** For each open `scout/*` PR, it reads `pr-blockers`-style status. It fixes failing checks and answers
   or fixes review threads, and leaves a thread open when it needs a human.

A PR that only changes `refresh-state.json` gets `gh pr merge --auto --squash`. A PR that changes a rule file gets
`needs-human`, and the Scout never merges it. The Scout job has no database secret, so it can't leak what it can't
read.

### Guard: nothing confidential in public issues or logs

1. **An allowlist builds the text.** Issue bodies, comments and PR bodies are built only from source fields in
   `sources.json`, the fetched public value, hashes, rule ids and dates. No code path puts a row from the store into
   them.
2. **`assertPublic(text)`** sits in `gh.ts` and runs before every `gh issue create`, `gh issue comment`, `gh pr create`
   and `console.log` of an action. It throws on a `postgres://` or `postgresql://` URL, a JWT (`eyJ…`), an email
   address, a Supabase key (`sb_secret_`, `service_role`), or any value of an environment variable whose name ends in
   `_URL`, `_KEY` or `_TOKEN`.
3. **The logs stay quiet.** `refresh.yml` runs `::add-mask::` on the connection string. `psql` runs with `-qAt`, and
   its output is captured, never echoed. On an error, the job prints the source id and a fixed message, never stderr.
4. **The workflows are scoped.** `refresh.yml` has `permissions: contents: read, issues: write, actions: write`. The
   database secret is set only on the one step that writes to it.

### Secrets (Ofri creates them; this spec doesn't)

| Secret                    | Used by       | What                                                                                                       |
| ------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `LANAI_REFRESH_DB_URL`    | `refresh.yml` | A Postgres connection string for a role that can only insert into and select from `lanai.source_snapshots` |
| `CLAUDE_CODE_OAUTH_TOKEN` | `scout.yml`   | Already named by `claude-code-review.yml`; also needs the Claude GitHub App installed                      |

None of the first sources needs an API key. `psql` comes preinstalled on `ubuntu-latest`, so the apps gain no
dependency. Creating the `lanai.source_snapshots` table and its role is a migration that Ofri runs. The SQL goes in
the PR for step 5, without data.

## Steps

Each step lists the files it touches and the command that proves it done. That command fails before the step.

1. **Check first, red.** Add `test/fixtures/refresh.json`, with a changed source, an unchanged one, a source with an
   open issue (skip), a source with an open issue and a new sha (comment), and a non-public source whose value is the
   canary `CANARY-CONFIDENTIAL-7f3a`. Add `check:data-refresh` to `package.json` and `ci:local`. The fixture's
   `expect` lists the right actions, and the check fails if the canary appears anywhere in the output.
   Files: `test/fixtures/refresh.json`, `package.json`. Proof: `npm run check:data-refresh` exits 1, because there is
   no `scripts/refresh.ts` yet.
2. **Plan and dedup.** Write `scripts/refresh.ts` (`plan`), add `op: 'comment'` to `dedupe()` and `summary()`, and
   reject non-public sources. First build the body by copying every source field, and show the canary turns the check
   red. Then switch to the allowlist. Files: `scripts/refresh.ts`, `scripts/lib.ts`, `scripts/refresh.test.ts`. Proof:
   `npm run check:data-refresh && npm test` passes, and it was red with the copy-everything body.
3. **The guard.** Add `assertPublic` in `scripts/gh.ts`, called from `apply()`. Test it with a seeded
   `postgres://u:p@h/db` and a seeded env value. Files: `scripts/gh.ts`, `scripts/gh.test.ts`. Proof:
   `npm test -- scripts/gh.test.ts`, red before `assertPublic` exists.
4. **Sources.** Add `rules/sources.json` with the six sources above, a schema in `rules/schema.json` that
   `check:practices` enforces, and `refresh-state.json` with baselines. Files: those three, plus
   `scripts/check-practices.ts`. Proof: `npm run check:practices`, red on a source with no `citation`.
5. **Workflow.** Add `.github/workflows/refresh.yml`, scheduled weekly at a different minute from `watch.yml`. It runs
   `node scripts/refresh.ts`, inserts the snapshots through `psql`, and dispatches `scout.yml` when it opened an issue.
   It no-ops green until `LANAI_REFRESH_DB_URL` exists, as `claude-code-review.yml` does for its token. Also add the
   migration SQL. Files: `refresh.yml`, `supabase/migrations/<date>_source_snapshots.sql`. Proof: `actionlint` passes,
   and `trigger-guard` passes.
6. **`verify.ts` and `watch.ts` join.** Their issues get the `data-refresh` label, the five fields, and the Scout dispatch. Files:
   `scripts/verify.ts`, `scripts/watch.ts`, `test/fixtures/verify.json`, `test/fixtures/watch.json`, `.github/workflows/verify.yml`, `.github/workflows/watch.yml`. Proof: `npm run check:law-sync`,
   red until the fixture's `expect` gains the new label.
7. **Scout.** Add `.github/workflows/scout.yml`, with the two passes above, the author filter, and the auto-merge
   rule. Files: `scout.yml`, plus a `trigger-guard`-style assertion in `check-practices.ts` that `scout.yml` has only
   `schedule` and `workflow_dispatch`. Proof: `npm run check:practices`, red on a copy of `scout.yml` with `issues:`
   added.

## Checks

- `npm run check:data-refresh` (fixture dry run plus canary) runs in `ci:local`, so it runs before every push and in
  CI. Step 1 proves it red today: the script doesn't exist. Step 2 proves it red again on a body that leaks the
  canary.
- `scripts/gh.test.ts` fails if `assertPublic` stops catching a connection string or a secret's value.
- `check:practices` fails if a Data source has no Citation, if a source isn't public, or if `scout.yml` listens to an
  outsider's event.
- `trigger-guard` in `claude-code-review.yml` is unchanged and still covers `scout.yml`.

## Open decisions (default taken unless Ofri says otherwise)

- **Auto-merge for hash-only PRs.** Default: yes, after CI and the Claude review pass. A rule change always waits for
  a human.
- **Cadence.** Default: weekly for every source, and daily for `citizens-pif` once Citizens' publishing schedule
  is confirmed.
- **History store.** Default: the existing private `lanai` schema, append-only. The alternative is a plain JSON file
  in a private repo, which needs no secret but loses SQL.
- **The Scout's model and budget.** Default: Sonnet with `--max-turns 50`, as the review workflow uses, on the
  subscription credit and never on overage.

## Out of scope

Paid or licensed data feeds, confidential sources (they need a keyed hash first), and any automatic edit to a rule's
math: the Scout proposes it and a human merges it.
