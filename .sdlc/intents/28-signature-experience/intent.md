# Intent: The Receipt, a Home's cost printed as you answer

**Status:** proposed · **Opened:** 2026-12-08 · **Owner:** `@ofri-peretz` · Asked by Ofri in chat on 2026-12-08.
Builds on intent 27 (guided Steps), 05 (Teaser and Full report) and 11 (visual quality). Terms:
[GLOSSARY.md](../../../GLOSSARY.md).

## Problem

Intent 27's Steps are live on calculator.florida.lanai.homes. They work, but each Step is a column of radio cards, and
nothing changes on screen until the last tap. Only then does a plain card show two totals. On 2026-12-08 the Buyer taps
six times before Lanai shows anything about the Home. Every guided form on the web looks like this.

Ofri, 2026-12-08: "The experience has been improved, BUT still the UX doesn't feel state of the art, it looks pretty
standard, boring, not something one of a kind that no one has ever seen."

Our edge is a law behind every number (AGENTS.md; `docs/roadmap-data-and-mcp.md` §5: post-sale tax, wind and flood
insurance, condo assessments, cash to close). Today that edge hides in a Full report the Buyer reaches last.

## Outcome

- **The Receipt.** From the first tap, the Teaser is a printed slip next to the question, or under it on a phone. Each
  answered Step prints the Cost lines it settles, and the totals at the foot roll to their new values. Lines still
  waiting on a Step show as blurred placeholders named after that Step.
- **The law is a Stub, not a footnote.** Each printed line has a Stub (`§ 196.031`). Tapping it unfolds a card
  under the line with the Citation: Statute, Section, Effective date and one sentence on why this line changed.
- **Florida marks.** Wind and flood lines print with a storm or tide mark (concept C). Every colour is an Interlace
  token.
- **Motion that respects the Buyer.** Lines print in 600 ms or less. The Buyer's reduced-motion setting turns all
  motion off. A tap vibrates for 8 ms where the browser supports it (Android). iOS Safari has no vibration API, so
  nothing happens there.
- **The gate holds.** Before sign-in the Receipt shows the two totals and the three biggest lines. Every other line
  prints its name and Stub with its amount masked, as intent 05 requires. "Tear off to save" is intent 15's sign-in.
- **Same answers, same numbers.** The Receipt reads its lines from `quick.js` and the engine. It adds no new rule and
  no new total.
- **lanai.homes** shows a blank Receipt beside Step 1. Its header prints with CSS only (no script, same 60-word limit).

`npm run check:receipt` checks all of the above, and VRT pins the look.

## Out of scope

- Concepts B (the house that builds) and C (the cost forecast) as whole designs. C's storm and tide marks are in scope.
- New Rules, data or totals. The flood zone by ZIP waits for intents 14 and 23.
- Sound, webfonts, or any runtime dependency.
- Advanced and the Full report keep their layout. Only the Teaser becomes the Receipt.

## Domain terms

Receipt (new), Stub (new), Teaser, Step, Quick answers, Cost line, Citation, Full report, Buyer, Home.
