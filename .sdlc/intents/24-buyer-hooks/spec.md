# Spec — Buyer hooks

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR2,
KR4 and KR6 in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md) (no
trackers). Terms: Buyer, Estimate, Confirmed Estimate, Citation ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Interviews first.** Five Buyers in the middle of a Florida purchase are interviewed before any hook is built.
  Each interview is one row in `learnings.md`'s Interviews table: date, how found, which hook they would use, what
  they used instead, what they would upload. No names or contact details.
- **R2 Explainer page.** Each hook ships first as one page on lanai.homes that explains it with a worked example and
  its Citations, and one call to action into the calculator.
- **R3 Measured window.** Each page is measured for 28 days with first-party counts that carry no identity (the
  intent 16 counter, after its sign-off): page views, calculator starts from the page, Confirmed Estimates (KR2) and
  sign-ins (KR4).
- **R4 Build rule.** A hook is built past its page only when it beats the plain calculator page on Confirmed Estimates
  or sign-ins per visit over the same window. Otherwise it stays a page or is removed.
- **R5 Learnings.** `learnings.md`'s Hooks table has one row per hook: hook, page, window, metric, result, decision
  (`build`, `keep page`, `drop`).
- **R6 Order.** Pages in the intent's order: tax after purchase, Loan Estimate audit, Closing Disclosure tolerance,
  condo risk, insurability, homestead portability, year-one reminders.
- **R7 No listing scraping.** The tax-after-purchase hook takes an address the Buyer types and reads public records
  (intent 14); it does not fetch listing links.

## Design

No new engine: each page reuses `calc.js` and the rules with a fixed example. `scripts/check-buyer-hooks.ts` parses
`learnings.md` and fails when there are fewer than five interview rows, when a hook row lacks metric, result or
decision, when a decision is `build` without a result that beats the baseline, or when a hook page exists without a
row.

Rejected: building all seven hooks (most will not move a KR). Rejected: third-party analytics (ADR 0003).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-buyer-hooks.ts`, `"check:buyer-hooks"`, empty `learnings.md` tables. Proof: `npm
run check:buyer-hooks` fails (no interviews).
2. **Interviews.** Five rows (R1). Proof: the interview part of the check passes.
3. **Pages.** One explainer per hook in R6 order, each with a learnings row (R2, R5). Proof: `npm run check:site &&
npm run check:buyer-hooks`.
4. **Windows close.** Results and decisions (R3, R4). Proof: `npm run check:buyer-hooks`.

## Checks

**Check:** `npm run check:buyer-hooks`

Red on today's code: no `learnings.md`, no check.

## Needs a human

- Five Buyer interviews: Ofri finds and talks to them; the agent prepares the script and records the rows.
- The intent 16 counter's sign-off before any window is measured.

## Open decisions

- **Where to find the Buyers.** Default: Guides first, then relocation groups.
- **Listing links.** Default: the Buyer types the address; we read public records (R7).
- **Window.** Default: 28 days per page.

## Out of scope

Building a hook past its page before R4; paid acquisition; relocator and city pages (KR6 work elsewhere).
