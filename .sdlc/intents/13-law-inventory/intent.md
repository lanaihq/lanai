# Intent — Every Florida law that touches a Home's cost

**Status:** approved · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR1 in [../../GOALS.md](../../GOALS.md).

## What is wanted

A Law inventory: every statute, rule and county ordinance that changes cash to close or the Monthly total, each with a rule, a Citation and a test, and a check that fails when an inventory item has no rule.

## Why now

It moves KR1. Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers and Guides; see the Constraints for which apps and services change. Terms: [GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git; Buyer data follows [ADR 0003](../../../docs/adr/0003-buyer-data.md).

## Success criteria

100% of inventory items covered, checked in CI.

## Open questions

- Which sources define "every" (Florida Statutes titles, DOR, OIR, 67 counties)?
