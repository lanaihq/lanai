# Spec: Step by step, one tap at a time

**Status:** approved by Ofri in chat on 2026-12-07 ("Accept spec 27"); steps 1–4 built on feat/27-guided-steps; step 6 built with intent 17 on feat/17-rules-mcp (step 5 not started). Intent: [intent.md](intent.md).

## Design

**Chosen: one `<form>` holding six `<fieldset class="step">`.** Each fieldset holds its question as a `<legend>` and
radio buttons styled as large tap targets.

- `steps.js`, about 60 lines, shows one fieldset at a time. Choosing a button moves to the next Step that applies. Back
  is the browser's Back button, through `history.pushState`.
- Without JavaScript, all six fieldsets show stacked, and submitting opens the calculator with the answers in the URL.
  Nothing is lost.
- `quick.js` maps the Quick answers to engine inputs, and labels every value they do not set "our assumption".

**Rejected:**

- Keeping intent 10's `<details>` sections: each one is still a form to read.
- A client router or framework: a runtime dependency (AGENTS.md) for six screens.

## Steps

Each command fails before its step and passes after it.

1. **Check first.** Add `scripts/check-steps.ts`, `"check:steps"` in `package.json` and in `ci:local`, and
   `test/steps.test.ts` with mutation cases. It fails when:
   - lanai.homes' `<main>` has more than 60 words;
   - a Step has more than one `<legend>`, a legend over 12 words, more than 6 choices, or a label over 4 words;
   - the Steps are out of order;
   - a Quick answer has no mapping in `quick.js`;
   - `packages/florida-rules-mcp/server.js`, when present, does not import `quick.js`.

   Proof: `npm run check:steps` fails today (226 words, no Steps).

2. **Mapping.** Add `apps/florida-calculator/quick.js` and `test/quick.test.ts`. Every Quick answer gives the engine
   the same totals as the matching Advanced inputs, checked on the golden cases. Proof: `npm test`.
3. **Steps screen.** Change `apps/florida-calculator/index.html`, add `steps.js`, and change `app.css`: six Steps,
   skip rules, and the Teaser with its three buttons. Advanced is the current form behind "Fine-tune". Proof:
   `npm run check:steps && npm run check:flow`.
4. **Landing page.** Cut `apps/site/index.html` to 60 words or fewer: a headline and Step 1 (price buttons plus a
   typed price). It stays a `<form method="get">` with no script. Update `scripts/check-site.ts`'s pinned form, then
   run `npm run vrt:update`. Proof: `npm run check:site && npm run check:steps`.
5. **Saved Buyer shortcut.** Once intent 15's step 4 has shipped: a signed-in Buyer with a saved Estimate sees only
   price and county, prefilled from that Estimate's inputs. Proof: `npm test` (a case in `test/quick.test.ts`).
6. **MCP uses the mapping.** Once intent 17's step 3 has shipped: `florida_home_cost_estimate` accepts Quick answers
   through `quick.js`. Full inputs still work. Proof: `npm run check:mcp && npm run check:steps`.

Steps 5 and 6 wait on intents 15 and 17. Steps 1 to 4 ship on their own.

## Checks

**Check:** `npm test && npm run check:steps && npm run check:site && npm run check:flow`

- Red on today's code: `check:steps` does not exist, `<main>` has 226 words, and no `<fieldset class="step">` exists.
- `test/steps.test.ts` proves each rule fails on a mutated page: a 7th choice, a long legend, a 61-word `<main>`, and
  a missing mapping.
- VRT catches visual regressions.

## Open decisions

- **Price buttons:** Default: $300k, $400k, $500k, $750k, $1M, plus "Type a price".
- **County buttons:** Default: the five most-searched counties (Miami-Dade, Broward, Palm Beach, Hillsborough,
  Orange) plus "Another county", which opens a `<select>` of all 67.
- **Exemptions Step:** Default: one multi-select (65+, veteran with disability, disability, widow(er), first
  responder, none). Each exemption's detail (income limits, percent) moves to Advanced.
- **Intent 10's metrics:** Default: keep `step_open` and `step_answered`, with `step` now `q1`–`q6`, so the R3
  baseline compares form, sections and steps. Counting stays off until the attorney signs off.
