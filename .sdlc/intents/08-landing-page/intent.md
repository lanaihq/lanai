# Intent — lanai.homes landing page

**Status:** shipped · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

lanai.homes says what Lanai offers: home costs explained, every number cited to its law (lines in [docs/messaging.md](../../../docs/messaging.md)). It leads to the
calculator, states that Florida is the first state while the product is built, and shows that Lanai is built on our own
open packages (the Interlace ESLint plugins and UI), each with a link.

## Why now

The domain is live and must not show a parking page.

## Affected users and systems

Visitors to lanai.homes; `apps/site`.

## Constraints

Static HTML, Interlace UI, accessible (one h1, landmarks, contrast), no trackers. Claims about the packages are measured
or left out (PRINCIPLES rule 4).

## Success criteria

The page passes the lint and the a11y test and links to calculator.florida.lanai.homes, /terms and /privacy.

## Open questions

None.
