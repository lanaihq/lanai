# Intent — Interlace practices, goals and VRT

**Status:** approved · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR7 in [../../GOALS.md](../../GOALS.md).

## What is wanted

Adopt grill-me, grill-with-docs, plan and domain-modeling; a GLOSSARY.md; GOALS.md with measurable key results; a browserslist; VRT and axe in chromium, webkit and firefox; FAST-CI presubmit under 5 minutes.

## Why now

It moves KR7. Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers and Guides; see the Constraints for which apps and services change. Terms: [GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git; Buyer data follows [ADR 0003](../../../docs/adr/0003-buyer-data.md).

## Success criteria

`npm run check:practices` fails on a missing glossary, an unmeasurable KR or a roadmap row without an intent; `npm run check:vrt` passes on both apps.

## Open questions

- Are the KR targets marked (hypothesis) right once baselines exist?
