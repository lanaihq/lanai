# Spec — Guide workspace

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR5
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md),
[ADR 0004](../../../docs/adr/0004-auth-billing.md). Builds on intents 15 (accounts), 16 (consent) and 18 (Stripe).
Terms: Guide, Buyer, Estimate, Home, Full report, Cash to close ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Client list.** A signed-in Guide sees the Estimates Buyers have shared with them (intent 15 Shares), newest
  first, with Home, Cash to close and date. A Guide sees only Estimates a Buyer shared; the share can be revoked and
  the row then disappears.
- **R2 Branded report.** A Guide Pro account adds a logo, name and licence number to the printable Full report; the
  Citations and the calculation are unchanged and Lanai's notice stays. The licence number is typed by the Guide and
  shown as typed.
- **R3 Bulk Estimates.** A Guide Pro account uploads a CSV of up to 50 addresses or prices with shared assumptions and
  gets one Estimate per row, computed in the browser by the same engine; nothing in the CSV is stored unless the Guide
  saves a row.
- **R4 Pre-orders first.** Before R2 and R3 are built, the pricing page offers Guide Pro at three tiers, $29, $79 and
  $299 a month (hypothesis), with a Stripe pre-order (refundable, charged at launch). R2 and R3 are built only after
  five pre-orders.
- **R5 Entitlement.** Guide Pro features check the Stripe subscription status stored by intent 18's webhook; a lapsed
  subscription keeps the client list (R1) and hides R2 and R3.
- **R6 Legal.** The Guide terms (who owns the client data, licence-number display under ch. 475, F.S.) are
  **Needs professional sign-off** (register rows 1 and 2).

## Design

`apps/florida-calculator/guide.js` behind the intent 15 session; RLS on `shares` already limits rows to the named
Guide. Branding is CSS variables and one `<img>` on the print stylesheet, so the Report stays one template. Bulk runs
`calc.js` in a loop in the page. `scripts/check-guide.ts` signs in a fixture Guide against the local Supabase, proves
R1 (sees only shared rows, revoked row gone), R3 (50 rows, no network write without save) and R5 (lapsed fixture hides
Pro).

Rejected: a separate Guide app (one engine, one template). Rejected: server-side bulk (data would leave the browser
for no gain).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-guide.ts`, `"check:guide"`. Proof: `npm run check:guide` fails.
2. **Pre-order page.** Pricing page and Stripe pre-order link (R4). Proof: `npm run check:site`.
3. **Client list.** `guide.js` (R1). Proof: `npm run check:guide -- --only list`.
4. **Entitlement.** Read subscription status (R5). Proof: `npm run check:guide -- --only plan`.
5. **Branded report and bulk** after five pre-orders (R2, R3). Proof: `npm test && npm run check:guide`.

## Checks

**Check:** `npm test && npm run check:guide`

Red on today's code: no `guide.js`, no `check:guide`.

## Needs a human

- Pricing: Ofri confirms the three tiers before the pre-order page goes live; they stay (hypothesis).
- Lanai LLC and the Stripe account (intent 18, register row 1).
- Guide terms sign-off (register rows 1 and 2).
- Five pre-orders before R2 and R3 are built.

## Open decisions

- **Tiers.** Default: $29 solo, $79 team of 5, $299 brokerage (hypothesis), changed after interviews.
- **Bulk limit.** Default: 50 rows per run.
- **Pre-order refund.** Default: full refund on request until launch.

## Out of scope

Lead cards (intent 20); CRM integrations; white-label domains.
