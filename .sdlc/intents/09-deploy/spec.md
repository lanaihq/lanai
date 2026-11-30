# Spec — Live at lanai.homes and calculator.florida.lanai.homes

## Requirements

- **R1** `vercel.json` per app (clean URLs, security headers: CSP, HSTS, X-Content-Type-Options, Referrer-Policy).
- **R2** DNS: A @ → Vercel, CNAME www and calculator.florida → `cname.vercel-dns.com`.
- **R3** `scripts/check-live.mjs`: GET both URLs, expect 200, the page's `<title>`, and the headers of R1.

## Design

Projects linked to lanaihq/lanai with root directories per app. Production branch `main`; previews per PR.

## Verification

**Check:** `npm run check:live`

## Rejected alternatives

Cloudflare Pages: free SSL does not cover the two-level subdomain.

## Out of scope

Supabase production secrets (human).
