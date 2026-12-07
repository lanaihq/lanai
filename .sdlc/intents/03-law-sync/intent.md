# Intent — Law sync GitHub Actions

**Status:** shipped · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

Scheduled workflows keep every rule current without a person remembering to look: `verify.yml` (nightly phrase check,
one `rule-drift` issue per rule), `calendar.yml` (daily; an issue 30 days before an `effective` or `sunset` date and a
PR on the day), `watch.yml` (daily page-hash diff, weekly until 2026-12-06, into `rules/watch-hashes.json`, `law-watch` issues), and a quarterly
issue for each manual rule.

## Why now

Florida condo law (ch. 718) and agency guides change several times a year. A stale number is the product's main risk.

## Affected users and systems

GitHub issues and PRs on lanaihq/lanai. No job edits a value in the math; a person merges.

## Constraints

Reporting only (AI-SDLC rule 3). Stdlib `fetch`, no scraping libraries. Dedupe issues by rule id.

## Success criteria

Each job runs locally in `--dry-run` mode against fixtures and prints the issues it would open.

## Open questions

None.
