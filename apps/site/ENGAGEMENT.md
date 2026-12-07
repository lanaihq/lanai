# lanai.homes engagement

Follows the Interlace engagement doctrine (`docs/philosophies/ENGAGEMENT_PHILOSOPHY.md` in ofri-peretz/interlace).
`npm run check:site` reads the two declarations below.

- **Activation event:** `price_submitted`: a visitor sends the price through the R8 form and the calculator opens with
  it. The page has no scripts, so the calculator records it as an arrival that carries `?price=` (hypothesis: this
  predicts a return visit; the cohort check is ENG-10).
- **Primary CTA:** the R8 form's "See what it costs" button (`data-cta="primary"`). The calculator link is secondary.

## Where the page stands (2026-12-07)

| Principle                       | Status                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------- |
| 1. First value free, immediate  | One interaction: price → calculator totals, no signup                        |
| 2. Activation is declared       | Declared above; recording it waits on R3 counting (attorney sign-off, row 3) |
| 3. One primary CTA              | Enforced by `check:site`                                                     |
| 4. One signature motion         | None yet; the page has no motion                                             |
| 5. Referral is the URL          | The GET form makes every price a link                                        |
| 6. Revenue after value          | Sign-in is offered after the free totals                                     |
| 7. Dark patterns are a floor    | No preselection, urgency or invented proof; `check:site` bans invented stats |
