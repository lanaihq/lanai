# Intent — Data refresh pipeline

**Status:** approved · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR1, KR3 and KR5 in [../../GOALS.md](../../GOALS.md).

## What is wanted

Data is what Lanai sells, so it can't go stale without anyone noticing. A scheduled job watches each Data source, and
every change ends in a reviewed pull request:

1. **Refresh.** A scheduled GitHub Actions job fetches each Data source and compares it with the stored snapshot. It
   appends each new snapshot to the private store, using repo secrets that Ofri sets.
2. **Refresh issue.** A changed value opens one GitHub issue with everything a reviewer needs: the source, its
   Citation, the old and new value, the rules that cite it, and the date it was checked. A source changes only one
   issue at a time: a second change comments on the issue that is already open.
3. **Scout.** An agent turns an open Refresh issue into a pull request and works it until it merges: it fixes failing
   checks and answers review threads. A pull request that changes a rule still waits for a human.

The first sources are the ones the market research ranked highest: the HB 7031-E tax-estimate rules, the estoppel
certificate fee cap in s. 718.116(8), F.S., Citizens policies in force (s. 627.351(6), F.S.), the condo records rules
from HB 1021 (2024) in s. 718.111(12), F.S., and every statute page a calculator rule cites. Statute text is
already checked by `scripts/verify.ts` (nightly, quoted phrase) and `scripts/watch.ts` (weekly, page hash). This
intent extends them rather than duplicating them: their issues get the same fields and go to the same Scout. What is new
is non-statute data with a source and an as-of date (published counts, fees, rates) and the Scout.

## Why now

A Florida law or market number can change in the middle of a closing season: HB 7031-E was passed in a special
session, and the estoppel cap is adjusted every five years. Today `watch.ts` notices that a page changed, but no step
turns that into a fix, and no data that isn't a statute is watched at all. A stale number misses the KR3 band and
undercuts what the MCP and API sell (KR5). Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers, Guides, and MCP and API customers; the rule files, `scripts/watch.ts`, GitHub Actions, and the private data
store. Terms: [GLOSSARY.md](../../../GLOSSARY.md) (Data source, Refresh issue, Scout, Citation).

## Constraints

The lanai repo is public, so a Refresh issue, a pull request and an Actions log may carry only public facts: a public
URL, a Citation, a published value, a date, a hash. Nothing read back from the private store is allowed in them.
Every rule cites its law, and no job edits a rule without review. Prices are (hypothesis). Secrets and paid accounts
are Ofri's to create; the spec only lists them. The Scout never runs on an event an outsider can start (the
`trigger-guard` job in `claude-code-review.yml`).

## Success criteria

- `npm run check:data-refresh` exits non-zero when a planned issue is missing a required field, when two issues are
  planned for one source, or when a seeded confidential canary reaches an issue, a PR or stdout. It is proven red
  before the fix.
- A change to a source on the list opens exactly one Refresh issue in a dry run, and the Scout's PR for it closes the
  issue.

## Open questions

- Whether a PR that only records a new hash may auto-merge, or every PR waits for Ofri (the spec defaults to
  auto-merge).
- Which paid or licensed feeds come next, and whether their terms allow storing a history.
