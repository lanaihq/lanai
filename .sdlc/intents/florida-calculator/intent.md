# Intent: the Florida calculator that explains every number

Status: proposed, 2026-11-29. Owner: Ofri. Venture decision: ventures ADR 0025 (Lanai).

## Problem

A Florida buyer who runs a mortgage calculator gets one monthly number and no idea what is inside it. The real cost of a
Florida home is mostly not the loan: property tax after the homestead cap, doc stamps, intangible tax, title premiums,
HOA, flood and wind insurance, and post-Surfside special assessments. These rules change on fixed dates (the 2026
homestead amendment takes effect 2027-01-01; the Miami-Dade surtax sunsets 2031-10-01), and lender rules for condos
(Fannie Mae and Freddie Mac reserves, delinquency limits, critical repairs) decide whether a unit can be financed at
all. No calculator tells the buyer which law produced which dollar, or when that will change.

## Outcome

1. A visitor enters a Florida home and sees a short, free result: monthly total, cash to close, and one finding they did
   not expect.
2. To see the full report, they sign in with Google, Facebook, Microsoft or LinkedIn. Apple is not offered, because its
   Hide My Email relay hides the buyer's real address. A relay or disposable address is refused.
3. The full report explains every line the same way: what it is, the law behind it, the math with their own numbers, who
   gets the money, whether they can change it, and when it changes.
4. Every rule has an effective date and, where one exists, a sunset date. Scheduled GitHub Actions check every rule
   against its official page and watch the official sources for new laws and agency changes. They open an issue or a
   pull request; a person accepts each change.
5. Visitors accept clear Terms of Use and a Privacy Notice at sign-in, written in plain English to the usual industry
   structure.

## Measures (control bands for Maintain)

| Measure                                                        | Band                              |
| -------------------------------------------------------------- | --------------------------------- |
| Rules whose official phrase still match                        | 100% of automated rules, nightly  |
| Days from a rule's effective date to it being used in the math | 0 (dated in advance)              |
| Teaser → sign-in rate                                          | hypothesis: ≥ 8%, measured weekly |
| Sign-ins refused for relay addresses                           | reported, no band yet             |

## Out of scope

Selling or auctioning leads. ADR 0025 plans it, but it is not built until a Florida attorney signs off on RESPA, ch. 475
(real-estate licensing) and ch. 494 (mortgage brokering). States other than Florida.
