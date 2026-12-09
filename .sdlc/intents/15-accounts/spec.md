# Spec — Accounts and saved Homes

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); shipped 2026-12-07 on branch sdlc/15-accounts-build (Supabase Auth setup, privacy sign-off and pg_cron wait on a human). Intent: [intent.md](intent.md). Serves KR4
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md),
[ADR 0004](../../../docs/adr/0004-auth-billing.md). Builds on intent 05 (sign-in gate) and intent 16 (consent). Terms:
Buyer, Guide, Home, Estimate, Teaser, Full report ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Sign-in after the Teaser.** The Teaser stays free and anonymous. "Save this Home" and "See the Full report" ask
  for sign-in with Supabase Auth: magic link and Google at launch (the intent's open question). The `account` consent
  (intent 16) is asked on that screen, unticked.
- **R2 Saved Homes and Estimates.** Tables `homes` and `estimates` in schema `lanai`, RLS on, rows readable and writable
  only by their owner: the inputs, the engine version, the rule versions used and the totals. No document files.
- **R3 Share with a Guide.** A Buyer shares one Estimate with a Guide by email address. The Guide signs in to read it
  (read-only) and sees only what was shared. A `shares` table records grant and revoke; revoking removes access at
  once. Sharing asks the `share_with_guide` consent.
- **R4 Delete my data.** The account page deletes the account and every row it owns within 30 days, and says so.
- **R5 Conversion metric.** `count.js` gains `signin_prompt` and `signin_done` (no email, no user id), so KR4 is Teaser
  viewers who sign in ÷ Teaser viewers.
- **R6 Static apps stay static.** The calculator talks to Supabase with the public anon key and RLS only; no server code
  in `apps/`. CSP `connect-src` stays `'self' https://*.supabase.co`.
- **R7 Legal.** Terms and Privacy v2 (intent 16) cover accounts before R1 goes live; the account and sharing screens'
  wording is marked **Needs professional sign-off** until register rows 2 and 3 are signed.

## Design

Supabase Auth with `@supabase/supabase-js` loaded from the same origin as a vendored ES module (no npm runtime
dependency in the app; pinned and hashed like the Interlace files). `apps/florida-calculator/account.js` holds sign-in,
save, share and delete. RLS policies live in `supabase/migrations/`; `scripts/auth.ts` (check:auth) already checks RLS
on every table, and gains cases for the new ones.

Rejected: Auth0 or Clerk (another vendor for what Supabase already does, ADR 0004). Rejected: storing Estimates in
`localStorage` only: lost across devices and cannot be shared with a Guide.

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-accounts.ts` and `"check:accounts"`: tables `homes`, `estimates` and `shares` exist
   in a migration with RLS and owner-only policies; a policy test against a local Supabase (`supabase start` in CI)
   proves user A cannot read user B's rows and a revoked Guide reads nothing. Proof: `npm run check:accounts` fails.
2. **Schema.** `supabase/migrations/<date>_accounts.sql` (R2, R3, R4). Proof: `npm run check:accounts && npm run
check:auth`.
3. **Sign-in.** `account.js`, the vendored client, the Teaser's buttons (R1, R6). Proof: `npm test && npm run
check:flow`.
4. **Save and list.** Saved Homes page in the calculator (R2). Proof: `npm test`.
5. **Share.** Share and revoke, Guide's read-only view (R3). Proof: `npm run check:accounts`.
6. **Delete and metric.** Account deletion (R4), `signin_prompt` and `signin_done` (R5), `check:flow`'s event list
   updated. Proof: `npm run check:flow && npm run check:accounts`.

## Checks

**Check:** `npm test && npm run check:accounts`

Red on today's code: `check:accounts` does not exist and no migration defines the three tables.

## Needs a human

- Supabase Auth setup in the dashboard: Google OAuth client, magic-link email sender and domain, redirect URLs (Ofri,
  project owner).
- Privacy sign-off: register rows 2 and 3 before R1 goes live.
- Lanai LLC formed before Buyer data is held (ADR 0001, register row 1).

## Open decisions

- **Magic link only, or Google too.** Default: both at launch; Google is one click for most Buyers, and Apple, GitHub
  and X stay off as intent 05 decided.
- **Guide accounts.** Default: the same Supabase project with a `role` claim; a Guide brokerage asking for SSO moves to
  WorkOS (ADR 0004).
- **Deletion window.** Default: 30 days, so a mistaken deletion can be undone by support.

## Out of scope

Guide workspace features (intent 19), payments (intent 18), Blind lead cards (intent 20), uploads (intent 21).
