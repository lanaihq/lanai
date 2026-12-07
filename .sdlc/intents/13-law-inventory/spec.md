# Spec — Every Florida law that touches a Home's cost

**Status:** proposed 2026-12-06, waiting for Ofri (`spec-accepted` label). Intent: [intent.md](intent.md). Serves KR1 in
[../../GOALS.md](../../GOALS.md). Terms: Law inventory, Citation, Cost line, Home ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 One inventory file.** `apps/florida-calculator/rules/inventory.json`, validated by a new `inventory` definition
  in `rules/schema.json`. It sits beside the rule files so intent 17 (rules package) ships it unchanged.
- **R2 Entry shape.** Each entry has `id`, `law` (statute, F.A.C. rule, constitution article or county ordinance),
  `section`, `citation` (the text a Buyer reads), `asOf` (YYYY-MM-DD, the day the source was last read), `source` (an
  `https://` URL on an official site: leg.state.fl.us, flrules.org, floridarevenue.com, floir.com, a county site),
  `costLines` (the Cost line keys it drives, as `calculate()` names them), `kind` and `rules` (the rule ids in
  `rules/*.json` that implement it). No field may be empty.
- **R3 Two kinds.** `math`: the law sets a number Lanai computes (a rate, a cap, an exemption). `explain`: the Cost line
  is a market price Lanai cannot compute (insurance premium, HOA dues), and the law is shown beside it as its Citation.
- **R4 What "every" means.** In the denominator: the Florida Constitution Art. VII; Florida Statutes ch. 28, 193, 196,
  197, 199, 200, 201, 553.899, 627, 718 and 720; F.A.C. 12D (DOR) and 69O (OIR); and one millage entry per county (67)
  under s. 200.065, read from the DOR millage table. Not in it: federal law and agency guides (`agencies.json` keeps
  them), and laws that only require a disclosure and change no amount. Those excluded laws are listed in an
  `excluded` array with a one-line reason, so nobody adds them again.
- **R5 Seed.** The build starts from the table under [Seed inventory](#seed-inventory). An entry marked _to verify_
  gets its section, `asOf` and `source` from the official page before it is committed; one that cannot be verified is
  left out and listed in the PR.
- **R6 Every Cost line has a Citation.** Each key in the `sources` map that `calculate()` returns names a rule that
  exists, has a `citation` and a `url`, and belongs to an inventory entry. Each rule with `usedInMath: true` belongs to
  an inventory entry.
- **R7 Coverage metric.** An entry is covered when it has at least one rule, every rule it lists exists with a
  `citation` and `url`, and a test under `apps/florida-calculator/test/` names each of those rule ids. For `math`
  entries at least one rule has `usedInMath: true`. Coverage = covered entries ÷ entries, printed as
  `law-inventory coverage: 23/97 (23.7%)`. This is KR1's number; the target is 100% by 2027-03-31.
- **R8 Ratchet.** `.sdlc/bands/control-bands.json` gains a band `law-inventory-coverage` with a `min` set to the
  coverage the build reaches. The check fails below it; each PR that covers more raises it. GOALS.md KR1's baseline is
  set to the first measured value.
- **R9 Legal text.** The `explain` strings added for new entries are orientation, marked **Needs professional
  sign-off** until a Florida attorney or CPA signs.

## Design

One JSON file plus one check script. The check reads `inventory.json`, `rules/*.json`, the `sources` map from a
`calculate()` call on the golden inputs, and the test files; it prints the coverage and exits 1 on any R2, R6 or R8
failure. Coverage below 100% is not a failure before 2027-03-31; the ratchet keeps it from falling.

Rejected: inventory fields on each rule, because one law drives several rules and an uncovered law has no rule yet to
hang a field on. Rejected: a Markdown table, because no check can read it reliably.

## Steps

Each step's command fails before the step and passes after it.

1. **Schema.** `rules/schema.json` gains the `inventory` definition (R1, R2, R3, R4). `test/law-inventory.test.ts`
   asserts that a missing `asOf`, an empty `source` or a non-official host fails validation.
   Proof: `npx tsx --test test/law-inventory.test.ts`.
2. **Seed.** `rules/inventory.json` holds the seed table with every _to verify_ entry checked (R5) and the 67 county
   millage entries. Proof: the step 1 test validates the real file.
3. **Check.** `scripts/check-law-inventory.ts` (R6, R7, R8) and `"check:law-inventory"` in `package.json`, added to
   `ci:local`. Mutation tests in `test/law-inventory.test.ts` copy the fixtures, break one thing each and expect exit 1:
   a rule loses its `citation`; an entry loses its `source`; `sources` names an unknown rule; a `usedInMath` rule has no
   entry; coverage drops below the band. Proof: `npm run check:law-inventory`.
4. **Band and goal.** `control-bands.json` gets the band (R8); GOALS.md KR1 gets its baseline; ROADMAP row 13 already
   names the check. Proof: `npm run check:practices && npm run check:law-inventory`.

## Checks

**Check:** `npm test && npm run check:law-inventory`

Red on today's code: `check:law-inventory` does not exist and `inventory.json` is absent, so both commands fail. The
mutation tests in step 3 prove each failure condition fires on its own.

## Seed inventory

`asOf` 2026-11-29 is the date of the rule files that already hold the entry. _To verify_ means the build reads the
section and date from the official source first (R5). Cost line keys in `code` exist in `calculate()` today; the others
are new keys the entry asks for.

| id                         | Law, section                                                              | As of       | Cost lines                  | Kind    | Rules today                                    |
| -------------------------- | ------------------------------------------------------------------------- | ----------- | --------------------------- | ------- | ---------------------------------------------- |
| deed-doc-stamps            | s. 201.02(1)(a), F.S.                                                     | 2026-11-29  | `deedDocStamps`             | math    | deed-doc-stamps                                |
| miami-dade-deed            | s. 201.02(1)(b) and s. 201.031, F.S.; s. 125.0167(1)                      | 2026-11-29  | `deedDocStamps`             | math    | miami-dade-deed, miami-dade-surtax(-sfr)       |
| note-doc-stamps            | s. 201.08(1)(a), F.S.                                                     | 2026-11-29  | `noteDocStamps`             | math    | note-doc-stamps                                |
| intangible-tax             | s. 199.133, F.S.                                                          | 2026-11-29  | `intangibleTax`             | math    | intangible-tax, intangible-tax-dor             |
| title-rates                | Rule 69O-186.003, F.A.C.                                                  | 2026-11-29  | `lenderTitle`, `ownerTitle` | math    | title-rates                                    |
| title-endorsements         | Rule 69O-186.005, F.A.C. (endorsements, simultaneous issue)               | _to verify_ | `lenderTitle`               | math    | none                                           |
| recording-fees             | s. 28.24, F.S. (clerk recording fees)                                     | _to verify_ | recordingFees               | math    | none                                           |
| homestead-exemption        | Art. VII, s. 6(a), Fla. Const.; s. 196.031, F.S.                          | 2026-11-29  | `propertyTax`               | math    | homestead-base, dor-indexed-2026               |
| homestead-2027             | Art. VII, s. 6, as amended by HJR 1-F (2026); ch. 2026-240, Laws of Fla.  | 2026-11-29  | `propertyTax`               | math    | const-2026-homestead, sb4f-2026                |
| homestead-application      | s. 196.011, F.S. (March 1 filing)                                         | _to verify_ | `propertyTax`               | math    | none                                           |
| soh-cap                    | Art. VII, s. 4(d); s. 193.155, F.S. (3% or CPI)                           | 2026-11-29  | `propertyTax`               | math    | soh-cap                                        |
| reassessment-on-sale       | s. 193.155(3), F.S. (just value after a change of ownership)              | _to verify_ | `propertyTax`               | math    | none                                           |
| portability                | Art. VII, s. 4(d)(8); s. 193.155(8), F.S.                                 | 2026-11-29  | `propertyTax`               | math    | portability                                    |
| nonhomestead-cap           | Art. VII, s. 4(g)–(h); ss. 193.1554–193.1555, F.S. (10%)                  | 2026-11-29  | `propertyTax`               | math    | nonhomestead-cap-resid, nonhomestead-cap-other |
| other-exemptions           | ss. 196.075, 196.081, 196.082, 196.101, 196.102, 196.173, 196.202, 196.24 | 2026-11-29  | `propertyTax`               | math    | senior-\*, vet-\*, widow-blind-disabled, …     |
| millage-&lt;county&gt; ×67 | s. 200.065, F.S. (TRIM); county and city millage resolutions, DOR table   | _to verify_ | `propertyTax`               | math    | millage-\* (4 of 67 counties)                  |
| non-ad-valorem             | s. 197.3632, F.S. (assessments on the tax bill)                           | _to verify_ | `propertyTax`               | math    | none                                           |
| early-pay-discount         | ss. 197.162(1), 197.322(2), F.S.                                          | 2026-11-29  | `propertyTax`               | math    | bill-discount                                  |
| condo-reserves-sirs        | s. 718.112(2)(f)–(g), F.S. (SB 4-D, ch. 2022-269; ch. 2025-175)           | 2026-11-29  | condoAssessment             | explain | sirs-reserves, hb913-2025                      |
| milestone-inspection       | s. 553.899, F.S. (SB 4-D)                                                 | 2026-11-29  | condoAssessment             | explain | milestone-inspection                           |
| condo-assessment-liability | s. 718.116(1), F.S. (buyer liable for unpaid assessments)                 | _to verify_ | condoAssessment             | explain | none                                           |
| condo-estoppel             | s. 718.116(8), F.S. (estoppel certificate fee cap)                        | _to verify_ | estoppelFee                 | math    | none                                           |
| hoa-reserves               | s. 720.303(6), F.S.                                                       | _to verify_ | hoaDues                     | explain | none                                           |
| hoa-estoppel               | s. 720.30851, F.S. (estoppel certificate fee cap)                         | _to verify_ | estoppelFee                 | math    | none                                           |
| hurricane-deductible       | s. 627.712, F.S.                                                          | _to verify_ | homeInsurance               | explain | none                                           |
| wind-mitigation            | s. 627.0629, F.S.                                                         | 2026-11-29  | homeInsurance               | explain | wind-mitigation                                |
| citizens-eligibility       | s. 627.351(6), F.S. (Citizens; rate glide path)                           | _to verify_ | homeInsurance               | explain | none                                           |
| citizens-flood             | s. 627.351(6)(aa), F.S. (flood policy required)                           | 2026-11-29  | floodInsurance              | explain | citizens-flood                                 |
| private-flood              | s. 627.715, F.S.                                                          | _to verify_ | floodInsurance              | explain | none                                           |
| condo-law-2026             | ch. 2026-168, Laws of Fla. (CS/CS/HB 797)                                 | 2026-11-29  | condoAssessment             | explain | ch2026-168-hb797                               |

Excluded (R4), each kept in `excluded` with its reason: s. 689.302 flood disclosure and s. 689.261 property tax
disclosure (disclosure only); NFIP mandatory purchase (42 U.S.C. 4012a) and Risk Rating 2.0, the Homeowners Protection
Act and Fannie Mae / Freddie Mac condo rules (federal or agency; tracked in `agencies.json`); s. 196.1978 Live Local
(applies to rental owners, not a Buyer's Home).

Denominator after the seed: 30 rows, with the millage row counting 67, so 96 entries; fewer than 20 look covered
on today's code (several rules have `usedInMath: false`). The exact number is the step 4 baseline.

## Open decisions

- **"Every" (intent's open question).** Default: the R4 list, with one millage entry per county and city millage
  inside it. Alternative: an entry per taxing authority (hundreds), which would bury KR1 in data entry.
- **Federal law in KR1.** Default: out, as R4 says. NFIP and the Homeowners Protection Act still show as Citations
  where a Cost line uses them.
- **Stale `asOf`.** Default: no age limit in this spec; intent 03's watch already flags changed sources. Add a
  365-day limit to `calendar.ts --check` if the watch misses a change.
- **Coverage below 100% after 2027-03-31.** Default: the band's `min` becomes 1.0 that day, so CI fails until the
  gap closes.

## Out of scope

Computing insurance premiums or HOA dues (the `explain` entries cite the law, they do not price it); other states;
county ordinances beyond millage and the Miami-Dade surtax; writing the new Cost lines into `calculate()` (intent 14
uses this inventory to add them).
