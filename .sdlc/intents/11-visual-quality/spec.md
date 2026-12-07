# Spec — lanai.homes and the calculator look like a product

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR2
and KR6 in [../../GOALS.md](../../GOALS.md). Terms: Buyer, Estimate, Cost line, Citation, Cash to close, Monthly
total, Teaser, Step ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Landing hero.** `apps/site/index.html` opens with the brand mark from the brand kit (inline SVG),
  one headline, one line under it, and the call to action as a solid primary button (white text on the brand teal,
  contrast ≥ 4.5:1). Script-free, no third-party loads (check:site).
- **R2 A picture of a real result.** Beside the hero on desktop and under it on phones: the two totals (Monthly total
  and Cash to close) and one explained Cost line with its Citation, as static HTML built from a real golden case in
  `apps/florida-calculator/test/golden.json`, not an image. A test fails when its numbers differ from `calculate()` on
  that case.
- **R3 Notice in the footer.** The draft and attorney-review notice moves from above the headline to the footer on
  every page of both apps, and stays on the legal pages' top. Its wording does not change.
- **R4 Calculator first screen.** At 375 × 812 and 1280 × 800 the first total is visible without scrolling. The sign-in
  pitch moves under the totals (Teaser stays as intent 05 built it). The block of legal text above the first field
  moves to the footer (R3).
- **R5 Fields fit.** At 375 px: one column of label over field, no horizontal scroll, no select or input whose value
  is clipped (`scrollWidth > clientWidth` on any control fails). County names keep their full text.
- **R6 Dark and light.** Both apps follow `prefers-color-scheme` by default. The calculator keeps its `scheme.js`
  toggle; lanai.homes gets it from CSS only once Interlace ships the media-query fix (gap 4 in
  `docs/interlace-feedback.md`). Until then lanai.homes is light-only.
- **R7 Interlace gaps go upstream.** Each gap found has an `ofri-peretz/interlace` PR linked in
  `docs/interlace-feedback.md`. Lanai-only CSS stays in `app.css`, tokens only, no new hues; vendored files stay
  byte-identical (check:interlace).
- **R8 Numbers.** Lighthouse mobile on both hosts: Accessibility 100, Best Practices ≥ 95, Performance ≥ 95,
  CLS < 0.05.
- **R9 Screenshot set.** 375, 768 and 1280 px, light and dark, for both apps, in `vrt/baselines/`, accepted by Ofri in
  the PR that changes them.

## Design

Markup and `app.css` changes only; no new runtime code. One new check, `scripts/check-look.ts`, drives the static
pages with Playwright (already a dev dependency for VRT) at the three widths and asserts R4, R5 and R2's numbers, then
runs Lighthouse (`lighthouse` as a dev dependency, never shipped) for R8. The landing page lands first; the calculator
pass lands after intent 10's R8 so the same screen is not redone twice.

Imagery (intent's open question): static HTML of a real result, because it is accessible, sharp at any width, and
checked against the engine. Rejected: a screenshot image (goes stale with each rule change, no text for screen
readers) and an illustration (says nothing about what the Buyer gets).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-look.ts`, `"check:look"` in `package.json`, `test/check-look.test.ts` with fixture
   pages that break each rule (a clipped select, a total below the fold, a wrong sample number). Proof:
   `npx tsx --test test/check-look.test.ts`; `npm run check:look` then fails on today's pages.
2. **Footer notice.** Both apps' `index.html`, legal pages, `app.css` (R3). Proof: `npm run check:site && npm run
check:legal`.
3. **Landing hero and sample result.** `apps/site/index.html`, the inline brand mark, sample built from `golden.json`
   (R1, R2). Proof: `npm run check:site && npm run check:look`.
4. **Calculator first screen and fields.** `apps/florida-calculator/index.html`, `app.css` (R4, R5). Proof:
   `npm run check:look && npm run check:flow`.
5. **Dark mode.** `prefers-color-scheme` in both apps; upstream PR for gap 4 linked in `docs/interlace-feedback.md`
   (R6, R7). Proof: `npm run check:interlace`.
6. **Lighthouse.** `check:look` gains the R8 thresholds. Proof: `npm run check:look`.
7. **Screenshots.** `npm run vrt:update`, then Ofri accepts the set in the PR (R9). Proof: `npm run check:vrt`.

## Checks

**Check:** `npm run check:site && npm run check:look`

Red on today's code: `check:look` does not exist; once step 1 lands it fails on the cut-off selects and the totals below
the fold described in the intent.

## Needs a human

- Ofri accepts the screenshot set (R9), the headline and the one-line copy.
- Interlace PR reviews for the upstream fixes (R7).

## Open decisions

- **Dark mode on lanai.homes.** Default: light-only until the Interlace media-query release, then adopt it. No
  Lanai-only dark CSS meanwhile.
- **Which golden case is the sample.** Default: a $400,000 single-family Home with homestead in Orange County, the
  closest to Florida's median sale price; Ofri may pick another.
- **Lighthouse runner.** Default: local Chrome in CI's VRT container, so scores do not depend on a hosted service.

## Out of scope

The calculator's flow (intent 10), new pages, copy beyond the hero, a logo redesign (the brand kit is fixed).
