# Spec — Hosted API and billing

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. **Amended 2026-12-08** with R9–R13 and step 4 (MCP practices from PostHog, [roadmap](../../../docs/roadmap-data-and-mcp.md) §4): needs re-acceptance. Intent: [intent.md](intent.md). Serves KR5
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0002](../../../docs/adr/0002-hosted-api.md),
[ADR 0004](../../../docs/adr/0004-auth-billing.md). Wraps intent 17's package. Terms: Estimate, Cost line, Citation,
Law version, Change alert, Guide ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Same package, no server-only rules.** The API imports `@lanai/florida-rules` (intent 17) and adds no rule of its
  own. A test fails if the API's answer differs from the package's on the golden inputs.
- **R2 Endpoints.** `POST /v1/estimate`, `GET /v1/rules?date=`, `GET /v1/changes?since=` and the MCP tools over
  Streamable HTTP at `/mcp`, each returning the package's result with Citations and `verifiedOn`.
- **R3 Keys.** API keys are random 32-byte tokens shown once; only their SHA-256 is stored, in Supabase schema `lanai`
  (table `api_keys`, RLS on, service role only). A key belongs to an account (intent 15), can be revoked, and is sent
  as `Authorization: Bearer`.
- **R4 Metering.** Each call adds one row to `usage` (key hash, endpoint, timestamp, no inputs). A daily job reports
  usage to Stripe as a meter event. Over the plan's quota the API answers 429 with the reset time.
- **R5 Billing.** Stripe Checkout and the Customer Portal; plans are Stripe Prices, so no price lives in code. Prices
  are (hypothesis) until someone pays. Stripe webhooks, signature checked, set the account's plan.
- **R6 Free tier.** A free key with a small monthly quota (hypothesis: 1,000 calls), so AI builders try before paying.
  Every law stays free to read on the site (GOALS.md "Decided").
- **R7 Hosting.** Vercel Functions in a new `apps/api`, the only server code in the repo (ADR 0002's exception).
- **R8 API terms.** The API Terms of Service (acceptable use, no resale of raw outputs, liability limits) are
  **Needs professional sign-off** (register row 1), and nothing is sold until Lanai LLC exists.

- **R9 Tool registry.** One `apps/api/tools.json` lists every MCP tool with its scope, tiers and `readOnly` flag; its
  descriptions are the only source the server sends. A test fails when a tool lacks a scope or tier, its name breaks
  `^florida_[a-z_]+$|^[a-z]+_[a-z_]+$`, or its input schema exceeds 16,384 characters (Claude drops larger tools).
- **R10 Scopes enforced per call.** Each call checks the key's scope and tier, not only at sign-in. A refusal names the
  tier that unlocks the tool. Write tools (`estimate_save`, `report_share`) are off unless the key has a write scope;
  `report_share` needs a confirm step.
- **R11 Typed errors.** Four kinds: invalid input (says which field to change), tier refusal, rate limit (429 with
  `Retry-After`), server error. An empty result is a result, not an error.
- **R12 Call log.** The `usage` row (R4) also records tool, tier, client name, latency, error kind and response size,
  still no inputs. It is the MCP health view: error rate per tool, same-call retries, oversized responses.
- **R13 Evals.** `test/mcp-evals.json` holds golden questions with the expected tool and Citations; `check:api` exits 1
  when one picks the wrong tool or drops a Citation.

## Design

`apps/api/` with one handler per endpoint, a `keys.ts` module (hash, lookup, revoke), a `meter.ts` module (usage row,
Stripe report) and a `billing.ts` module behind one interface each, so Stripe and Supabase stay swappable (ADR 0004).
`scripts/check-api.ts` runs the functions locally against a local Supabase and Stripe's test mode fixtures, and fails
when an endpoint answers without a key, stores a raw key, logs inputs, or disagrees with the package.

Rejected: a key-management vendor (Unkey, Zuplo): one more processor of customer data for what one table does.
Rejected: seat-based pricing: usage is what an API customer understands and what KR5 counts.

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-api.ts`, `"check:api"`, `test/api.test.ts` with a raw key stored, an unauthenticated
   call answered, and an answer that differs from the package. Proof: `npm run check:api` fails.
2. **Endpoints.** `apps/api/` handlers over the package (R1, R2, R7). Proof: `npm test && npm run check:api`.
3. **Keys.** `supabase/migrations/<date>_api_keys.sql` and `keys.ts` (R3). Proof: `npm run check:api && npm run
check:auth`.
4. **MCP registry and errors.** `apps/api/tools.json`, scope check, typed errors, evals (R9–R11, R13).
   Proof: `npm run check:api` (red first on a tool without a scope).
5. **Metering and quota.** `usage` table, `meter.ts` with the call-log fields, 429 on quota (R4, R6, R12). Proof: `npm run check:api`.
6. **Billing.** `billing.ts`, Checkout, Portal, webhook with signature check, in Stripe test mode (R5). Proof:
   `npm run check:api`.
7. **Docs page.** `apps/site/api/index.html`, script-free, with curl examples and the free-tier signup link. Proof:
   `npm run check:site`.
8. **Go live.** Live Stripe keys as Vercel secrets, after Lanai LLC and the attorney's sign-off. Proof:
   `npm run check:live` reaches `/v1/rules`.

## Checks

**Check:** `npm test && npm run check:api`

Red on today's code: no `apps/api`, no `check:api`.

## Needs a human

- Lanai LLC formed and its bank account opened (register row 1, ADR 0001).
- A Stripe account in Lanai LLC's name, with live keys stored as Vercel secrets by Ofri; the agent never handles them.
- An attorney signs the API Terms (register row 1) and the license clause (register row 10).
- Ofri sets the prices in Stripe.

## Open decisions

- **Free quota.** Default: 1,000 calls a month (hypothesis).
- **Paid plans.** Default: two Stripe Prices, a monthly plan with an included quota and metered overage (hypothesis).
- **Where usage lives.** Default: Supabase `usage`, aggregated daily to Stripe; raw rows kept 90 days.

## Out of scope

Guide Pro subscriptions (intent 19 reuses `billing.ts`); other states; an SLA.
