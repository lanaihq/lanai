# Design: Lanai Florida calculator (umbrella)

Status: **approved 2026-11-29** (Ofri, in chat: "implement it all"). Built through the nine intents in
[ROADMAP.md](ROADMAP.md).

## 1. Starting point

Port `ofri-peretz/florida-mortgage-calculator`. It already has the engine (`calc.js`), 59 cited rules with `effective`,
`sunset` and `status` (`rules/florida.json`), a phrase checker (`verify.js`), tests, and a Supabase lead layer (`ee/`).
Ofri owns all of that code, so it can be relicensed here under the Lanai Commercial License. Copies of the MIT repo that
people already took stay MIT. Once the port ships, the old repo is archived with a README pointer to this one.

Hosting: Vercel, `ofri-peretz` team, at `calculator.florida.lanai.homes` (ADR 0025). Vercel issues the certificate,
because Cloudflare's free Universal SSL does not cover a second-level subdomain. Still static HTML plus JS with no build
step. Supabase is the only backend.

## 2. Rules: dated, sourced, one file per authority

```text
rules/
  florida-statutes.json   ch. 196, 201, 553, 718 F.S. and the constitution
  florida-counties.json   millage, county surtaxes
  agencies.json           Fannie Mae, Freddie Mac, FHA, VA (financing rules)
  schema.json             JSON Schema for all three; test.js validates against it
```

Each rule keeps the current shape. The date fields stay, and three new fields are added:

| Field        | Meaning                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------- |
| `effective`  | First day the rule applies (inclusive). `null` = in force since before the data begins.           |
| `sunset`     | First day it no longer applies (exclusive). `null` = no end date.                                 |
| `supersedes` | **new.** The `id` this rule replaces from its `effective` date, so old and new stay side by side. |
| `watch`      | **new.** The URL the law-watch job hashes for new changes (an index page, not the rule's own).    |
| `explain`    | **new.** The six answers in section 4, as plain-English templates with `{placeholders}`.          |

The date rule stays as it is: a rule counts if its status is `law` or `adopted-not-yet-effective` and it is in force on
the date that matters. For deed and mortgage taxes that is the closing date. For property tax and HOA it is January 1 of
the tax year. For agency rules it is the date of the loan application. Expired rules are never deleted, so a scenario
dated in the past still computes the way it would have then.

### Agency funding rules to add or confirm

Every value is checked against the current Selling Guide or Guide before it is used in the math. Until then it is shown
but not used, flagged `usedInMath: false`.

| Rule                                       | Value today (to verify)                                                                                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Fannie Mae condo budget reserves           | 10% of the budget (in `rules/florida.json` today)                                                                                               |
| Fannie Mae special-assessment delinquency  | at most 15% of units 60+ days past due                                                                                                          |
| Freddie Mac condo replacement reserves     | 10% of the budget, unless a reserve study supports less                                                                                         |
| Reported move to 15% reserves from 2027-01 | **Unverified.** The watch job and one manual check must find the Lender Letter or Bulletin before it enters the data with its `effective` date. |
| Minimum down payment by occupancy          | primary 3–5%, second home 10%, investment 15% (1 unit)                                                                                          |
| Conventional PMI ends                      | automatically at 78% of original value (Homeowners Protection Act)                                                                              |
| Critical repairs ineligible                | over $10,000 per unit within 12 months; failed inspections                                                                                      |
| Non-warrantable condo                      | flag DSCR or portfolio loan, about 25–30% down (market, not law)                                                                                |

## 3. Law-sync GitHub Actions

All three jobs only **report**. They open an issue or a pull request, and a person merges it. No job edits a value in
the math on its own (AI-SDLC rule 3).

| Workflow       | Schedule          | Does                                                                                                                                                                                                                                        | Fails / opens                                                                                                      |
| -------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `test.yml`     | push, PR          | Runs `node test.js`: math, date gating, schema, and the rule that a wrong official value must fail `verify`                                                                                                                                 | Red check                                                                                                          |
| `verify.yml`   | nightly 06:00 UTC | Runs `node verify.js`: re-fetches each rule's page and checks its quoted phrase                                                                                                                                                             | One issue per drifted rule, labelled `rule-drift`; re-runs update it instead of opening another                    |
| `calendar.yml` | daily             | Runs `node calendar.js`: rules taking effect or sunsetting in the next 30 days, plus the past day                                                                                                                                           | An issue 30 days ahead; on the day, a PR that flips `adopted-not-yet-effective` → `law` and stamps the `asOf` date |
| `watch.yml`    | weekly, Monday    | Hashes each `watch` page (Florida Legislature session laws, FL DOR TIPs, Fannie Mae Selling Guide announcements and Lender Letters, Freddie Mac Guide Bulletins, county property appraisers) and compares it with `rules/watch-hashes.json` | An issue with the changed page and the rules that cite it, labelled `law-watch`                                    |

Script-blocked pages and PDFs (the Freddie Mac Guide, for example) stay `manual`. `calendar.yml` opens a quarterly issue
that lists them for a person to check by hand.

Ceiling: hashing a page flags every edit to it, even typo fixes. If that noise gets above about two false issues a week,
hash only the main content block instead.

## 4. The explanation layer

Every line in the report answers the same six questions, in this order. The answers come from the rule's `explain`
templates, filled in with the visitor's own numbers:

1. **What is it?** One sentence, no jargon. ("A state tax on the mortgage itself, not on the house.")
2. **Why do you pay it?** The law, with a link. ("Section 199.133, Florida Statutes.")
3. **How is it computed?** The formula with their numbers. ("$480,000 loan × 0.002 = $960.")
4. **Who gets the money?** County, state, the HOA, the lender, an insurer, or the title company.
5. **Can you change it?** Exemption, negotiation, shopping around, or no. Include the deadline. ("File for homestead by
   March 1, 2028.")
6. **When does it change?** The next effective or sunset date that touches this line, or "no change scheduled".

On top of the lines sit two summary views:

- **Where your monthly dollar goes:** one stacked bar showing principal, interest, tax, insurance, HOA and reserves,
  each labelled in cents. The part that builds equity is colored differently from the rest.
- **What changes over time:** a dated list of the scheduled law changes that move this home's cost, such as the
  homestead amendment in 2027, the end of PMI, and the surtax sunset in 2031.

## 5. Teaser and full report

| Shown free (no sign-in)                                              | Full report (after sign-in)                                       |
| -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Monthly total, cash to close                                         | Every line with its six answers                                   |
| One headline finding, such as "38% of your payment is not your loan" | The monthly-dollar bar and the change timeline                    |
| The **names** of every report line, values blurred                   | Financing check: warrantable or not, reserves, down-payment floor |
| Every input applied (all parameters, nothing hidden in the math)     | Printable PDF with sources; saved scenario on any device          |

The free result is computed from the visitor's real inputs, so it is never a sample.

**Ceiling, v1:** the engine is public JavaScript, so a determined developer can render the full report without signing
in. That is acceptable: the visitors we want are buyers, not developers. **Upgrade path:** if it shows up in the counts,
move `explain` rendering to a Supabase edge function that checks the session.

## 6. Sign-in

- **Supabase Auth, OAuth only:** Google, Facebook, Microsoft (Azure), and LinkedIn (OIDC). There is no password and no
  magic link, so the old funnel's email step is removed.
- **Not offered:**
  - Apple, because of Hide My Email.
  - GitHub, because it returns `noreply` addresses and its users are developers, not buyers.
  - X, because the email is optional.
- **Address check.** A Supabase _before user created_ auth hook (a Postgres function) refuses the account when:
  - the provider's email is missing or `email_verified` is false; or
  - the domain is on `auth/blocked-domains.txt`. The list holds relay domains (`privaterelay.appleid.com`, `duck.com`,
    `mozmail.com`, `simplelogin.com`, `addy.io`, `passmail.net`) and a disposable-mail list.

  The visitor then sees why, and is asked to pick another account. A test proves that a relay address is refused.

- **What signing in means.** It means only accepting the Terms and the Privacy Notice. It is **not** consent to be
  called, texted or emailed, and it is not consent to share data. Those stay as separate unticked boxes with stored,
  versioned text (the current `save_lead`). Florida's Telephone Solicitation Act (s. 501.059, F.S.) and the TCPA need
  prior express written consent for automated calls and texts.
- **Counting stays anonymous.** The current rule stays: event rows carry no user id. `test.js` keeps failing if one is
  added.

## 7. Terms of Use and Privacy Notice

The drafts are in [`legal/terms.md`](../../../legal/terms.md) and [`legal/privacy.md`](../../../legal/privacy.md). They
are versioned, and the version a person accepted is stored with their sign-in. They follow the usual structure:

- acceptance;
- eligibility (18 or older, US);
- what the service is and is not: not a lender, broker, or real-estate licensee, and not advice;
- estimates and sources;
- accounts through third-party sign-in;
- acceptable use, with no scraping;
- ownership under the commercial license;
- communications;
- warranty disclaimer, limitation of liability, and indemnity;
- Florida law and venue;
- individual arbitration with a class-action waiver and a 30-day opt-out;
- changes to the terms, ending an account, and contact.

**Needs professional sign-off:** both documents need a Florida attorney before launch.

**Launch gate:** the legal operator. Interlace LLC is not formed until 2027 (ventures ADR 0009). The Terms must name a
party that exists, so either form the entity first or have the attorney approve another party.

## 8. Feedback loop (one command)

`npm test` runs `node test.js && node calendar.js --check`, and exits non-zero on any failure. The new checks it adds,
each proven to fail on the unfixed state:

- rules validate against `schema.json`;
- `supersedes` points at a real id, and the two date ranges do not overlap;
- on any date, at most one rule per `id` chain is active;
- a relay email fails the sign-in check;
- the teaser view never contains the value of a line that is not free;
- every rule with `usedInMath: true` has `explain` filled in for all six questions.

## 9. Build order (after acceptance)

1. Port the engine, rules, tests and workflow; split the rules file; add the schema and `calendar.js`.
2. Add `verify.yml`, `calendar.yml` and `watch.yml`, then confirm or add the agency rules.
3. Build the explanation layer and `explain` text for every rule used in the math.
4. Add the teaser and full-report views, then OAuth with the auth hook and blocked list.
5. Add the legal pages and the acceptance record, then deploy to Vercel and the domain.

## Open questions for the gate

1. Is the provider list right (Google, Facebook, Microsoft, LinkedIn)? Microsoft is in it because of Outlook and Hotmail
   users. Each provider needs its own app registration, and Ofri creates the developer accounts.
2. Who is the legal operator at launch (section 7)?
3. Is the repo public with the commercial license (as created), or private until launch?
