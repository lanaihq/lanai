# Spec — Verified data

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR3
and KR5 in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md). Builds on
intents 15, 16, 21 and 22. Terms: Buyer, Home, Estimate, Loan Estimate, Closing Disclosure, Demand data
([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Source on every field.** Every stored input carries `source`: `typed`, `document`, `public_record` or
  `follow_up`, plus the document type or record URL. A database constraint rejects a row without it, and the check
  proves the constraint exists.
- **R2 Documents.** The intent 21 parser also reads a Loan Estimate (12 CFR 1026.37). Only confirmed numbers leave the
  device; the R4 test of intent 21 covers both forms.
- **R3 Insurance quotes.** Homeowners, wind and flood premiums with roof age, year built and zip, typed by the Buyer.
  Which fields ship is decided by the five-Buyer test (R8).
- **R4 Public records.** Parcel, last sale and millage from the county property appraiser (ch. 119, F.S.) through
  intent 14's indexes fill the Home and flag a typed value that differs by more than 10%.
- **R5 Range checks.** Every numeric input has a range from its law or from public data (rate 0–15%, premium above 0
  and under 10% of price, and so on) in one table; out-of-range values are flagged and stored with `flag: true`, never
  silently dropped.
- **R6 Follow-ups.** With the `follow_up` consent, an email at 30, 90 and 180 days asks "did you buy, and what did you
  pay?", and one a year later asks for the first tax bill after the Save Our Homes reset (s. 193.155, F.S.). Email
  only; texts wait for TCPA sign-off.
- **R7 Trends.** Trends weight `document` and `public_record` fields over `typed`, and are released through the MCP
  and API only for groups of 10 or more Buyers, through intent 22's release check.
- **R8 Five Buyers first.** Before R3 is built, five Buyers try a paper or clickable version; the fields they will
  enter are recorded in `.sdlc/intents/23-verified-data/learnings.md`.
- **R9 Legal.** GLBA duties for parsed loan documents (register row 6) and follow-up consent wording under TCPA and
  CAN-SPAM (register row 5) are **Needs professional sign-off**.

## Design

One `field_values` table (estimate id, field, value, source, source_ref, flag) instead of a column per field, so R1 is
one `not null` constraint and one check. `scripts/check-provenance.ts` reads the migration and the live local schema,
inserts a row without source and expects a failure, runs the range table against fixtures, and runs intent 22's
release check on a trend fixture with a group of 9.

Rejected: trusting typed values equally (the point of the intent is the stronger source). Rejected: server-side
document parsing (intent 21's reason).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-provenance.ts`, `"check:provenance"`. Proof: `npm run check:provenance` fails.
2. **Table and constraint.** `supabase/migrations/<date>_field_values.sql` (R1). Proof: same.
3. **Ranges.** `apps/florida-calculator/ranges.js` and tests (R5). Proof: `npm test`.
4. **Loan Estimate and public records.** (R2, R4). Proof: `npm test && npm run check:accuracy`.
5. **Five-Buyer test**, then insurance fields (R8, R3). Proof: `learnings.md` has five rows.
6. **Follow-ups and trends.** Scheduled job and trend view (R6, R7). Proof: `npm run check:provenance && npm run
check:demand`.

## Checks

**Check:** `npm test && npm run check:provenance`

Red on today's code: no `field_values`, no `check:provenance`.

## Needs a human

- Attorney sign-off on GLBA (register row 6) and on follow-up consent wording (register row 5).
- Five Buyers in a Florida purchase for the R8 test.

## Open decisions

- **Follow-up channel.** Default: email only until TCPA sign-off.
- **Flag threshold against public records.** Default: 10%.
- **Trend weighting.** Default: document and public record 1.0, typed 0.5, flagged 0.

## Out of scope

Buying third-party data; insurer integrations; selling individual rows (ADR 0003 forbids it).
