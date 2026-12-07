# Intent — Report evals

**Status:** approved · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR1 and KR3 in [../../GOALS.md](../../GOALS.md).

## What is wanted

The AI-native SDLC already checks the code (`ci:local`, VRT, axe, the `provedone` receipt, the two human gates). This
intent checks the reports themselves, as an eval suite that runs in CI and blocks a release:

1. **Golden closings.** Every Closing Disclosure a Buyer shares (intents 21 and 23) becomes a case: the same
   inputs, and the expected cash to close within tolerance. Identity is stripped; only numbers are stored.
2. **Independent recomputation.** A second agent reads only the statute and rule text and computes each line on its
   own. Any disagreement goes to a human; the engine never grades itself.
3. **Citation integrity.** Every number in a report points to a law version whose fingerprint is current (intent 13).
   A stale or missing one blocks the release.
4. **Property tests.** For example: a higher price never lowers doc stamps, a homestead exemption never raises tax,
   and the order of cost lines never changes the total.
5. **Value checks.** Whether the Buyer acted on what we flagged, whether the lender refunded a fee, and whether the
   Guide closed. These measure that a report helped, not only that it was right.
6. **Maintain closes the loop.** When the median gap goes above KR3's band, a new `intent.md` is written, as
   AI-SDLC.md prescribes.

## Why now

"Verified" is the claim Lanai sells and the asset an acquirer audits. Without evals it is a slogan. Order and
dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers, Guides, MCP and API customers; the engine, CI, and the law inventory. Terms:
[GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git: golden cases hold numbers only. The recomputing agent never sees the engine's code or answer.

## Success criteria

- `npm run check:evals` exits non-zero when any golden case misses its tolerance, any Citation is stale, or any
  property fails, and it is proven red on a seeded wrong rule before it is trusted.
- A disagreement between the engine and the second computation opens a review item instead of passing.

## Open questions

- Tolerance per line: the default is the TRID tolerance for that fee, and 2% of cash to close overall.
- Who reviews disagreements: the title agent or attorney who signs off intent 13.
