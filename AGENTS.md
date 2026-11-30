# Lanai: agent instructions

Lanai builds free Florida real-estate tools for lanai.homes. Source is public, use is not free: the
[Lanai Commercial License](LICENSE) applies, and business use needs a signed agreement.

## Layout

- `apps/site`: the landing site for lanai.homes. Static HTML, no build step.
- `apps/florida-calculator`: calculator.florida.lanai.homes. Static HTML, no build step.
- `legal/`: terms and privacy drafts. `.sdlc/`: roadmap, design, intents (one folder per intent).
- `scripts/`: repo tooling (stdlib only). `evals/`: checks on how well an agent follows these rules.

Apps are added by their intents; see `.sdlc/ROADMAP.md`.

## Rules

- Every calculator rule cites the law it implements (statute, section, date). No citation, no rule.
- Pricing and other confidential numbers are marked `(hypothesis)` until someone pays them.
- Legal text (terms, privacy, disclaimers) needs professional sign-off before it ships. Mark it
  **Needs professional sign-off**.
- No secrets, personal data or client data in git.
- No build step and no runtime dependency for the apps. devDependencies are eslint, oxlint and the
  Interlace ESLint plugins only.

## Commands

- `npm run ci:local`: the one check, mirrors CI and pre-push (lint, test, practices).
- `npm run check:practices`: asserts the repo-practice files exist and parse.
- Never `--no-verify`. The hooks are the gate.

## Working model

Work flows intent, spec, build through `.sdlc/intents/<nn>-<slug>/`. A human accepts at design and at
deploy. A fix is not done until a check would have caught it.

## Git hooks

`npm install` runs `lefthook install` when lefthook is on the PATH (it is not a devDependency). The
commit-msg station also needs `commitlint` on the PATH. Without them no hook runs locally, and
`npm run ci:local` plus the `hooks` workflow are the gate.
