# Intent — Hosted API and billing

**Status:** proposed · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR5 in [../../GOALS.md](../../GOALS.md).

## What is wanted

A hosted API over the rules package with metered keys and Stripe billing (ADR 0002, 0004).

## Why now

It moves KR5. Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers and Guides; see the Constraints for which apps and services change. Terms: [GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git; Buyer data follows [ADR 0003](../../../docs/adr/0003-buyer-data.md).

## Success criteria

A paying customer calls the API with a key.

## Open questions

- Needs Lanai LLC and a Stripe account.
