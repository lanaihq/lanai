# Spec — lanai.homes landing page

## Requirements

- **R1** `apps/site/index.html`: hero (offer), "How it works" (three steps), "Florida first", "Built on our own
  packages", footer with legal links.
- **R2** `apps/site/terms/` and `apps/site/privacy/` from 06.
- **R3** Test `test/site.test.mjs`: one `<h1>`, `<main>`, every `<img>` has `alt`, every internal link resolves to a
  file, the calculator link is present.

## Design

One HTML file and the shared `app.css`. No JS.

## Verification

**Check:** `npm test && npm run check:site`

## Rejected alternatives

A site builder: a build step for one page.

## Out of scope

Blog, other states.
