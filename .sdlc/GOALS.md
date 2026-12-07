# Lanai goals

Set 2026-12-06 by Ofri in a grill-me session (answers recorded in [docs/adr](../docs/adr/)). Terms are defined in
[GLOSSARY.md](../GLOSSARY.md). Every intent from 12 on names the key result it serves in [ROADMAP.md](ROADMAP.md).

## Goal

By 2027-06-30, Lanai is the Florida Buyer's default answer to "what will this Home really cost", on the web and inside
AI assistants: the real cost breakdown, with every Florida law behind it, for Buyers and the Guides who help them.

## North star

Confirmed Estimates per week: Estimates on a specific Home, built by a Buyer or a Guide, whose figures the Buyer
confirmed, with every Cost line cited.

## What we sell

Set 2026-12-06 by Ofri: Lanai is a data business, Florida only. The free calculator is how the data comes in; three
products sell what it learns. Each one is built on data and leaves people's identities out.

| Product                 | Who pays                            | What they pay for                                           | Intents    |
| ----------------------- | ----------------------------------- | ----------------------------------------------------------- | ---------- |
| Warm leads              | Guides                              | Blind lead cards; identity only after the Buyer accepts     | 19, 20     |
| Demand data             | Guides, builders, lenders, proptech | Groups of 10 or more Buyers, by zip and origin, no names    | 22         |
| Florida law MCP and API | Proptech, AI builders, Guides       | Computed Cost lines, effective-date versions, change alerts | 13, 17, 18 |

The law text stays free; the products charge for computation, freshness and reach. Prices are `(hypothesis)` until
someone pays: Guide tiers $29, $79 and $299 a month are tested with pre-orders before intent 19 is built.

The end state (Ofri, 2026-12-06): win the best-verified Florida home-cost data while building a base of paying
customers, until a portal such as Zillow would rather buy Lanai than rebuild it. What a buyer pays for is what portals
lack: costs verified against real documents and closings (intent 23), law kept current with its Citations
(intents 13 and 17), and Buyers who consented to every use of their data (ADR 0003).

## Key results

`npm run check:practices` fails if a row lacks a metric, baseline, target or date. Targets marked `(hypothesis)` are
reset once the baseline is measured.

| KR  | Metric                                                           | Baseline                      | Target                    | Date       |
| --- | ---------------------------------------------------------------- | ----------------------------- | ------------------------- | ---------- |
| KR1 | Law inventory items with a rule, a Citation and a test           | inventory not written yet     | 100%                      | 2027-03-31 |
| KR2 | Confirmed Estimates per week (north star)                        | 0, counter off                | 100 per week (hypothesis) | 2027-06-30 |
| KR3 | Median gap between Estimate and Closing Disclosure cash to close | no Closing Disclosures yet    | ≤ 2% on ≥ 30 closings     | 2027-06-30 |
| KR4 | Teaser viewers who sign in for the Full report                   | unmeasured                    | 20% (hypothesis)          | 2027-03-31 |
| KR5 | Paying customers: API, MCP, Guide or Buyer Pro                   | 0                             | 10 (hypothesis)           | 2027-06-30 |
| KR6 | Search rank for "florida closing cost calculator"                | not ranked                    | top 3                     | 2027-06-30 |
| KR7 | Pull requests with VRT and axe green, presubmit ≤ 5 min          | presubmit 10–70 s, no VRT yet | every PR                  | 2027-01-31 |

## Decided

- Product noun is "home-cost", never "mortgage": Lanai is not a lender or broker.
- Every law is free. Paid tiers save time on repeated work; they never hide a law.
- Businesses pay first (API, MCP, Guide workspace); Buyers use Lanai free.
- Data serves accuracy and law coverage first. Monetization rules: [ADR 0003](../docs/adr/0003-buyer-data.md).
