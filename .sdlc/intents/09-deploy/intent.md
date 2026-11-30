# Intent — Live at lanai.homes and calculator.florida.lanai.homes

**Status:** approved · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

Two Vercel projects on the ofri-peretz team: `lanai-site` (`apps/site`) at lanai.homes and www, and
`lanai-florida-calculator` (`apps/florida-calculator`) at calculator.florida.lanai.homes, both with Vercel certificates.
A smoke check fetches both URLs and asserts the right page and a valid HTTPS response.

## Why now

The user's definition of done is both URLs working.

## Affected users and systems

Vercel, Namecheap DNS (later Cloudflare nameservers).

## Constraints

Merges stay a human gate: until they happen, the domains alias the latest preview of the top `sdlc/*` branch. The
Namecheap parking redirect at @ must be removed by the human if the tool cannot.

## Success criteria

`npm run check:live` exits 0 against the real domains.

## Open questions

Cloudflare nameservers (human).
