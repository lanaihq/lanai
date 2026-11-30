# Spec — Teaser and signed-in full report

## Requirements

- **R1** `auth/blocked-domains.txt` (privaterelay.appleid.com, duck.com relay, SimpleLogin, Firefox Relay, common
  disposable domains) and `auth/hook.sql`: a Postgres before-user-created hook that rejects a blocked domain or
  `email_verified = false`.
- **R2** `supabase/migrations/`: `scenarios` and `consents` (exact text, time, IP, user agent) with RLS by `auth.uid()`.
- **R3** `gate.js`: teaser view without a session; full view with one. Sign-in buttons for the four providers only.
- **R4** Consent checkbox unticked, separate from sign-in, text stored verbatim.
- **R5** Tests: `isBlocked()` mirrors the SQL list; teaser markup holds no full-only line ids.

## Design

Supabase JS from its CDN ESM build pinned by version and SRI hash (no bundler). The domain list is one file read by both
the test and a script that generates the SQL array.

## Verification

**Check:** `npm test && npm run check:auth`

## Rejected alternatives

Email magic links: they allow relay addresses and add a mail provider.

## Out of scope

Paid tiers; pricing stays (hypothesis).
