# Spec — Port the Florida engine

## Requirements

- **R1** Copy `calc.js`, `verify.js`, `test.js`, `calendar.js`, `index.html` into `apps/florida-calculator/`; drop `ee/`
  until 05.
- **R2** Split `rules/florida.json` into the three authority files; add `supersedes`, `watch`, `explain` (empty allowed
  until 04) to the schema.
- **R3** Add the agency table of design.md section 2 to `agencies.json`, each with `source`, `effective`, `usedInMath`.
- **R4** `test.js` validates every rule against `schema.json` (stdlib validator, no ajv) and compares three golden
  scenarios (Miami-Dade condo, Broward single-family, Orange investment) to the old engine's output.

## Design

Rules load through one `loadRules(date)` that merges the three files and filters by status and date. Golden outputs are
generated once from the old repo at its last commit and stored in `test/golden.json`.

## Verification

**Check:** `npm test`

## Rejected alternatives

Keeping one rules file: law sync needs one owner per authority, and diffs stay readable.

## Out of scope

Explanations (04), sign-in (05).
