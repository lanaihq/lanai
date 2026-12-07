# Intent — Interlace practices in lanaihq/lanai

**Status:** shipped · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

lanaihq/lanai passes every check of interlace's `ai-sdlc:audit`: CLAUDE.md and AGENTS.md (CLAUDE.md with imports at most
200 lines), `.claude/settings.json` with typescript-lsp, REVIEW.md, `.sdlc/checklist.yaml`, an intents folder,
`npm test` and `npm run ci:local`, lefthook on the burgee hookset, evals, a control-bands workflow, the Interlace ESLint
plugins at their latest major, and a Claude review workflow gated on a secret.

## Why now

Every later milestone lands through these gates. Lanai is also the first product that dogfoods the Interlace packages in
a venture repo, so the setup is part of the product story.

## Affected users and systems

Every contributor and agent working in lanaihq/lanai. The interlace audit's REPOS list.

## Constraints

- No new dependencies beyond the user's own packages, eslint and oxlint (PRINCIPLES rule 2).
- Never `--no-verify`. Node 24 in `.nvmrc`, `engines >=22.18` (native .ts type stripping; raised 2026-11-30).

## Success criteria

The check in spec.md exits 0, and the interlace audit lists lanaihq/lanai with no missing items.

## Open questions

None.
