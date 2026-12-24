# Lanai roadmap — Florida calculator and lanai.homes

Opened 2026-11-29. Definition of done (Ofri, 2026-11-29): calculator.florida.lanai.homes works as a mortgage calculator,
lanai.homes shows what Lanai offers, and the repo runs on the Interlace practices and UI. Umbrella design:
[design.md](design.md). Since 2026-12-06 intents 12 and on serve [GOALS.md](GOALS.md).

| #   | Intent                                                             | Check                                                  | Needs a human                                      |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------ | -------------------------------------------------- |
| 01  | [Interlace practices](intents/01-repo-practices/)                  | `npm run ci:local`                                     | Merge                                              |
| 02  | [Engine port](intents/02-engine-port/)                             | `npm test`                                             | Merge                                              |
| 03  | [Law sync GitHub Actions](intents/03-law-sync/)                    | `npm test && npm run check:law-sync`                   | Merge                                              |
| 04  | [Every number explained](intents/04-explanations/)                 | `npm test`                                             | Merge                                              |
| 05  | [Teaser and full report](intents/05-report-gate/)                  | `npm test && npm run check:auth`                       | OAuth apps, secrets, merge                         |
| 06  | [Terms and Privacy pages](intents/06-legal-pages/)                 | `npm test && npm run check:legal`                      | Attorney sign-off, merge                           |
| 07  | [Interlace UI](intents/07-interlace-ui/)                           | `npm run check:interlace`                              | Interlace PR reviews, merge                        |
| 08  | [lanai.homes landing page](intents/08-landing-page/)               | `npm test && npm run check:site`                       | Merge                                              |
| 09  | [Live deploy](intents/09-deploy/)                                  | `npm run check:live`                                   | Nameservers, parking redirect                      |
| 10  | [A calculator people finish](intents/10-guided-flow/)              | `npm test && npm run check:site && npm run check:flow` | Spec approval, privacy sign-off                    |
| 11  | [Looks like a product](intents/11-visual-quality/)                 | `npm run check:site && npm run check:look`             | Spec approval, screenshot sign-off                 |
| 12  | [Practices and goals](intents/12-practices-goals/)                 | `npm run check:practices && npm run check:vrt`         | Goals sign-off, VRT baselines                      |
| 13  | [Florida law inventory](intents/13-law-inventory/)                 | `npm test && npm run check:law-inventory`              | Spec approval, LegiScan key, professional sign-off |
| 14  | [Estimate for a specific Home](intents/14-home-estimate/)          | `npm test && npm run check:home`                       | Spec approval, county data terms                   |
| 15  | [Accounts and saved Homes](intents/15-accounts/)                   | `npm test && npm run check:accounts`                   | Supabase Auth setup, privacy sign-off              |
| 16  | [Consent and privacy v2](intents/16-consent/)                      | `npm run check:consent -- --signed`                    | Counsel named, attorney sign-off                   |
| 17  | [Rules package and MCP server](intents/17-rules-mcp/)              | `npm test && npm run check:mcp`                        | npm publish, IP attorney sign-off                  |
| 18  | [Hosted API and billing](intents/18-hosted-api/)                   | `npm test && npm run check:api`                        | Lanai LLC, Stripe, attorney sign-off               |
| 19  | [Guide workspace](intents/19-guide-workspace/)                     | `npm test && npm run check:guide`                      | Pricing, Lanai LLC, Stripe                         |
| 20  | [Blind lead cards](intents/20-blind-leads/)                        | `npm test && npm run check:leads`                      | Attorney sign-off, pricing                         |
| 21  | [Accuracy loop](intents/21-accuracy-loop/)                         | `npm test && npm run check:accuracy`                   | Privacy sign-off, 30 closings                      |
| 22  | [Demand data](intents/22-demand-data/)                             | `npm test && npm run check:demand`                     | Attorney sign-off                                  |
| 23  | [Verified data](intents/23-verified-data/)                         | `npm test && npm run check:provenance`                 | Attorney sign-off, five Buyers                     |
| 24  | [Buyer hooks](intents/24-buyer-hooks/)                             | `npm run check:buyer-hooks`                            | Five Buyer interviews                              |
| 25  | [Report evals](intents/25-report-evals/)                           | `npm run check:evals`                                  | Reviewer for disagreements                         |
| 26  | [Data refresh pipeline](intents/26-data-refresh-pipeline/)         | `npm run check:data-refresh`                           | Repo secrets, Claude GitHub App                    |
| 27  | [Step by step, one tap at a time](intents/27-guided-steps/)        | `npm test && npm run check:steps`                      | Spec approval                                      |
| 28  | [Platform data with strict rate limits](intents/28-platform-data/) | `npm test && npm run check:limits`                     | Spec acceptance (proposed, not accepted)           |

Order: each `sdlc/<slug>` branch stacks on the one before. The loop (`next.mjs lanaihq/lanai 01-… 09-…`) does one agent
step per pass and commits a progress note, so any session can resume from git. Until the human merges, the domains alias
the preview of the top branch.
