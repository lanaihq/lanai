# Spec — Law sync GitHub Actions

## Requirements

- **R1** `scripts/verify.ts`, `scripts/calendar.ts`, `scripts/watch.ts`, each with `--dry-run` that reads
  `test/fixtures/` and prints JSON of the issues/PRs it would open.
- **R2** Workflows call them with `gh` using `GITHUB_TOKEN`; issues deduped by a `rule:<id>` label.
- **R3** `calendar.ts --check` exits 1 if any rule passes an `effective` or `sunset` date without a matching rules
  change.
- **R4** Tests cover: drift found, no drift, 30-day warning, day-of PR, hash change, dedupe.

## Design

Each script exports a pure function `plan(rules, today, fetched)` returning actions; the CLI wrapper does I/O. Tests
call `plan` directly.

## Verification

**Check:** `npm test && npm run check:law-sync`

## Rejected alternatives

Auto-editing rules on a detected change: a wrong number would ship without review.

## Out of scope

Paid legal data feeds.
