# Spec — Consent and privacy v2

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); not built yet. Intent: [intent.md](intent.md). Serves KR4
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0003](../../../docs/adr/0003-buyer-data.md). Terms: Buyer, Guide,
Estimate, Teaser, Full report, Closing Disclosure, Blind lead card, Demand data ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 Purposes.** One list, `legal/purposes.json`, names every use of Buyer data: `account` (save Homes and
  Estimates, intent 15), `share_with_guide` (intent 15), `lead_card` (intent 20), `demand_data` (intent 22),
  `closing_disclosure` (intent 21), `follow_up_email` and `follow_up_text` (intent 23). Each purpose has a plain
  one-sentence description, the data it uses, its retention, whether it can be withdrawn, and the register row that
  covers it.
- **R2 One consent per purpose.** Each purpose has its own unticked checkbox, asked at the moment the Buyer first needs
  it (just-in-time), never bundled with sign-in or with Terms acceptance. `account` is the only purpose asked at
  sign-in.
- **R3 Consent record.** A `consents` table in Supabase (schema `lanai`, RLS on): user id, purpose, the Privacy Notice
  version hash shown, granted or withdrawn, timestamp. Withdrawal is one click in the account page and stops the
  purpose's processing from that moment.
- **R4 Terms v2.** `legal/terms.md` adds accounts, Guides' use of shared Estimates, and Blind lead cards (no fee from
  the Buyer, identity released only on the Buyer's acceptance). The operator is Lanai LLC once formed (register row 1).
- **R5 Privacy Notice v2.** `legal/privacy.md` lists each R1 purpose with its data, recipients, retention and
  withdrawal, plus the Demand data rule (groups of 10 or more Buyers, no identity) and that Closing Disclosure files
  never leave the device unless the Buyer chooses to upload (intent 21).
- **R6 Contact consent.** Follow-up email and text consent use the wording counsel approves under TCPA and CAN-SPAM
  (register row 5); texts stay off until then.
- **R7 Versioned notices.** Each rendered legal page carries a version (content hash and date). A material change
  asks every signed-in Buyer again before any new purpose runs.
- **R8 Sign-off.** All R4–R6 text is drafted for counsel, marked **Needs professional sign-off**, and shows the draft
  banner until a Florida attorney signs (register rows 2, 3 and 5).

## Design

`legal/purposes.json` is the single source: `scripts/render-legal.ts` writes the purpose table into both Privacy pages,
and the app reads it to draw each consent checkbox. `scripts/check-consent.ts` runs `check-legal.ts` first, then fails
when a purpose lacks a field, when a page asks for a purpose not in the file, when a consent checkbox is ticked by
default or shares a form with another purpose, or when a table in `supabase/migrations/` that stores Buyer data has no
RLS. With `--signed` it also fails while register rows 2, 3 or 5 are open, so the intent is done only after counsel.

Rejected: a consent management platform (OneTrust, Cookiebot): a third-party script on pages that promise none, for a
site with no cookies to manage.

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-consent.ts`, `"check:consent"`, mutation tests in `test/consent.test.ts` (purpose
   without retention, pre-ticked box, bundled purposes, table without RLS, open register row with `--signed`). Proof:
   `npx tsx --test test/consent.test.ts`.
2. **Purposes.** `legal/purposes.json` (R1) and the render into both Privacy pages. Proof: `npm run check:consent`.
3. **Terms and Privacy v2 drafts.** `legal/terms.md`, `legal/privacy.md`, re-rendered pages (R4, R5, R6, R7). Proof:
   `npm run check:legal && npm run check:consent`.
4. **Consent record.** `supabase/migrations/<date>_consents.sql` with RLS, and `scripts/auth.ts` extended to check it
   (R3). Proof: `npm run check:auth`.
5. **Consent screens.** Just-in-time checkboxes in the calculator, read from `purposes.json` (R2). Proof:
   `npm run check:consent && npm run check:flow`.
6. **Counsel.** Ofri sends the drafts; the attorney's name, role and date go into register rows 2, 3 and 5 (R8).
   Proof: `npm run check:consent -- --signed`.

## Checks

**Check:** `npm run check:consent -- --signed`

Red on today's code: `check:consent` does not exist; after step 1 it fails without `purposes.json`, and `--signed` fails
until counsel signs.

## Needs a human

- Ofri finds counsel (the intent's open question): a Florida attorney who covers privacy, TCPA and real estate.
- That attorney signs register rows 2, 3 and 5.
- Lanai LLC formed before Terms name it as operator (register row 1).

## Open decisions

- **Just-in-time or one screen.** Default: just-in-time (R2); a single screen of seven boxes trains Buyers to tick all.
- **Retention.** Default: account data until deletion; Closing Disclosure numbers 3 years for Accuracy, never the file;
  consent records 5 years after withdrawal, as evidence.
- **Re-consent on change.** Default: only for material changes (a new purpose or recipient); wording fixes bump the
  version without asking.

## Out of scope

Building the features each purpose serves (intents 15, 20, 21, 22, 23); cookie banners (there are no cookies); other
states' privacy laws.
