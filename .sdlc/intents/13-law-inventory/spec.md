# Spec — Every Florida law that touches a Home's cost

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR1 in
[../../GOALS.md](../../GOALS.md). Terms: Law inventory, Citation, Cost line, Home, Rule, Statute, Administrative rule, Section,
Jurisdiction, Millage, Effective date, Law version, Bill, Law change, Change alert, Source fingerprint, Verified date,
Reviewer ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 One inventory file.** `apps/florida-calculator/rules/inventory.json`, validated by a new `inventory` definition
  in `rules/schema.json`. It sits beside the rule files so intent 17 (rules package) ships it unchanged.
- **R2 Entry shape.** Each entry has `id`, `law` (statute, F.A.C. rule, constitution article or county ordinance),
  `section`, `citation` (the text a Buyer reads), `source` (an `https://` URL on an official site: Online Sunshine
  (leg.state.fl.us) for statutes, flrules.org for the F.A.C., floridarevenue.com, floir.com, a county site), `sha256`
  (of the section's normalized text as last fetched), `effective` (YYYY-MM-DD), `verifiedOn` (the last day the fetched
  hash matched), `reviewer` (`{name, role, date}`, or `null` until a professional signs, R15), `costLines` (the Cost line
  keys it drives, as `calculate()` names them), `kind` and `rules` (the rule ids in `rules/*.json` that implement it).
  Only `reviewer` may be empty. The repo stores the hash and the link, never the section text: the Department of State
  claims copyright in the F.A.C.
- **R3 Two kinds.** `math`: the law sets a number Lanai computes (a rate, a cap, an exemption). `explain`: the Cost line
  is a market price Lanai cannot compute (insurance premium, HOA dues), and the law is shown beside it as its Citation.
- **R4 What "every" means.** In the denominator: the Florida Constitution Art. VII; Florida Statutes ch. 28, 193, 196,
  197, 199, 200, 201, 553.899, 627, 718 and 720; F.A.C. 12D (DOR) and 69O (OIR); and one millage entry per county (67)
  under s. 200.065, read from the DOR millage table. Not in it: federal law and agency guides (`agencies.json` keeps
  them), and laws that only require a disclosure and change no amount. Those excluded laws are listed in an
  `excluded` array with a one-line reason, so nobody adds them again.
- **R5 Seed.** The build starts from the table under [Seed inventory](#seed-inventory). An entry marked _to verify_
  gets its section, `source`, `sha256`, `effective` and `verifiedOn` from the official page before it is committed; one that cannot be verified is
  left out and listed in the PR.
- **R6 Every Cost line has a Citation.** Each key in the `sources` map that `calculate()` returns names a rule that
  exists, has a `citation` and a `url`, and belongs to an inventory entry. Each rule with `usedInMath: true` belongs to
  an inventory entry.
- **R7 Coverage metric.** An entry is covered when it has at least one rule, every rule it lists exists with a
  `citation` and `url`, and a test under `apps/florida-calculator/test/` names each of those rule ids, and the entry is not stale (R14). For
  `math` entries at least one rule has `usedInMath: true` and has a golden test (R13). Coverage = covered entries ÷
  entries, printed for example as `law-inventory coverage: 18/96 (18.8%)`. This is KR1's number; the target is 100% by 2027-03-31.
- **R8 Ratchet.** `.sdlc/bands/control-bands.json` gains a band `law-inventory-coverage` with a `min` set to the
  coverage the build reaches. The check fails below it; each PR that covers more raises it. GOALS.md KR1's baseline is
  set to the first measured value.
- **R9 Legal text.** The `explain` strings added for new entries are orientation, marked **Needs professional
  sign-off** until a Florida attorney or CPA signs.
- **R10 Law by closing date.** Rules are versioned by `effective` and `sunset` (most Florida laws start on July 1 or
  January 1). An Estimate applies the version in force on the closing date; property tax uses January 1 of the tax
  year. `loadRules(date)` already stamps `current`; the check fails when two versions of one rule overlap or leave a gap.
- **R11 Re-fetch.** The law-sync Actions (intent 03, `check:law-sync`) read every inventory `source` on their daily
  schedule, normalize the section text (strip markup, collapse whitespace) and hash it. Hash unchanged: `verifiedOn`
  moves to today in a bot commit. Hash changed: one issue per entry (label `rule:<id>`), and the entry is stale until a
  person updates its rules and hash. Official sources have no API, so this is an HTML fetch per section.
- **R12 Bill watch.** `scripts/bills.ts` (weekly Action) asks the LegiScan API (free key, 30k queries a month; Open
  States v3 as fallback) for Florida bills that amend a chapter in the inventory, and keeps one issue per bill from
  filing until its effective date, when intent 03's calendar opens the rules PR. The key is a repository secret.
- **R13 Golden tests from official examples.** Each `math` entry has at least one worked example taken from an
  official source (DOR's documentary stamp examples, the premium table in Rule 69O-186.003), and the test names that
  source's URL in a comment beside the numbers.
- **R14 Staleness gate.** `check:law-inventory` fails when an entry's `verifiedOn` is more than 30 days old, when an
  `effective` date has passed with no rule version in force from it, or when a `reviewer.date` is more than 365 days old.
- **R15 Professional sign-off.** A Florida attorney or title agent reviews each entry and re-reviews it every year;
  their name, role and date go into the entry's `reviewer`, never only in chat. Until then the entry is marked **Needs
  professional sign-off** on the page.
- **R16 Shown on the page.** Each Cost line shows "Florida law as of" followed by `verifiedOn` beside its Citation, plus a "Report
  an error" link to a GitHub issue form prefilled with the rule id and no Buyer inputs.

## Design

One JSON file plus one check script. The check reads `inventory.json`, `rules/*.json`, the `sources` map from a
`calculate()` call on the golden inputs, and the test files; it prints the coverage and exits 1 on any R2, R6, R8, R10 or R14
failure. Freshness runs on the existing law-sync Actions (R11) plus one new bill-watch Action (R12). Coverage below 100% is not a failure before 2027-03-31; the ratchet keeps it from falling.

Rejected: inventory fields on each rule, because one law drives several rules and an uncovered law has no rule yet to
hang a field on. Rejected: a Markdown table, because no check can read it reliably.

## Steps

Each step's command fails before the step and passes after it.

1. **Schema.** `rules/schema.json` gains the `inventory` definition (R1, R2, R3, R4). `test/law-inventory.test.ts`
   asserts that a missing `sha256`, an empty `source` or a non-official host fails validation.
   Proof: `npx tsx --test test/law-inventory.test.ts`.
2. **Seed.** `rules/inventory.json` holds the seed table with every _to verify_ entry checked (R5) and the 67 county
   millage entries. Proof: the step 1 test validates the real file.
3. **Check.** `scripts/check-law-inventory.ts` (R6, R7, R8) and `"check:law-inventory"` in `package.json`, added to
   `ci:local`. Mutation tests in `test/law-inventory.test.ts` copy the fixtures, break one thing each and expect exit 1:
   a rule loses its `citation`; an entry loses its `source`; `sources` names an unknown rule; a `usedInMath` rule has no
   entry; coverage drops below the band. Proof: `npm run check:law-inventory`.
4. **Band and goal.** `control-bands.json` gets the band (R8); GOALS.md KR1 gets its baseline; ROADMAP row 13 already
   names the check. Proof: `npm run check:practices && npm run check:law-inventory`.
5. **Freshness.** `scripts/verify.ts` hashes each inventory `source` and updates `sha256`/`verifiedOn` (R11);
   `test/law-sync.test.ts` gains cases for hash unchanged, hash changed and source unreachable. The step 3 mutation
   tests add: `verifiedOn` 31 days old; an `effective` date passed with no version; overlapping versions; a reviewer
   date 366 days old (R10, R14). Proof: `npm test && npm run check:law-sync && npm run check:law-inventory`.
6. **Golden examples.** `apps/florida-calculator/test/golden.test.js` gains one official worked example per covered
   `math` entry, each with its source URL (R13). Proof: `npm test`, and the check counts an entry without one as
   uncovered.
7. **Bill watch.** `scripts/bills.ts` with `--dry-run` on fixtures, `test/bills.test.ts`, `.github/workflows/bills.yml`
   (R12). Proof: `npx tsx scripts/bills.ts --dry-run`.
8. **Page.** The calculator shows "Florida law as of" and "Report an error" per Cost line (R16); `check:flow` fails
   when a Cost line lacks either. Proof: `npm run check:flow`, then `npm run vrt:update` for the intended change.

## Checks

**Check:** `npm test && npm run check:law-inventory`

Red on today's code: `check:law-inventory` does not exist and `inventory.json` is absent, so both commands fail. The
mutation tests in step 3 prove each failure condition fires on its own.

## Seed inventory

As of 2026-11-29 is the date of the rule files that already hold the entry. _To verify_ means the build reads the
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
- **Unsigned entries.** Default: they ship, marked **Needs professional sign-off** (R15), so KR1 is not blocked on a
  reviewer's calendar. Alternative: an entry counts as covered only once signed.
- **Who signs.** A Florida real estate attorney or a licensed title agent; Ofri names the person.
- **Bot commits for `verifiedOn`.** Default: the daily job commits only when a date moves past a 7-day step, so the
  log is not one commit per day. Alternative: keep `verifiedOn` in a generated file outside git history.
- **Coverage below 100% after 2027-03-31.** Default: the band's `min` becomes 1.0 that day, so CI fails until the
  gap closes.

## Out of scope

Accuracy against real closings (intent 21, the Closing Disclosure calibration behind KR3); case law
(CourtListener, later); computing insurance premiums or HOA dues (the `explain` entries cite the law, they do not price it); other states;
county ordinances beyond millage and the Miami-Dade surtax; writing the new Cost lines into `calculate()` (intent 14
uses this inventory to add them).
