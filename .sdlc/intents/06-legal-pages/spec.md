# Spec — Terms and Privacy pages

## Requirements

- **R1** `scripts/render-legal.mjs` turns the two Markdown files into static HTML (headings, lists, tables, links only;
  stdlib, no Markdown library) and is run by `npm run build:legal`; output committed.
- **R2** Footer links on both apps; DRAFT banner while the version string contains "DRAFT".
- **R3** Test: rendered HTML is up to date with the Markdown (re-render and diff).

## Design

A ~60-line converter for the subset the two files use; the test pins that subset.

## Verification

**Check:** `npm test && npm run check:legal`

## Rejected alternatives

A hosted terms generator: third-party dependency, and the text must stay ours.

## Out of scope

Attorney review (human).
