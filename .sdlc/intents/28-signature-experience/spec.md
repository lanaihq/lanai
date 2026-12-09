# Spec: The Receipt

**Status:** proposed, waiting for the `spec-accepted` label. Intent: [intent.md](intent.md).

## Concepts explored

Three throwaway prototypes are in [`prototypes/`](prototypes/). Open them from the repo root with any static server.
All three use the vendored Interlace tokens and illustrative numbers.

| Concept                               | Screenshot                                                              | What it is                                                                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. The Receipt** (recommended)      | [desktop](concept-a-receipt.png) · [phone](concept-a-receipt-phone.png) | A slip prints one Cost line per tap. Each line has a § Stub that unfolds its Citation. The totals roll at the foot.                           |
| **A+C. The Receipt on the storm sky** | [desktop](concept-ac-receipt-storm.png)                                 | A's slip on C's night sky, beside the question. The running total and its change sit large on the left, and the flood tide waits at the foot. |
| **B. The house that builds**          | [desktop](concept-b-house.png)                                          | An SVG house assembles from its costs: walls for the loan, a door for the down payment, a roof for wind. Tapping a part flips a law card.     |
| **C. The cost forecast**              | [desktop](concept-c-forecast.png)                                       | A Florida sky tells the cost as weather: homestead sunshine, wind season, a flood tide with the zone.                                         |

![Concept A+C, the Receipt on the storm sky](concept-ac-receipt-storm.png)
![Concept A, The Receipt](concept-a-receipt.png)
![Concept B, the house that builds](concept-b-house.png)
![Concept C, the cost forecast](concept-c-forecast.png)

## Against the competitors

The bar is the cost and mortgage calculators of the six sites Buyers already use. They were captured on 2026-12-08 at
1280×800 with default inputs, and non-essential cookies were declined. Realtor.com refused automated access (HTTP 429)
in two browsers, so it is not judged here.

![The concepts above the competitors, side by side](competitors.png)

All five captured competitors are one template: a form on the left, a donut or bar with a list of four or five lines
on the right, and a lender call to action. None cites a law, and none has a Florida line (homestead, wind, flood, doc
stamps, intangible tax).

| Criterion                           | Zillow · Redfin · NerdWallet · Bankrate · Homes.com | A Receipt                     | A+C Receipt on the sky               | B House              | C Forecast                 |
| ----------------------------------- | --------------------------------------------------- | ----------------------------- | ------------------------------------ | -------------------- | -------------------------- |
| Form at first glance                | form plus donut or bar, the same on all five        | a printed slip, unlike any    | a slip on a night sky, unlike any    | an illustration      | a weather card             |
| Builds as you answer                | no: fill the form, the chart updates                | yes, a line per tap           | yes, a line per tap plus the change  | yes, a part per tap  | partly, the fronts         |
| Law on the number                   | none                                                | § Stub on every line          | § Stub and the § seal on the line    | a popup off the part | a footnote on the card     |
| Florida lines                       | none (insurance is one national line)               | yes, 7 lines                  | yes, with storm and tide marks       | wind and flood only  | wind, flood, homestead     |
| Honest about what is not known yet  | shows defaults as if they were yours                | blurs locked and pending      | blurs, and says which Step prints it | no                   | no, it reads as a forecast |
| Works for a condo                   | yes                                                 | yes                           | yes                                  | no                   | yes                        |
| Clearly a level above, side by side | the bar                                             | different, but plain on white | **yes**                              | different, weaker    | striking, not honest       |

**Verdict.** On white, A alone is different from the competitors in form and in substance, but at thumbnail size it
reads as a list, which is what they show. C's sky is the most striking frame, but its forecast framing claims more than
we know. A+C keeps A's honesty and puts it on C's stage: the one frame in the sheet no competitor could be mistaken for,
with the statute visible on the number. That is the recommendation. The Steps below build A+C: step 3 puts the slip on
the hero sky on the calculator, and step 4 does the same on the landing.

## Design

**Chosen: A+C, the Receipt on C's storm sky, with storm and tide marks on the wind and flood lines.**

Why A:

- **It is the answer.** Positioning (`docs/roadmap-data-and-mcp.md` §5) counts questions answered, not time on screen.
  A receipt is the answer the Buyer can read, keep and share, and it grows with every tap from the first one.
- **The law sits on the line.** A Stub on each line is the shortest path from a number to its Citation. In B and C the
  law is a popup away from the number.
- **It fits every Home.** A condo has no roof or yard. B's house breaks for exactly the Homes where assessments matter
  most.
- **It stays honest.** C's "forecast" suggests a prediction, and its wind and flood figures need data that intents
  14 and 23 have not delivered.
- **It is cheap and accessible.** The Receipt is an `<ol>` of Cost lines, the same list the Teaser renders today, so
  it is no SVG art to maintain. Screen readers read a list. Without JavaScript the lines still show, stacked.

**Shape:**

- `apps/florida-calculator/receipt.js` (new, about 60 lines) exports one pure function. `receiptLines(answers,
estimate, signedIn)` returns `{ id, label, amount | null, citation, state }`, where `state` is `printed`, `pending`
  or `locked`. `steps.js` calls it after each answer and patches the `<ol class="receipt">`.
- `app.css` holds the slip (CSS mask for the torn edge, system `ui-monospace`), the print keyframe, the Stub card, the
  sticky totals on a phone and one `prefers-reduced-motion` block. It uses Interlace tokens only.
- A Stub is a `<button aria-expanded aria-controls>`. Its card is the line's Citation from `rules/*.json`. Nothing new
  is written by hand.
- On a phone (width under 52rem) the totals stick to the bottom of the viewport. The phone prototype pushes them below
  the fold, which this fixes.

**Rejected:**

- B (the house): it breaks for condos, needs SVG art per Home type, and hides the law.
- C as the whole page: its predictive framing and wind and flood numbers we cannot back yet. Its sky stays, as
  A+C's stage.
- Animating with a library (GSAP, Motion): a runtime dependency (AGENTS.md). CSS keyframes do it.

## Steps

Each command fails before its step and passes after it.

1. **Check first.** Add `scripts/check-receipt.ts`, `"check:receipt"` in `package.json` and in `ci:local`, and
   `test/receipt.test.ts` with mutation cases. It fails when:
   - the Teaser is not an `<ol class="receipt">`;
   - a Receipt line has no Stub, or a Stub has no `aria-expanded` and `aria-controls`;
   - `app.css` has a colour literal (hex, `rgb(`, `oklch(`) instead of a token;
   - a Receipt animation runs over 600 ms, or `app.css` has no `prefers-reduced-motion` block that sets
     `animation: none`;
   - `steps.js` calls `navigator.vibrate` without `?.`, or calls it when reduced motion is set.

   Proof: `npm run check:receipt` fails today, because there is no Receipt.

2. **Receipt lines.** Add `receipt.js` and `test/receipt.test.ts`. On the golden cases:
   - each answered Step adds at least one `printed` line;
   - the totals equal the engine's;
   - signed out, only the three biggest lines carry an amount and the rest are `locked`;
   - every line carries a Citation.

   Proof: `npm test`.

3. **Calculator screen.** Change `index.html`, `steps.js` and `app.css`. The Steps and the Receipt sit on the
   `--hero-surface` sky; the Receipt sits beside the Steps (under them
   on a phone) and prints as the Buyer answers. Stubs unfold. Wind and flood lines carry the storm and tide marks.
   Proof: `npm run check:receipt && npm run check:steps && npm run check:flow`, then `npm run vrt:update` and
   `npm run check:vrt`.
4. **Landing.** `apps/site/index.html` shows a blank Receipt beside Step 1, printed with CSS only, within the 60-word
   limit. Proof: `npm run check:site && npm run check:steps && npm run check:vrt`.

## Checks

**Check:** `npm test && npm run check:receipt && npm run check:steps && npm run check:site && npm run check:flow`

- Red on today's code: `check:receipt` does not exist, and the Teaser is a `<div>` with no Stubs.
- `test/receipt.test.ts` proves each rule fails on a mutated page: a line without a Stub, a hex colour in `app.css`,
  a 900 ms animation, no reduced-motion block, and an unguarded `navigator.vibrate`.
- `receiptLines` tests prove the gate: no `locked` line ever carries an amount when signed out.
- VRT pins the Receipt at desktop and phone width, with reduced motion on (Playwright `reducedMotion: 'reduce'`) so the
  screenshots are stable.

## Open decisions

- **Concept:** Default: A+C, the Receipt on the storm sky. B and C stay as prototypes only.
- **Stub content before sign-in:** Default: every Stub shows Statute, Section and Effective date to anyone, because the
  site promises "the Florida law behind every number". The one-sentence "why it changed" shows on the three Teaser
  lines only. The rest is in the Full report, as intent 05 has it.
- **Haptics:** Default: on, 8 ms per tap, only where `navigator.vibrate` exists, and off when reduced motion is set.
- **Typeface:** Default: the system `ui-monospace` stack for the slip. No webfont, since a webfont is a runtime fetch.
- **Glossary:** **Receipt** and **Stub** are in `GLOSSARY.md` in this PR. **Teaser** keeps its meaning; the Receipt is how
  it is drawn.
