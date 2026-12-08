# Roadmap: from Estimates to user-activity data and a tiered MCP

Status: proposal (2026-12-08). It orders work that is already in intents. It adds no new rule. Prices are
`(hypothesis)` until someone pays them.

## 1. Order of work

| #   | Intent                              | Unlocks                                                            | Gate                                                    |
| --- | ----------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------- |
| 1   | 27 Guided steps, steps 1–4 (PR #47) | Quick Estimate in 3 taps; the funnel the rest measures             | Ofri merges, then accepts Deploy                        |
| 2   | 17 Rules package + MCP (stdio)      | Assistants answer with Citations; first channel outside the site   | Spec accepted; npm publish is Ofri's                    |
| 3   | 15 Accounts                         | Saved Homes and Estimates: the first first-party activity          | Spec accepted; Supabase Auth setup                      |
| 4   | 16 Consent                          | Any per-user data use, Warm leads                                  | **Needs professional sign-off** (counsel not yet found) |
| 5   | 27 steps 5–6                        | Advanced mode; profile and saved reports                           | Builds on 15                                            |
| 6   | 18 Hosted API + MCP over HTTP       | Keys, tiers, metering, Stripe                                      | ADR 0002/0004; entity sign-off before paid tiers deploy |
| 7   | 23 Verified data                    | Real premiums and HOA fees, per-field sources                      | Attorney questions in intent 23                         |
| 8   | 26 Data refresh pipeline            | Rules and rates stay current; `florida_law_changes_since` has data | Built; push queued                                      |
| 9   | 28 Platform data                    | Demand data and Verified-data trends via MCP/API, k ≥ 10           | Proposed, not accepted                                  |

## 2. How we reach valuable user-activity data

The north star is Confirmed Estimates per week (GOALS.md). Each stage adds data **without trackers on the site**:

1. **Counts, no identity (now, 27 + 15).** Step reached, Quick Estimate shown, `signin_prompt`, `signin_done`.
   These are aggregate counters with no user id and no cookie, so the drop-off per step is visible.
2. **Our own MCP/API call log (17 → 18).** We record tool, tier, client, latency, error class and response size per
   call. It is server-side and stores no address unless the caller is signed in and consented. This is the earliest
   rich signal: what assistants ask about Florida homes, by county.
3. **Saved Estimates (15).** These are first-party rows a Buyer chose to keep: Home, county, price band, cost lines.
   We do not analyse them per person until consent (16) is signed off.
4. **Verified data (23).** Real premiums and HOA fees from documents parsed in the browser. Only the consented fields
   reach us.
5. **Aggregates for sale (28).** Demand data and trends are released only for groups of 10 or more Buyers. There is
   no raw record and no bulk export.

All of this data lives in Supabase project schema `lanai` (private, RLS on). None of it goes in this repo.

## 3. MCP tools, scopes and tiers

Every law stays free (GOALS.md): a paid tier never hides a law. Tiers gate volume, persistence and aggregates.

| Tool                                               | What it returns                                       | Scope             | Free (stdio, no key)                                           | Free key (1,000 calls/mo) | Guide $29/$79/$299 | Data (28) |
| -------------------------------------------------- | ----------------------------------------------------- | ----------------- | -------------------------------------------------------------- | ------------------------- | ------------------ | --------- |
| `florida_home_cost_estimate`                       | Cost lines with Citations for a price + county        | `estimate:run`    | yes                                                            | yes                       | yes                | yes       |
| `florida_law_for_cost_line`                        | Statute, section, date behind one line                | `law:read`        | yes                                                            | yes                       | yes                | yes       |
| `florida_law_changes_since`                        | Rule changes since a date                             | `law:read`        | yes                                                            | yes                       | yes                | yes       |
| `florida_county_rates`                             | Millage, homestead, surtax per county                 | `law:read`        | yes                                                            | yes                       | yes                | yes       |
| `estimate_save` / `estimate_list` / `estimate_get` | The caller's own saved Estimates                      | `estimates:own`   | –                                                              | yes (signed in)           | yes                | yes       |
| `report_share`                                     | Sends a Full report to a client who consented         | `workspace:write` | –                                                              | –                         | yes                | –         |
| `workspace_clients_list`                           | Guide's clients and their Estimates (intent 19)       | `workspace:read`  | –                                                              | –                         | yes                | –         |
| `demand_by_area`                                   | Count of Estimates by ZIP/county, k ≥ 10              | `demand:read`     | –                                                              | –                         | top tier           | yes       |
| `verified_cost_trends`                             | Premium/HOA trends by county and building age, k ≥ 10 | `trends:read`     | –                                                              | –                         | –                  | yes       |
| Warm leads                                         | –                                                     | –                 | **not on MCP** until 16 is signed off (s. 475.25, RESPA, TCPA) |                           |                    |           |

Ceilings: per-key rate limits per tier `(hypothesis)`, one write path per tool, and nothing that lists people.

## 4. MCP practices taken from PostHog

PostHog runs one of the most-used MCP servers. Its handbook and its write-up of 63M tool calls give these rules.
We apply them at our size:

| PostHog does                                                                                     | Lanai applies                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Streamable HTTP at one URL (`mcp.posthog.com/mcp`), stateless edge + regional servers            | `mcp.lanai.homes/mcp` on the hosted API (18). Keep the stdio npm server (17) as the free, local path, which PostHog lacks; it fits "packages never services"    |
| OAuth first, scoped API key as fallback; project pins are only defaults, scope is enforced (403) | Supabase Auth sign-in for OAuth, scoped keys for servers. Each scope is checked on every call, not just at login                                                |
| Tools are opt-in, declared in YAML with `scopes`; unknown keys fail the build; name lint         | One `tools.json`: name, scope, tiers, read/write. A test fails when a tool lacks a scope or tier, or the name breaks the pattern                                |
| Descriptions come from one source; vague descriptions measurably worsen agent behaviour          | Descriptions live in `tools.json` and quote the Citation format. An eval checks the assistant picks the right tool                                              |
| Input schema budget under 16,384 chars (Claude drops larger); responses capped per client        | A test fails when a schema exceeds the budget. Estimates return lines + Citations, no prose                                                                     |
| Single `exec` tool once there are hundreds of operations; atomic tools compose best              | About 10 atomic tools, one per operation. Revisit `exec` only past ~30                                                                                          |
| `readonly=true` and split read/write; destructive tools need a signed prepare→execute step       | Read-only by default. `estimate_save` and `report_share` are writes; `report_share` needs a confirm step                                                        |
| Typed errors: empty is a result, not an error; 429 with `Retry-After`; HTTP status kept          | Four error kinds: invalid input, tier refusal (says which tier unlocks it), rate limit, server. A 39% same-call retry rate means errors must say what to change |
| Every call logged as an event; watch failure rate, retry loops, bloated responses                | The call log in §2.2 doubles as the MCP health dashboard: error rate per tool, retries, response tokens                                                         |
| Evals in CI exit 1; schema snapshots must be refreshed                                           | Golden questions ("closing costs on a $450k condo in Miami-Dade") with the expected tool and Citations, run in `ci:local`                                       |
| `server.json` version per change, published to the MCP Registry                                  | The same. Publishing under Ofri's name is Ofri's call                                                                                                           |
| Rate limits per credential (480/min, 4,800/h)                                                    | Per key and tier, plus the k ≥ 10 floor, stop scraping and re-identification (28)                                                                               |

Sources: [PostHog MCP FAQ](https://posthog.com/docs/model-context-protocol/faq.md),
[services/mcp README](https://github.com/PostHog/posthog/tree/master/services/mcp),
[Implementing MCP tools](https://posthog.com/handbook/engineering/ai/implementing-mcp-tools.md),
[How AI agents behave: 63M MCP tool calls](https://posthog.com/blog/how-ai-agents-behave).

## 5. Tensions, flagged not dropped

- **Hosted MCP vs "packages never services".** The rules stay in the npm package (ADR 0002); the hosted server only
  wraps it with auth, metering and aggregates. The free path stays local.
- **Call log vs "no trackers".** It is our own server log, not a third-party tracker. It still needs privacy-policy
  text: **Needs professional sign-off**.
- **Lanai is not a lender.** No tool returns a rate quote or underwriting.

## Next actions

- Ofri: merge PR #47 and accept its Deploy; find counsel for intent 16.
- Agent: amend spec 17 (stdio) and spec 18 (HTTP) with §4 as numbered steps and checks, then submit for acceptance.
- Agent: add rows 27 and 28 to `.sdlc/ROADMAP.md`.
