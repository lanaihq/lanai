# Lanai: agent instructions

Lanai explains what a home really costs, Florida first. Source is public; business use needs a signed agreement
([LICENSE](LICENSE)).

## Layout

`apps/site` (lanai.homes) and `apps/florida-calculator`: static HTML, no build step. `legal/`: terms and privacy.
`.sdlc/`: goals, roadmap, intents. `docs/adr/`: decisions. `scripts/`: stdlib tooling. `vrt/`: screenshots and axe.

## Rules

- Every calculator rule cites its law (statute, section, date). No citation, no rule.
- Prices and confidential numbers are `(hypothesis)` until someone pays them.
- Legal text is marked **Needs professional sign-off** until a professional signs off.
- No secrets, personal data or client data in git. No runtime dependency in the apps.

## Commands

- `npm run ci:local`: the one check (lint, test, practices); pre-push and CI run it. Never `--no-verify`.
- `npm run check:vrt` (Docker, CI `vrt.yml`); `npm run vrt:update` after an intended visual change.

Work flows intent, spec, build in `.sdlc/intents/<nn>-<slug>/`; a human accepts the spec and the deploy. A fix is
not done until a check would have caught it. Hooks need `lefthook` and `commitlint` on the PATH.
