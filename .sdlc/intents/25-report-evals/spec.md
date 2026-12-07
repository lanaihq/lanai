# Spec — Report evals

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR1
and KR3 in [../../GOALS.md](../../GOALS.md). Builds on intents 13 (Law inventory) and 21 (closings). Terms: Estimate,
Cost line, Citation, Law version, Source fingerprint, Verified date, Reviewer, Closing Disclosure, Cash to close,
Accuracy ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Golden closings.** Every Closing Disclosure a Buyer shares (intent 21) becomes a case in
  `evals/closings/<id>.json`: the Estimate's inputs and the confirmed amounts, numbers only, id a random UUID, no
  date finer than the month, no zip finer than 3 digits. A case passes when each line is within its tolerance and Cash
  to close is within 2%.
- **R2 Independent recomputation.** `evals/recompute/` holds, per Cost line, a computation written by a second agent
  from the statute or rule text alone (the inventory's `source` URL), with no access to `calc.js`, its tests or its
  outputs. The eval runs both on the golden inputs; any difference over $1 opens a review item.
- **R3 Review items.** A disagreement is written to `evals/review/<costLine>-<date>.md` with both numbers, the law
  text link and the inputs, and opens a GitHub issue labelled `eval-disagreement`. It blocks a release until the
  Reviewer (register row 9) records which side is right and the losing side is fixed.
- **R4 Citation integrity.** Every number in a report on the golden inputs points to an inventory entry whose
  fingerprint is current (intent 13 R14). A stale or missing one fails.
- **R5 Property tests.** With `node:test` and a small generator (no dependency): a higher price never lowers doc
  stamps; a homestead exemption never raises tax; the order of Cost lines never changes the total; a later closing date
  never applies an older Law version; totals equal the sum of their lines to the cent.
- **R6 Value checks.** Weekly, from intent 21 and 23 data: share of Buyers who acted on a flagged line, lender refunds
  under TRID, Guide closes. Reported, not gating, in `evals/value.md`.
- **R7 Maintain.** When `accuracy-median-gap` (intent 21) breaches its band, `scripts/maintain.ts` writes a new
  `.sdlc/intents/<nn>-accuracy-<cost line>/intent.md` naming the worst lines, as AI-SDLC.md prescribes.
- **R8 Proven red.** The suite is trusted only after a seeded wrong rule (doc stamps at 0.60 instead of 0.70 per $100)
  makes it fail on R1, R2 and R5, recorded in the test.

## Design

`scripts/check-evals.ts` runs R1, R2, R4 and R5 and exits non-zero on any failure or open review item; CI runs it in
`ci:local` and on the release tag of intent 17. The second agent's code lives in `evals/recompute/` with a CODEOWNERS
line so the engine's author cannot change it in the same PR; `check:evals` fails when one PR touches both
`apps/florida-calculator/calc.js` and `evals/recompute/`.

Rejected: grading the engine with its own golden file (the engine grades itself). Rejected: an LLM judging reports
at run time (not deterministic, costs per run); the second agent writes deterministic code once, reviewed by a human.

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-evals.ts`, `"check:evals"`, `test/evals.test.ts` with the R8 seeded wrong rule.
   Proof: `npm run check:evals` fails (no suite).
2. **Property tests.** `evals/properties.test.js` (R5). Proof: `npm run check:evals`.
3. **Citation integrity.** Reads intent 13's inventory and the `sources` map (R4). Proof: same.
4. **Recomputation.** `evals/recompute/<costLine>.js` for doc stamps, note stamps, intangible tax and title premium
   first, each written by a subagent briefed only with the law URL; CODEOWNERS and the both-sides rule (R2, R3). Proof:
   same.
5. **Golden closings.** `scripts/closings-to-evals.ts` exports intent 21's rows into `evals/closings/` (R1). Proof:
   same, with fixture cases until real ones exist.
6. **Value and Maintain.** `evals/value.md` job, `scripts/maintain.ts` (R6, R7). Proof: `npx tsx --test
test/maintain.test.ts`.

## Checks

**Check:** `npm run check:evals`

Red on today's code: `check:evals` does not exist; step 1's test proves the seeded wrong rule fails it.

## Needs a human

- A Reviewer for disagreements: the Florida title agent or attorney who signs intent 13 (register row 9).
- Golden closings need real shared Closing Disclosures (intent 21).

## Open decisions

- **Tolerance per line.** Default: the TRID tolerance for that fee; 2% of Cash to close overall (the intent's default).
- **Who reviews disagreements.** Default: the intent 13 Reviewer; Ofri decides while none is named, and the item says
  so.
- **First recomputed lines.** Default: the four `math` lines with official worked examples, then the rest by KR1 order.

## Out of scope

Rewriting the engine; evaluating copy or tone; other states.
