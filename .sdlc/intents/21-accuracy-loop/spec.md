# Spec — Accuracy loop

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR3
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md) rule 3 (calibration, never
resold). Builds on intents 15 (accounts) and 16 (consent). Terms: Buyer, Estimate, Closing Disclosure, Cash to close,
Cost line, Rule, Accuracy, Loan Estimate ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Read in the browser.** A signed-in Buyer picks their Closing Disclosure PDF; the page extracts the numbers in
  the browser (pdf.js, vendored and pinned like Interlace) and shows them for the Buyer to confirm or correct. The file
  never leaves the device.
- **R2 Fields.** From the CFPB form's fixed layout (12 CFR 1026.38): closing date, loan amount, interest rate, sale
  price, Section A–H fee lines with amounts, Cash to close, and the property's county and zip. No names, addresses,
  loan numbers or signatures are read.
- **R3 Only numbers stored.** The confirmed numbers go to a `closings` table (schema `lanai`, RLS on, owner plus a
  service role for the aggregate), linked to the Buyer's saved Estimate for that Home, after the
  `closing_disclosure` consent (intent 16).
- **R4 Compare.** For each matched Cost line: Estimate, Closing Disclosure, gap in dollars and percent. The Buyer sees
  the comparison at once; lines we did not estimate are listed as "not in our Estimate".
- **R5 Miss → issue.** A Cost line whose gap is over its tolerance (TRID tolerance for that fee, else 10%) on three or
  more closings in one county opens one GitHub issue labelled `rule:<id>`, with the gaps and no Buyer data. Fixing it
  is a normal rules PR with a golden test (intent 13).
- **R6 KR3 metric.** `scripts/accuracy.ts` computes the median absolute gap of Cash to close over all closings,
  weekly, and writes it to `control-bands.json`'s `accuracy-median-gap` band (`max: 0.02`). A breach writes a new
  `intent.md` (Maintain).
- **R7 Retention.** Closing numbers are kept 3 years, then deleted by a scheduled job; the Buyer can delete theirs at
  any time (intent 15 R4).
- **R8 Legal.** Whether in-browser parsing with numbers-only upload brings GLBA duties is register row 6; the upload
  screen's wording is **Needs professional sign-off** (register rows 3 and 6).

## Design

`apps/florida-calculator/closing.js` reads the PDF's text layer by position (the Closing Disclosure is a fixed federal
form), maps labels to Cost line keys with one table, and posts confirmed numbers only. `scripts/check-accuracy.ts`
proves the privacy promise: it loads the page in Playwright with a fixture Closing Disclosure, records every request,
and fails if any request body holds the PDF's bytes or a string from its name or address fields. It also parses three
fixture forms and fails on a wrong field.

Rejected: server-side OCR (the file would leave the device, and GLBA duties surely follow). Rejected: asking the Buyer
to type every line (few would finish, and typing errors are the noise we want to remove).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-accuracy.ts`, `"check:accuracy"`, fixtures `test/fixtures/cd/*.pdf` made from the
   CFPB's blank sample form with invented numbers (no real Buyer's form). Proof: `npm run check:accuracy` fails.
2. **Parser.** `closing.js` and `test/closing.test.js` for the three fixtures (R1, R2). Proof: `npm test`.
3. **Confirm and store.** Confirmation screen, `supabase/migrations/<date>_closings.sql` with RLS (R3, R7). Proof:
   `npm run check:accuracy && npm run check:auth`.
4. **Compare.** The comparison view (R4). Proof: `npm test && npm run check:flow`.
5. **Issues and metric.** `scripts/accuracy.ts`, weekly `.github/workflows/accuracy.yml`, the band (R5, R6). Proof:
   `npx tsx --test test/accuracy.test.ts`.

## Checks

**Check:** `npm test && npm run check:accuracy`

Red on today's code: no parser, no `check:accuracy`.

## Needs a human

- Privacy sign-off: register rows 3 and 6 before the upload screen goes live.
- Thirty or more real closings for KR3: Ofri and Guides ask Buyers to share; the agent cannot produce them.

## Open decisions

- **Retention.** Default: 3 years for numbers, never the file (the intent's open question).
- **Tolerance.** Default: the TRID tolerance per fee (0% for lender and transfer-tax lines, 10% aggregate for the
  others), and 2% of Cash to close overall, as intent 25 uses.
- **Loan Estimates too.** Default: Closing Disclosure only here; intent 23 adds the Loan Estimate with the same parser.

## Out of scope

Loan Estimate parsing and insurance quotes (intent 23); the eval suite (intent 25); paying Buyers for uploads.
