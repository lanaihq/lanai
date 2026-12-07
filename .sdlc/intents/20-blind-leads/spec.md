# Spec — Blind lead cards

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR5
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md) rule 1 (blind cards,
identity only on the Buyer's click). Builds on intents 15, 16 and 19. Terms: Buyer, Guide, Blind lead card, Estimate
([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Ask for help.** A signed-in Buyer with a saved Estimate presses "Ask a Guide" and chooses what the card shows:
  county, price band, Home type, timeline, and which Cost lines worry them. No name, email, phone, address or exact
  price is ever on a card.
- **R2 Card.** Guides in that county see the card in their workspace (intent 19) and offer an introduction: a short
  note and, if pricing says so, a fee or bid (hypothesis).
- **R3 Buyer chooses.** The Buyer sees the offers with each Guide's name and licence number and accepts at most one.
  Only on that click does the accepted Guide get the Buyer's contact and Estimate (a Share, intent 15). Others get
  "not chosen" and nothing else.
- **R4 Proof.** A test drives the whole flow with fixture accounts and fails if any Guide session, API response,
  email or log line holds the Buyer's identity before the accept click, or ever for a Guide not accepted.
- **R5 Withdraw.** The Buyer can close the card at any time; an accepted Guide's Share can be revoked like any Share.
- **R6 No pay-per-referral before sign-off.** Fees and bids stay off until counsel answers s. 475.25(1)(h), F.S.
  (sharing commissions with unlicensed persons), RESPA section 8 (12 U.S.C. 2607, kickbacks) and TCPA (47 U.S.C. 227)
  for any contact. Card copy and the accept screen are **Needs professional sign-off** (register row 4).

## Design

Table `lead_cards` (blind fields only) and `lead_offers`; RLS lets Guides read cards in their counties and only their
own offers; the Buyer's identity lives in `profiles`, never joined for a Guide until a Share exists.
`scripts/check-leads.ts` runs R4 against the local Supabase: it records every response body for the fixture Guides
and greps them for the fixture Buyer's email, name and phone.

Rejected: masking identity in the UI only (the API would still leak it). Rejected: selling leads per click (the
legal question R6 names).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-leads.ts`, `"check:leads"`, fixture accounts (R4). Proof: `npm run check:leads`
   fails.
2. **Tables and RLS.** `supabase/migrations/<date>_leads.sql`. Proof: `npm run check:auth`.
3. **Card and offers.** UI in the calculator and the Guide workspace (R1, R2). Proof: `npm test`.
4. **Accept and Share.** (R3, R5). Proof: `npm run check:leads`.
5. **Fees** only after register row 4 is signed (R6). Proof: same check.

## Checks

**Check:** `npm test && npm run check:leads`

Red on today's code: no lead cards, no `check:leads`.

## Needs a human

- Attorney sign-off on s. 475.25, RESPA and TCPA (register row 4) before any fee, bid or contact.
- Pricing for offers (hypothesis), decided by Ofri after Guide interviews.

## Open decisions

- **Fee model.** Default: free to offer until sign-off; then a flat fee per offer (hypothesis), never a share of the
  commission.
- **Offers per card.** Default: at most 3, first come.
- **Card lifetime.** Default: 14 days, then closed.

## Out of scope

Messaging between Buyer and Guide inside Lanai; Guide reviews and ratings; lenders bidding.
