# Intent — Rules package and MCP server

**Status:** approved · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR5 in [../../GOALS.md](../../GOALS.md).

## What is wanted

The Florida rules as an npm package and an MCP server, so AI assistants answer home-cost questions with Lanai's citations.

## Why now

It moves KR5. Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers and Guides; see the Constraints for which apps and services change. Terms: [GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git; Buyer data follows [ADR 0003](../../../docs/adr/0003-buyer-data.md).

## Success criteria

An assistant calling the MCP server returns a cited Estimate.

## Open questions

- Package name and license terms for business use.
