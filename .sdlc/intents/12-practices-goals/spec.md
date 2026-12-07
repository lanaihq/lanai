# Spec — Interlace practices, goals and VRT

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR7 in
[../../GOALS.md](../../GOALS.md). Terms: Buyer, Guide, Estimate, Cost line ([GLOSSARY.md](../../../GLOSSARY.md)).

Most of the intent is on main already: the grill-me, grill-with-docs, plan and domain-modeling skills, `GLOSSARY.md`,
`GOALS.md` with a KR table, `browserslist` in `package.json`, and `vrt/` with chromium, webkit and firefox projects
running axe. This spec closes what is left: a KR that names no number still passes, the presubmit time is not
measured, and VRT is not a required check on pull requests.

## Requirements

- **R1 Skills present.** `check:practices` fails when any of `.claude/skills/{plan,grilling,grill-me,grill-with-docs,
domain-modeling}/SKILL.md` is missing (on main; kept as a regression test).
- **R2 Glossary.** `check:practices` fails when `GLOSSARY.md` is missing or `CLAUDE.md` does not point to it (on main),
  and when a term in bold in an intent's "Domain terms" or a spec's "Terms:" line is not a term in `GLOSSARY.md` (new).
- **R3 Measurable KR.** A KR row fails when its target holds no number (a digit or "top N"), or its date is not
  `YYYY-MM-DD`. Today the check accepts any non-empty cell.
- **R4 Roadmap rows.** A roadmap row without an `intent.md` fails (on main), and so does a row whose Check cell is
  neither a backticked command nor `set in its spec` (new), so the Check column stays runnable.
- **R5 VRT on both apps.** `vrt/pages.spec.mjs` covers lanai.homes and the calculator at 375 px and 1280 px, light and
  dark, with axe WCAG 2.1 AA on all three engines and screenshots on chromium and webkit. `vrt.yml` is a required
  status check on `main`.
- **R6 Presubmit under 5 minutes.** `scripts/presubmit-time.ts` runs `npm run ci:local` and records wall time;
  `control-bands.json` gains `presubmit-seconds` with `max: 300`. The weekly `control-bands.yml` run fails above it,
  and a breach writes a new `intent.md`, as AI-SDLC.md's Maintain stage says.
- **R7 KR7 baseline.** GOALS.md KR7's baseline becomes the measured presubmit seconds and the share of the last 20
  merged pull requests with VRT and axe green.

## Design

Extend `scripts/check-practices.ts` (R2–R4) and `scripts/control-bands.ts` (R6); no new check command. The VRT suite
exists; R5 only adds the missing viewport and scheme cases and branch protection.

Rejected: a separate `check:goals` script, because `checkGoals` already reads the same table.

## Steps

Each step's command fails before the step and passes after it.

1. **KR targets.** `checkGoals` in `scripts/check-practices.ts`; mutation cases in `scripts/check-practices.test.ts`:
   a target of "more", a date of "Q1" (R3). Proof: `npx tsx --test scripts/check-practices.test.ts`.
2. **Glossary terms.** `checkGlossary` reads each intent and spec's terms line and fails on a term missing from
   `GLOSSARY.md`; a test plants an unknown term (R2). Proof: same command, then `npm run check:practices`.
3. **Roadmap Check cell.** `checkGoals` rejects a Check cell that is neither a backticked command nor `set in its
spec` (R4). Proof: same test file.
4. **VRT cases.** `vrt/pages.spec.mjs` adds 375 px and dark cases; `npm run vrt:update` writes the baselines (R5).
   Proof: `npm run check:vrt`.
5. **Required check.** Branch protection on `main` lists `vrt`; `scripts/check-practices.ts` reads it with
   `gh api repos/:owner/:repo/branches/main/protection` when `GH_TOKEN` is set and fails if `vrt` is absent (R5).
   Proof: `npm run check:practices` in CI.
6. **Presubmit band.** `scripts/presubmit-time.ts`, band `presubmit-seconds` in `.sdlc/bands/control-bands.json`, a
   test that a 301 s sample breaches it (R6). Proof: `npx tsx --test scripts/*.test.ts`.
7. **Baseline.** GOALS.md KR7 baseline from step 6's first run and the last 20 pull requests (R7). Proof:
   `npm run check:practices`.

## Checks

**Check:** `npm run check:practices && npm run check:vrt`

Red on today's code: the step 1–3 mutation tests fail because `checkGoals` accepts any non-empty target and any Check
cell. `check:vrt` needs Docker; CI runs it in `vrt.yml`.

## Needs a human

- Ofri signs off the KR targets once baselines exist (the intent's open question).
- Ofri accepts the new VRT baselines (`npm run vrt:update` output) and adds `vrt` as a required check in the GitHub
  branch protection settings (repository admin).

## Open decisions

- **KR targets marked (hypothesis).** Default: keep them until the baseline is measured, then Ofri resets each in one
  GOALS.md edit.
- **Presubmit band.** Default: `ci:local` wall time on the CI runner, not a laptop, so Sophos scans do not count.
- **Firefox screenshots.** Default: axe and overflow only on firefox, as `vrt/pages.spec.mjs` does today; add
  screenshots if a Gecko-only bug ships.

## Out of scope

The visual redesign (intent 11), new key results, Lighthouse scores (intent 11 sets those).
