# Spec — Interlace UI in Lanai

## Requirements

- **R1** `vendor/interlace/` holds the CSS files with a banner `/* @interlace/ui <version> <path> */`.
- **R2** `scripts/interlace-vendored.mjs` fetches each file from interlace `origin/main` (`git show` when a checkout is
  present, else raw GitHub) and exits 1 on any byte difference.
- **R3** Verify the CSS works without Tailwind; if it does not, open an interlace intent/PR and record it.
- **R4** `docs/interlace-feedback.md` lists each upstream item with its link and state.

## Design

Copy whylikedis's checker, trimmed to CSS. Lanai-specific styles sit in one `app.css` that uses Interlace tokens only.

## Verification

**Check:** `npm run check:interlace`

## Rejected alternatives

React plus a bundler for the shadcn components: breaks the no-build rule for two static pages.

## Out of scope

Publishing `@interlace/ui` to npm.
