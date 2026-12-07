# Spec — Every number explained

## Requirements

- **R1** `explain` templates on every rule used in the math, six keys: `what`, `why`, `how`, `who`, `change`, `when`.
- **R2** `explain.js` fills templates from the computed line (inputs, rate, base, result) and the rules' dates.
- **R3** Markup: `<details>` per line (native, keyboard and screen-reader friendly), bar as `<meter>`-like CSS width
  with the text value beside it, timeline as an ordered list.
- **R4** Tests: every golden line has six non-empty answers and no `{` left.

## Design

Pure `explainLine(line, rules, today)` returns the six strings; the page renders them. No framework.

## Verification

**Check:** `npm test`

## Rejected alternatives

An LLM writing explanations at runtime: unverifiable, and it costs per view.

## Out of scope

Translation.
