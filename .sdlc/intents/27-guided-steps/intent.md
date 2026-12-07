# Intent: Step by step, one tap at a time

**Status:** proposed · **Opened:** 2026-12-07 · **Owner:** `@ofri-peretz` · Asked by Ofri in chat on 2026-12-07.
Builds on intent 10 (guided flow), 15 (accounts) and 17 (MCP). Terms: [GLOSSARY.md](../../../GLOSSARY.md).

## Problem

A Buyer who knows nothing about closing costs still meets a page of text and a form. On 2026-12-07 lanai.homes'
`<main>` holds 226 words. The calculator shows about 30 fields and 10 exemption boxes. Intent 10 grouped those
fields into five open-one-at-a-time sections, but each section is still a form to read and type into.

Ofri, 2026-12-07: "too much text, we need to guide users ... button by button, simple selection ... truly step by
step." Intent 10 rejected a wizard because it needs JavaScript. That trade-off no longer holds: the totals already need
the JavaScript engine.

## Outcome

- **One question per screen.** Six Steps, each answered by tapping one of at most six buttons: price, main home,
  county, down payment, home type, exemptions. Only price can also be typed. A Step that does not apply is skipped:
  no exemptions question unless it is the main home, and no HOA question for a house.
- **Few words.** A Step's question is 12 words or fewer, and each button label 4 words or fewer. lanai.homes' `<main>`
  is 60 words or fewer and opens on Step 1.
- **The answer at the end.** After the last Step, the Teaser (two totals and the three biggest lines) and three buttons:
  "Save this Home" (sign-in, intent 15), "See every line" (Full report) and "Fine-tune" (Advanced).
- **Advanced stays.** Intent 10's sectioned form becomes Advanced, prefilled from the Quick answers. It is never
  required.
- **Signed-in Buyers skip what they told us.** A saved Buyer answers only price and county for a new Home. The rest
  come from their last Estimate (intent 15's `estimates` table; no new table).
- **One mapping.** `quick.js` turns Quick answers into engine inputs. The wizard and intent 17's MCP tool
  `florida_home_cost_estimate` both call it, so an assistant builds the breakdown from the same six answers.

`npm run check:steps` checks all of the above.

## Out of scope

- New Rules, or any change to the engine or Citations.
- New sign-in providers or tables: intent 15 owns accounts.
- A hosted MCP endpoint: that is intent 18.
- Turning counting on, which waits on the attorney (intent 10 R3).
- Other states.

## Domain terms

Step (redefined), Quick answers (new), Advanced (new), Teaser, Full report, Estimate, Buyer, Home.
