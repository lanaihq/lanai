# Intent — Port the Florida engine

**Status:** approved · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

`apps/florida-calculator/` holds the engine (`calc.js`), the cited rules split by authority
(`rules/florida-statutes.json`, `florida-counties.json`, `agencies.json`, `schema.json`), the phrase checker and the
tests from ofri-peretz/florida-mortgage-calculator, relicensed under the Lanai Commercial License. The page computes a
full monthly and closing-cost estimate in the browser with no build step.

## Why now

Everything else (explanations, gate, law sync) reads from this engine.

## Affected users and systems

Buyers using the calculator. The old repo, archived with a pointer once this ships.

## Constraints

- Static HTML and JS, zero runtime dependencies.
- Expired rules are never deleted; the date that matters decides (design.md section 2).
- Agency values not yet verified carry `usedInMath: false`. The 15% reserve move for 2027-01 stays out of the math.

## Success criteria

All ported tests pass, every rule validates against `schema.json`, and a golden scenario matches the old engine to the
cent.

## Open questions

None.
