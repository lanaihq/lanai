# Intent — lanai.homes and the calculator look like a product

**Status:** proposed · **Opened:** 2026-11-30 · **Owner:** `@ofri-peretz` · Asked by Ofri in chat on 2026-11-30 ("the
entire interlace UI doesn't look good enough in lanai.homes"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

Both surfaces should look like a product people trust with a home purchase. Today they look like styled documents.
Review of the live pages on 2026-11-30, at 1280 px and 375 px:

- **lanai.homes reads like a README.** It is one narrow column of text with the right half of a desktop screen empty.
  There is no brand mark, only the word "Lanai", and nothing shows what the user gets: no sample result, no picture of
  the two totals. The call to action is a pale teal button with dark text that does not stand out.
- **The draft banner is the first thing on both pages.** The attorney-review notice is needed, but it belongs in the
  footer and the legal pages, not above the headline.
- **The calculator's first screen shows no result.** The right panel is a sign-in pitch, and the totals are below the
  fold. Labels and fields sit in a cramped two-column grid, selects are cut off ("Miami-Dade (City of", "Condo, co-op or
  sing"), and a block of legal text sits above the first field.
- **No dark/light choice on lanai.homes.** Interlace follows a class, not `prefers-color-scheme` (gap 4 in
  `docs/interlace-feedback.md`), and the landing page cannot run `scheme.js`.

What good looks like:

- A landing page with a clear hero (headline, one line, the call to action), a static picture of a real result (the
  two totals with one explained line), and the brand mark from the brand kit. Script-free, as intent 08 requires.
- A calculator whose first screen shows the totals, with fields that fit their values on a phone.
- The legal notice in the footer, still on every page.
- Fixes that belong to Interlace go upstream as interlace PRs (dark mode by media query, plain-HTML components), and
  Lanai adopts the release. Lanai-only CSS stays in `app.css`, tokens only, no new hues.

## Why now

Intent 10 asks users to engage with every section. A page that looks unfinished loses them before the first answer, and
lowers trust in numbers that cite the law.

## Affected users and systems

Visitors to lanai.homes and calculator.florida.lanai.homes: `apps/site`, `apps/florida-calculator`, the vendored
Interlace CSS, and `ofri-peretz/interlace` for upstream fixes.

## Constraints

- lanai.homes stays script-free with no third-party loads (check:site).
- Interlace UI only (intent 07), brand kit colours only, vendored files byte-identical to Interlace main.
- Accessibility does not regress: contrast, focus, heading order, labels.
- Coordinate with intent 10: 10 changes the calculator's flow, 11 its look. Build 11's landing page first; the
  calculator's visual pass lands with or after 10 so the same screen is not redone twice.

## Success criteria

The spec sets the numbers. Candidates:

- Lighthouse on both hosts, mobile: Accessibility 100, Best Practices ≥ 95, Performance ≥ 95, CLS < 0.05.
- At 375 px: no horizontal scroll, no clipped control text, the first total visible without scrolling on the calculator.
- A screenshot set (375, 768, 1280; light and dark) committed per edition and accepted by Ofri.
- Every Interlace gap found has an upstream PR linked in `docs/interlace-feedback.md`.

## Open questions

- **Imagery:** a static picture of a result (built from our own HTML, screenshotted) or an illustration from the brand
  kit? The spec picks one.
- **Dark mode on lanai.homes:** wait for the Interlace media-query fix, or ship light-only until it lands?
