# Spec — Platform data through MCP and API, with strict rate limits

**Status:** proposed, not accepted (drafted 2026-12-07 from Ofri's scope note on intent 17); not built yet. Intent:
[intent.md](intent.md). Serves KR5 in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0002](../../../docs/adr/0002-hosted-api.md),
[ADR 0003](../../../docs/adr/0003-buyer-data.md), [ADR 0004](../../../docs/adr/0004-auth-billing.md). Builds on intent
18 (keys, usage, `/mcp`), 22 (Demand data) and 23 (Verified data). Terms: Buyer, Demand data, Citation.

## Requirements

- **R1 What is queryable, by tier.** Every number below is a (hypothesis) until someone pays for it.

  | Data                                  | Source                | Free key                             | Paid key                  |
  | ------------------------------------- | --------------------- | ------------------------------------ | ------------------------- |
  | Rules, estimate, law changes          | intent 17 package     | yes (also offline, no key, no limit) | yes                       |
  | Demand data counts                    | `demand_monthly` (22) | county level, months 3 or more ago   | county, zip-3, price band |
  | Verified data trends                  | `field_values` (23)   | no                                   | yes                       |
  | Source snapshots, Scenarios, consents | 15, 16, 26            | never                                | never                     |

- **R2 One way in.** Platform data is served only by the hosted API of intent 18: `GET /v1/demand`, `GET /v1/trends`
  and the same as tools on its `/mcp`. The stdio server of intent 17 gains `florida_demand` and `florida_trends`,
  which call the hosted API with `LANAI_API_KEY` and, without one, return how to get a key. The rules tools stay offline.
- **R3 Keys.** Spec 18 R3 keys (Bearer, SHA-256 stored, revocable). No platform data without a key. A key's tier is its
  account's Stripe plan, read when the key is checked, so a downgrade applies on the next call.
- **R4 Strict rate limits.** Every hosted call takes from four counters; the first one empty answers 429:

  | Scope                 | Free                               | Paid                    |
  | --------------------- | ---------------------------------- | ----------------------- |
  | Per key, burst        | 1 per second, 5 burst              | 10 per second, 20 burst |
  | Per key, data per day | 50 data calls                      | 5,000 data calls        |
  | Per key, month        | 1,000 calls (spec 18)              | plan quota (spec 18)    |
  | Per IP, failed auth   | 10 per 10 min, then blocked 15 min | same                    |

- **R5 One error shape.** Over a limit: HTTP 429, `Retry-After` in seconds, and an RFC 9457 body
  `{ type: "https://lanai.homes/errors/rate-limited", title, status: 429, detail, scope: "burst" | "day" | "month" | "ip", limit, reset }`
  with `reset` an ISO time. Every response carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` for
  the tightest scope. No key or a bad key: 401, same body shape with `type …/unauthorized`. A tier without the data
  set: 403, `type …/upgrade` and the pricing link. Over MCP the tool result has `isError: true` and the same JSON.
- **R6 Where the counters live.** One table `lanai_rate_counters (scope, subject, window_start, count)` in Supabase,
  RLS on, service role only, and one function `lanai_take(scope, subject, limit, window)` that increments with
  `insert … on conflict do update … returning count`, so one round trip decides the call. `subject` is the key hash or
  the IP hash, never the raw value. Rows older than 2 days are deleted daily. The spec 18 `usage` rows stay the billing
  and monthly source. ponytail: Postgres caps out near a few hundred calls a second; move the burst counter to an
  edge KV when traffic says so.
- **R7 Privacy floor (ADR 0003).** Only aggregates of 10 or more distinct Buyers; a smaller cell is suppressed (`null`
  with `suppressed: true`), never rounded. Queries take only enumerated dimensions (county, zip-3, price band, Home
  type, month), never a free filter, so overlapping slices cannot be subtracted to isolate a Buyer. No zip-5, no row
  data, no Closing Disclosure field, no identity. Usage rows store no query values.
- **R8 Every number keeps its basis.** Data results carry `source` (data set and month), `verifiedOn` (the refresh
  date) and the closing-agent note, so check:mcp's Citation rule (17 R4) still holds.

## Steps

1. **Check first.** `scripts/check-limits.ts`, `"check:limits"`, tests: a 6th call in one second on a free key gets
   the R5 body, a 51st data call in a day gets `scope: "day"`, an 11th failed auth from one IP gets `scope: "ip"`, a cell
   of 9 Buyers comes back suppressed, a free key asking for Verified data gets 403. Proof: `npm run check:limits` fails.
2. **Counters.** Migration for `lanai_rate_counters` and `lanai_take`; check:auth covers RLS and the prefix. Proof:
   `npm run check:auth`.
3. **Limiter.** One module in the hosted API (18) in front of every route and `/mcp`, R4 and R5. Proof:
   `npm run check:limits` (limiter cases).
4. **Data endpoints.** `/v1/demand`, `/v1/trends` and their `/mcp` tools with the R1 tier gate and R7 floor. Proof:
   `npm run check:limits && npm run check:mcp`.
5. **Package tools.** `florida_demand` and `florida_trends` in the stdio server (R2). Proof: `npm run check:mcp`.
6. **Docs.** Both READMEs and the API docs state R1, R4 and R5. Proof: `npm run check:practices`.

## Checks

**Check:** `npm run check:limits`. Red on today's code: there is no limiter and no data endpoint.

## Needs a human

- Ofri accepts this spec (the gate) and the tier table in R1 and R4.
- Counsel: releasing Demand data to third parties waits for counsel per ADR 0003; the API Terms are **Needs
  professional sign-off** (register row to add).

## Open decisions

| Decision                                 | Default taken unless Ofri says otherwise                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| New intent or a step in 17               | New intent: the data and limits live in the hosted API (18), not the stdio package |
| Counter store                            | Postgres table and function in Supabase, no Redis (no new service)                 |
| Schema `lanai` or `public` with `lanai_` | `public` with the `lanai_` prefix, as the existing migrations and check:auth do    |
| The numbers in R1 and R4                 | As written, all (hypothesis)                                                       |
| Free tier sees Demand data               | County level, 3 or more months old; Verified data paid only                        |
| Anonymous hosted calls                   | None: every hosted call needs a key; the offline package needs none                |
| Query shape                              | Enumerated dimensions only, no free filters                                        |
| IP stored for limits                     | Salted hash, kept 2 days                                                           |

## Out of scope

Buyer personal data, Scenarios, consents, Closing Disclosure fields, source snapshots, bulk export, webhooks, and
per-customer custom limits (a paid plan can raise them later).
