# Lanai roadmap — Florida calculator and lanai.homes

Opened 2026-11-29. Definition of done (Ofri, 2026-11-29): calculator.florida.lanai.homes works as a mortgage calculator,
lanai.homes shows what Lanai offers, and the repo runs on the Interlace practices and UI. Umbrella design:
[design.md](design.md).

| #   | Intent                                                | Check                                                  | Needs a human                      |
| --- | ----------------------------------------------------- | ------------------------------------------------------ | ---------------------------------- |
| 01  | [Interlace practices](intents/01-repo-practices/)     | `npm run ci:local`                                     | Merge                              |
| 02  | [Engine port](intents/02-engine-port/)                | `npm test`                                             | Merge                              |
| 03  | [Law sync GitHub Actions](intents/03-law-sync/)       | `npm test && npm run check:law-sync`                   | Merge                              |
| 04  | [Every number explained](intents/04-explanations/)    | `npm test`                                             | Merge                              |
| 05  | [Teaser and full report](intents/05-report-gate/)     | `npm test && npm run check:auth`                       | OAuth apps, secrets, merge         |
| 06  | [Terms and Privacy pages](intents/06-legal-pages/)    | `npm test && npm run check:legal`                      | Attorney sign-off, merge           |
| 07  | [Interlace UI](intents/07-interlace-ui/)              | `npm run check:interlace`                              | Interlace PR reviews, merge        |
| 08  | [lanai.homes landing page](intents/08-landing-page/)  | `npm test && npm run check:site`                       | Merge                              |
| 09  | [Live deploy](intents/09-deploy/)                     | `npm run check:live`                                   | Nameservers, parking redirect      |
| 10  | [A calculator people finish](intents/10-guided-flow/) | `npm test && npm run check:site && npm run check:flow` | Spec approval, privacy sign-off    |
| 11  | [Looks like a product](intents/11-visual-quality/)    | set in its spec                                        | Spec approval, screenshot sign-off |

Order: each `sdlc/<slug>` branch stacks on the one before. The loop (`next.mjs lanaihq/lanai 01-… 09-…`) does one agent
step per pass and commits a progress note, so any session can resume from git. Until the human merges, the domains alias
the preview of the top branch.
