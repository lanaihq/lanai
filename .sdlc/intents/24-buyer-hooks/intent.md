# Intent — Buyer hooks

**Status:** approved · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR2, KR4 and KR6 in [../../GOALS.md](../../GOALS.md).

## What is wanted

Find out what makes a Buyer check their mortgage on Lanai rather than on a portal, and build the hooks that win. Each
hook answers a question only a Florida engine with Citations can answer, and each one gives Lanai a verified number
(intent 23). Candidates, in the order we test them:

1. **Tax after purchase.** Paste a listing link; Lanai shows the tax after the Save Our Homes cap resets
   (s. 193.155, F.S.), not the seller's bill a portal shows, plus doc stamps, title, CDD and HOA.
2. **Loan Estimate audit.** Flag a title premium above rule 69O-186, a wrong doc-stamp amount, fees above what other
   Florida Buyers paid, and a missing homestead exemption.
3. **Closing Disclosure tolerance check.** What the lender must refund under the TRID tolerances (12 CFR 1026.19(e)).
4. **Condo risk.** Milestone inspection and reserve study status after SB 4-D (s. 553.899 and s. 718.112, F.S.).
5. **Insurability.** Private market or Citizens, and a likely premium, from roof age, wind mitigation and flood zone.
6. **Homestead portability.** Up to $500,000 of Save Our Homes benefit carried to a new Florida home
   (s. 193.155(8), F.S.).
7. **Year-one reminders.** The March 1 homestead deadline and the August TRIM notice.

Where Buyers arrive from: AI assistants citing the MCP (intent 17), city and zip pages, Guides sharing a link, and
relocator pages for the top origins.

## Why now

Every product in GOALS.md needs Buyers first. A hook that does not bring Buyers in is not built past its test.
Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers and Guides; the site, the calculator, and the MCP. Terms: [GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git. No trackers: hooks are measured with first-party counts that carry no identity, and only after the counter's
legal sign-off (ADR 0003).

## Success criteria

- Five Buyers in the middle of a Florida purchase are interviewed before any hook is built. Each interview records
  which hook they would use, what they used instead, and what they would upload.
- Each hook ships first as a page that explains it, with one call to action, and is measured for a fixed window.
- A hook is built only when it beats the plain calculator on confirmed Estimates (KR2) or sign-ins (KR4).
- The results land in `.sdlc/intents/24-buyer-hooks/learnings.md`, one row per hook: tested, metric, decision.

## Open questions

- Where to find the five Buyers: Guides, relocation groups, or first-time-buyer classes.
- Whether a listing link can be read without breaking the portal's terms; the default is that the Buyer types the
  address, and we read public records.
