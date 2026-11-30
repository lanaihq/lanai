# Intent — Every number explained

**Status:** approved · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

Each line of the estimate opens to six answers: what it is, why (the law, linked), how it was computed with the user's
own numbers, who receives the money, whether you can change it, and when it changes next. Each line also shows its share
of the monthly cost as a bar, and the report shows a timeline of upcoming rule changes.

## Why now

This is the product's difference: no Florida calculator explains every number with all parameters applied.

## Affected users and systems

Calculator users; screen-reader users get the same answers as text.

## Constraints

Explanations come from the rules' `explain` templates, never hand-written per page. Every line has all six answers or
the test fails.

## Success criteria

The test asserts all six answers render, with no unfilled `{placeholder}`, for every line in the three golden scenarios.

## Open questions

None.
