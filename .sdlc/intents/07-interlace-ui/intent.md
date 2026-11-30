# Intent — Interlace UI in Lanai

**Status:** approved · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

Both apps style themselves with the Interlace UI: vendored `base.css` and `page/preflight.css` from `@interlace/ui` with
the Lanai brand tokens, checked byte for byte against Interlace main by `interlace-vendored.mjs`, as whylikedis does.
Gaps found while building (for example, the CSS assuming Tailwind, or a component missing as plain HTML) go upstream as
interlace PRs or intents, and Lanai adopts what Interlace releases.

## Why now

The user asked to leverage the Interlace UI and improve it in the loop, as was done for whylikedis.

## Affected users and systems

lanaihq/lanai apps; ofri-peretz/interlace (upstream PRs).

## Constraints

No build step, so only CSS and tokens are vendored, not React components. No new hues (ventures brand kit).

## Success criteria

The vendored check passes, both apps render with Interlace styles, and each gap found has an interlace PR or intent link
recorded in `docs/interlace-feedback.md`.

## Open questions

None.
