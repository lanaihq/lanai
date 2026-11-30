# Intent — Teaser and signed-in full report

**Status:** approved · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

Anyone sees a teaser (monthly total, the three biggest lines, one explanation). The full report (every line, every
explanation, the timeline, saved scenarios, download) needs sign-in with Google, Facebook, Microsoft or LinkedIn through
Supabase Auth. Apple, GitHub and X are not offered. A before-user-created hook refuses relay and disposable domains
(`auth/blocked-domains.txt`) and unverified email. Contact consent is a separate, unticked box (TCPA, s. 501.059 F.S.).

## Why now

The user asked for a real email from everyone who sees the full report.

## Affected users and systems

Supabase project (auth, `scenarios`, `consents`), OAuth apps at four providers.

## Constraints

- The engine is public JS, so the gate is a UX gate, not a security boundary. `ponytail:` comment names the upgrade
  path: an edge function computing the full report.
- OAuth app registration and secrets need the human; the code ships with providers disabled until secrets exist.

## Success criteria

Tests prove the blocklist refuses relay and unverified addresses and the teaser never renders full-report lines without
a session. The live sign-in works once the human adds provider secrets.

## Open questions

Which providers have secrets by launch (the human registers the OAuth apps).
