# Intent — Terms and Privacy pages

**Status:** approved · **Opened:** 2026-11-29 · **Owner:** `@ofri-peretz` · Accepted by Ofri in chat on 2026-11-29
("implement it all"). Umbrella design: [../../design.md](../../design.md).

## What is wanted

`/terms` and `/privacy` on lanai.homes render `legal/terms.md` and `legal/privacy.md`, show version and date, and the
sign-in step records which Terms version was accepted. Both stay marked DRAFT and **Needs professional sign-off** until
a Florida attorney reviews them.

## Why now

Sign-in (05) cannot ask for acceptance without a page to accept.

## Affected users and systems

Every signed-in user; `consents` table.

## Constraints

No legal claim beyond the drafts. Placeholders stay visible as [brackets] until the operator is decided.

## Success criteria

Pages exist, link from every footer, and the test fails if a version in the page differs from the Markdown source.

## Open questions

Legal operator before Interlace LLC forms (2027).
