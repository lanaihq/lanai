# Intent — Platform data through MCP and API, with strict rate limits

**Status:** proposed, not accepted · **Opened:** 2026-12-07 · **Owner:** `@ofri-peretz` · Serves KR5 in
[../../GOALS.md](../../GOALS.md).

## What is wanted

Ofri, on intent 17: "It is not only about the rules, but also about data that we will allow to query from the
platform, with some strict rate limits". Agents and API clients query Lanai's own aggregate data (Demand data, intent
22; Verified data trends, intent 23) next to the rules, by tier, under limits strict enough that no key can scrape the
platform or re-identify a Buyer.

## Why now

The rules package (17) and the hosted API (18) define tools and keys but no per-second limits, no tier table for data
and no error shape. Building 22 and 23's endpoints without them would ship scraping and differencing risk.

## Not wanted

No Buyer personal data, ever (ADR 0003). No raw records, no bulk export. The rules stay free and offline in the
package.
