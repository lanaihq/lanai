# Spec — a calculator people finish

**Status:** approved by Ofri in chat on 2026-11-30 ("Approve spec 10"). Built: R1, R2, R9 (phase 1), R4–R7 (2026-12-01) and R8 (2026-12-07). R3 (the counting deploy with the form/steps baseline) waits on the attorney: row 3 of [docs/legal/sign-offs.md](../../../docs/legal/sign-offs.md); counting stays off until then. Intent: [intent.md](intent.md).

## Requirements

- **R1 Counter first.** `apps/florida-calculator/count.js` (about 20 lines, no SDK) posts anonymous events with
  `navigator.sendBeacon` to `/ingest/i/v0/e/`, which `vercel.json` rewrites to `https://us.i.posthog.com/i/v0/e/`.
  Each event carries the project token, a random `distinct_id` made per page load and kept in memory only, and
  `$process_person_profile: false`. No cookies, no storage, no field values, no URL query. CSP `connect-src` stays
  `'self' https://*.supabase.co`.
- **R2 Events.** `step_open {step}`, `step_answered {step}`, `first_total {ms}`, `estimate_done {own_share}` where
  `own_share` is the share of inputs the user entered (0–1, two decimals). Nothing else is sent.
- **R3 Baseline (reordered 2026-11-30).** The counter only measures; it does not raise engagement, and it cannot send
  until R9 has attorney sign-off, so a two-week wait would block R4–R8 on a lawyer. R4–R8 build now. Each event
  carries `flow: "form" | "steps"`, and the deploy that turns counting on serves the old form to half of sessions
  for two weeks: that half is the baseline, measured at the same time as the new flow.
- **R4 Flow.** One page; each section (loan, property, homestead and exemptions, monthly costs, closing) is a
  `<details>` opened one at a time, each led by one plain question. Native `<details>` keeps it working without
  JavaScript and needs no step router.
- **R5 Live totals.** Monthly payment and cash to close sit in a sticky bar (bottom on phones, side on desktop) from the
  first answer, and update on every input.
- **R6 Accuracy meter.** "N of 5 sections are your answers" plus the unanswered section that moves the total most, worked
  out by rerunning the engine with that section's default at ±20 %.
- **R7 Our assumptions.** Every default value shows "our assumption" next to it in the totals and the report until the
  user changes it.
- **R8 Landing page.** lanai.homes asks the first question as a plain `<form method="get">` to the calculator
  (`?price=`), so it stays script-free.
- **R9 Privacy.** The Privacy Notice names PostHog and lists the R2 events. **Needs professional sign-off** before R1
  goes live.

## Design

`count.js` is loaded only by the calculator. The engine (`calc.js`) is unchanged: R6 calls it with substituted inputs.
Section state ("answered" = any field in it changed from its default) lives in `app.js`.

## Verification

**Check:** `npm test && npm run check:site && npm run check:flow`

`check:flow` (new, `scripts/check-flow.ts` with mutation tests in `test/flow.test.ts`) fails when:

- the page's steps are out of the R4 order (the `<details>` form of each step is checked once R4 lands);
- `count.js` sends a property outside the R2 list, uses `document.cookie` or `localStorage`, or posts anywhere but
  `/ingest/`;
- `vercel.json` lacks the `/ingest` rewrite or its CSP `connect-src` names `posthog.com`;
- the totals bar is missing, or a default value is shown without "our assumption" (added with R5 and R7).

check:site keeps the landing page script-free and gains a test that the R8 form targets the calculator.

## Success

Measured against the `flow: "form"` half (R3): each section answered by ≥ +20 points over it, `own_share ≥ 0.6` in half of
completed sessions, median `first_total` under 10 s.

## Rejected alternatives

- **Wizard with Next buttons:** needs JS to work at all and hides the totals' reaction to earlier answers.
- **posthog-js SDK:** 50 kB and a third-party script for four events.
- **Vercel Analytics custom events:** paid tier for custom events, and no per-step funnel.

## Out of scope

The visual pass (intent 11), other states, saving progress across visits.
