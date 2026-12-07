# Spec — Estimate for a specific Home

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR2
in [../../GOALS.md](../../GOALS.md). Builds on intent 13's Law inventory. Terms: Home, Estimate, Confirmed Estimate,
Cost line, Citation, Property appraiser, Just value, Assessed value, Taxable value, Millage, Homestead exemption,
Non-ad valorem assessment, HOA, Condominium association ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Home lookup.** The calculator's first question accepts a parcel id or a street address in a supported county.
  A match fills the Home: county, city, Just value, Assessed value, current exemptions, millage, Non-ad valorem
  assessments, use code (single-family, condo, townhouse) and year built.
- **R2 Public records only.** Data comes from the county Property appraiser's published parcel file or open data
  service (public records under ch. 119, F.S.) and the DOR millage table. No MLS, no portal scraping, no listing
  links (intent 24 keeps the Buyer typing the address).
- **R3 Snapshot, not live calls.** A weekly GitHub Action downloads each supported county's parcel file and writes
  a compact per-county index (`data/parcels/<county>.json.gz`, parcel id, normalized address and the R1 fields only;
  no owner names). The calculator fetches one county index from the same origin; CSP `connect-src` does not change.
- **R4 Every filled field cites its source.** Each filled input shows "from the `<county>` Property appraiser, as of
  `<file date>`" and keeps that source in the Estimate's `sources` map, beside the rule Citations. The Buyer can
  overwrite any field; an overwritten field is marked as typed.
- **R5 Tax after purchase.** For a Home bought today, `propertyTax` uses Reassessment on sale (s. 193.155(3), F.S.):
  Just value becomes the new Assessed value, and the seller's Save Our Homes cap and exemptions do not carry. The
  seller's current bill is shown beside it, labelled.
- **R6 Association fees.** Where the use code says condo or HOA and the county file lacks dues, the Estimate asks for
  them and cites s. 718.116 or s. 720.303 from the Law inventory; it does not guess a number.
- **R7 Starting counties.** Miami-Dade, Broward, Palm Beach, Orange and Hillsborough, the five largest by sales, each
  only if its parcel file license allows redistribution of the derived index (Open decision).
- **R8 Coverage for KR2.** An Estimate built from a lookup counts as "on a specific Home" for the north star; `count.js`
  gains `home_matched {county}` (no address, no parcel id).
- **R9 Legal text.** The new explanations for R5 and R6 are orientation, marked **Needs professional sign-off** until
  the Law inventory Reviewer signs (register row 9).

## Design

A static per-county index plus a lookup in `apps/florida-calculator/home.js` (about 80 lines, no dependency) that
normalizes the typed address (USPS abbreviations, unit numbers) and matches it against the index. The engine gains one
input, `home`, which `calculate()` reads for R5. Indexes are built by `scripts/parcels.ts` in Actions and committed to
a `data` branch served by Vercel, so `main` does not carry tens of megabytes.

Rejected: calling each county's API from the browser (five CORS policies, rate limits, and the Buyer's address sent to
a third party). Rejected: a paid parcel vendor (Regrid, ATTOM): cost before revenue, and a license that bars
redistribution.

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-home.ts` and `"check:home"`: every supported county in
   `rules/florida-counties.json` has an index younger than 14 days with a source URL and license note; a golden lookup
   per county returns its expected parcel; no index holds an owner name field. Proof: `npm run check:home` fails.
2. **Index builder.** `scripts/parcels.ts` with fixtures in `test/fixtures/parcels/` and `test/parcels.test.ts`
   (address normalization, owner fields dropped). Proof: `npx tsx --test test/parcels.test.ts`.
3. **First county.** `.github/workflows/parcels.yml` (weekly) builds Miami-Dade's index. Proof:
   `npm run check:home` for Miami-Dade.
4. **Lookup.** `apps/florida-calculator/home.js`, `test/home.test.js` (match by parcel id, by address, no match, two
   matches). Proof: `npm test`.
5. **Engine.** `calc.js` reads `home` for R5; `golden.test.js` gains a resale case where the new tax differs from the
   seller's bill, citing s. 193.155(3). Proof: `npm test`.
6. **Page.** Source labels and overwrite marks (R4), association prompt (R6), `home_matched` (R8). Proof:
   `npm run check:flow && npm run check:home`.
7. **Other four counties.** One PR each through step 3. Proof: `npm run check:home`.

## Checks

**Check:** `npm test && npm run check:home`

Red on today's code: `check:home` does not exist and there is no index.

## Needs a human

- Ofri confirms each county's parcel file terms allow the derived index (R7); where unclear, the county is skipped.
- The Law inventory Reviewer signs the R5 and R6 explanations (register row 9).

## Open decisions

- **Which counties first.** Default: the R7 five, Miami-Dade first because its rules already exist in the engine.
- **Where indexes live.** Default: a `data` branch served by Vercel. Alternative: Supabase Storage (one more service).
- **Index freshness.** Default: weekly; appraisers update monthly, and the TRIM notice in August is the change that
  matters.

## Out of scope

Listing prices, photos and portal links; insurance quotes (intent 23); counties beyond the five; owner history.
