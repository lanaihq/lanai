# Intent — a calculator people finish

**Status:** proposed · **Opened:** 2026-11-30 · **Owner:** `@ofri-peretz` · Asked by Ofri in chat on 2026-11-30.
Umbrella design: [../../design.md](../../design.md).

## What is wanted

Lanai's edge over other real-estate sites is that we obsess over the user. Every section that makes their numbers more
accurate must be answered, because better answers give them better results and give us better data.

The calculator at calculator.florida.lanai.homes is one long form: about 30 fields and 10 exemption checkboxes on one
page, filled with defaults, next to a panel that shows only sign-in text. Nothing asks the user to engage section by
section, and nothing shows what an unanswered section costs them in accuracy.

The new flow:

- **One section at a time.** The order is loan, property, homestead and exemptions, monthly costs, closing. Each step
  asks one plain question first ("Will this be your main home?"), and the detail opens only when it applies.
- **The totals from the first step.** Monthly payment and cash to close show and update on every answer, so each answer
  visibly changes the result.
- **An accuracy meter.** It shows how much of the estimate rests on the user's own answers rather than our defaults,
  and which unanswered section would move it most ("Add your HOA fee: ±$800/mo").
- **Defaults are visible.** A value the user did not enter is labelled "our assumption" in the totals and the report.
- **Skippable, never blocking.** Any step can be skipped and come back to. The totals stay free (intent 05).
- **The landing page leads into step one.** lanai.homes starts the flow with its first question instead of a button
  over a block of text.

## Why now

Ofri reviewed the live site on 2026-11-30: the layout does not pull people through the sections, and an estimate built
on defaults is worth less to the user and to us.

## Affected users and systems

Visitors to the calculator and lanai.homes: `apps/florida-calculator`, `apps/site`, the report (intent 05).

## Constraints

- No trackers, and no third-party scripts on lanai.homes (intent 08).
- Engagement is measured first-party: anonymous counts per step, with no cookies and no user identifiers.
- Interlace UI (intent 07). Accessible: keyboard, focus order, labelled steps, works without JavaScript for the totals.
- Florida rules and their citations stay unchanged. This intent changes the flow, not the law engine.

## Success criteria

Before any build, the spec sets numbers against a two-week baseline taken from the current page with the same counter:

- the share of sessions that answer each section;
- the share whose estimate rests mostly on their own answers;
- the time until the first total appears.

## Open questions

- **Measurement (decided 2026-11-30, Ofri):** PostHog, project `779633` ("Lanai") in its own org "Lanai", US cloud.
  Calculator only: `persistence: 'memory'`, no cookies or localStorage, autocapture, session replay, heatmaps and
  surveys off, IPs anonymized, cookieless server hash on. Events go through a first-party path on the calculator host
  (a Vercel rewrite to `us.i.posthog.com`), so the CSP `connect-src` stays `'self'`. lanai.homes stays script-free
  (check:site). The public project token is `phc_uZrdP7jT6t4cetx3MFpPErPS2EH9BgMVdPn9BqTLDfZc` (write-only by
  design). The Privacy Notice must name PostHog as a processor before the first event ships: **Needs professional
  sign-off** (attorney).
- **Wizard or one page:** steps behind Next buttons, or one page that opens a section at a time? The spec picks one
  after a quick test with five people.
