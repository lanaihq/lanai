# Intent — Verified data

**Status:** proposed · **Opened:** 2026-12-06 · **Owner:** `@ofri-peretz` · Serves KR3 and KR5 in [../../GOALS.md](../../GOALS.md).

## What is wanted

Buyers checking a mortgage give us real numbers in exchange for a better answer. Every field records where it came
from: typed by the Buyer, read from a document, or taken from a public record. The sources, strongest first:

1. **Documents.** A Loan Estimate or Closing Disclosure is read in the browser. Only the numbers leave the device,
   never the file. This gives real rates, fees and title costs by zip, and it feeds intent 21.
2. **Insurance quotes.** Homeowners, wind and flood premiums with roof age, year built and zip.
3. **Public records.** Parcel, last sale and millage from the county property appraiser (ch. 119, F.S.) fill the
   Home and catch typing errors.
4. **Follow-ups.** At 30, 90 and 180 days: did you buy, and what did you pay? A year later: the first tax bill after
   the Save Our Homes cap resets (s. 193.155, F.S.).
5. **Guide outcomes.** Whether a lead card was accepted and whether the deal closed.

Inputs are range-checked as they are typed, and outliers are flagged rather than silently kept. Trends weight
verified fields first and are released through the MCP and API only for groups of 10 or more Buyers (ADR 0003).

## Why now

Lanai sells data. Portals list homes and estimate payments; none of them reads the Buyer's own documents or follows
the purchase to the closing table and the first tax bill. Verified data moves KR3 (accuracy) and is the paid tier of
KR5 (trend tools in the MCP and API). Order and dependencies: [../../ROADMAP.md](../../ROADMAP.md).

## Affected users and systems

Buyers, Guides, and MCP and API customers; the calculator, accounts (intent 15) and consent (intent 16). Terms:
[GLOSSARY.md](../../../GLOSSARY.md).

## Constraints

Every rule cites its law. Prices are (hypothesis). Legal text is **Needs professional sign-off**. No personal data in
git; Buyer data follows [ADR 0003](../../../docs/adr/0003-buyer-data.md). Consent is tied to a purpose and recorded for
each field. No runtime dependency in the apps: documents are parsed in the browser with platform APIs.

## Success criteria

- Every stored field carries its source, and a check rejects a field without one.
- A release check rejects any trend group under 10 Buyers.
- An uploaded document never reaches the server; a test proves only the extracted numbers are sent.

## Open questions

- Attorney: whether loan documents, parsed in the browser, still bring GLBA nonpublic personal information duties.
- Attorney: consent wording for the follow-ups (TCPA for texts, CAN-SPAM for email).
- Which insurance fields Buyers will actually enter; test with five Buyers before building.
