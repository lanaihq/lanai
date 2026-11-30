# Spec — Interlace practices in lanaihq/lanai

## Requirements

- **R1** CLAUDE.md (`@AGENTS.md`), AGENTS.md, REVIEW.md, `.sdlc/checklist.yaml`, `.claude/settings.json` enabling
  `typescript-lsp`, `.nvmrc` (24), `.github/CODEOWNERS` (`* @ofri-peretz`), `.github/pull_request_template.md`.
- **R2** `package.json` with `test`, `lint`, `ci:local`, `check:practices`; devDependencies only: eslint ^9, oxlint and
  `eslint-plugin-{browser-security@^3,secure-coding@^6,conventions@^7,import-next@^4,reliability@^5,maintainability@^4,operability@^5}`.
- **R3** `eslint.config.mjs` wires each plugin on its own. Maintainability and operability rules are listed by hand,
  because their `recommended` presets are broken. `.oxlintrc.json` beside it.
- **R4** `lefthook.yml` from burgee `hookset@1.7.0` presets (commit-msg, pre-commit, pre-push), plus
  `commitlint.config.mjs` (conventional commits, `Verified-by:` trailer).
- **R5** Workflows: `ci.yml` (`npm run ci:local`), `lint.yml`, `codeql.yml`, `hooks.yml` (burgee
  `hookset-check.yml@hookset@1.6.0`), `claude-code-review.yml` (skips when `ANTHROPIC_API_KEY` is unset),
  `control-bands.yml`, and `evals/` with at least one eval.
- **R6** An interlace PR adds `lanaihq/lanai` to `scripts/ai-sdlc/audit.mjs` REPOS.

## Design

`scripts/check-practices.mjs` (stdlib only) asserts every file in R1–R5 exists and parses, and that CLAUDE.md plus its
imports is at most 200 lines. `ci:local` = `npm run lint && npm test && npm run check:practices`.

## Verification

**Check:** `npm run ci:local`

## Rejected alternatives

A shared ESLint config package: interlace has none, and a new package for one consumer is speculative.

## Out of scope

Release workflow (nothing is published to npm).
