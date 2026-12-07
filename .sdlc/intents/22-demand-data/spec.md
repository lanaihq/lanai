# Spec — Demand data

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR5
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md) rule 2 (counts, groups
of 10 or more). Builds on intents 15, 16 and 18. Terms: Estimate, Home, Buyer, Demand data
([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Dimensions.** Counts of saved Estimates by county, zip-3, price band ($100,000 steps), Home type, and Buyer
  origin (state, or country outside the US), per calendar month.
- **R2 Consent.** Only Estimates whose Buyer gave the `demand_data` purpose (intent 16) are counted.
- **R3 k ≥ 10.** A group is released only when it counts 10 or more distinct Buyers. Smaller groups are dropped, not
  rounded or merged, and the release lists how many were dropped.
- **R4 No differencing.** Two releases over the same month may not differ by one Buyer's rows in any group: a release
  is computed once per month and frozen; a later correction republishes the whole month.
- **R5 Release check.** `scripts/check-demand.ts` fails a release file that holds any group under 10, any field
  outside R1, or any id. CI runs it on every release before upload.
- **R6 Delivery.** Releases are served through the API (intent 18) as `GET /v1/demand?month=`, metered like other
  calls.
- **R7 Legal.** The de-identification standard and the product terms are **Needs professional sign-off** (register
  row 8).

## Design

A SQL view `lanai.demand_monthly` groups and applies `having count(distinct buyer_id) >= 10`; `scripts/demand.ts`
writes `demand/<yyyy-mm>.json` to storage, and `check:demand` re-reads that file, independently of the view, so a
mistake in the SQL still fails. Fixture tests feed 9 and 10 Buyers into one group.

Rejected: noise (differential privacy) for now: simple to explain k ≥ 10 first, noise when a customer needs finer
cells. Rejected: releasing raw rows to customers under contract (ADR 0003 forbids it).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-demand.ts`, `"check:demand"`, fixtures with groups of 9 and 10. Proof: `npm run
check:demand` fails on the 9 fixture.
2. **View.** `supabase/migrations/<date>_demand.sql` (R1–R3). Proof: `npm run check:auth`.
3. **Monthly release.** `scripts/demand.ts`, `.github/workflows/demand.yml` (R4, R5). Proof: `npm run check:demand`.
4. **API route.** `apps/api` route (R6). Proof: `npm run check:api`.

## Checks

**Check:** `npm test && npm run check:demand`

Red on today's code: no `check:demand`.

## Needs a human

- Attorney sign-off on the de-identification standard (register row 8) before the first release is sold.
- Price for demand data (hypothesis), decided by Ofri.

## Open decisions

- **k.** Default: 10, as ADR 0003 says.
- **Smallest geography.** Default: zip-3; zip-5 only when every cell passes k.
- **Price band.** Default: $100,000 steps.

## Out of scope

Verified-data trends (intent 23); dashboards; any per-Buyer export.
