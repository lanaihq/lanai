# Lanai glossary

One language for code, copy, specs and chat. Kept by the `domain-modeling` skill; decisions behind the terms are in
[docs/adr](docs/adr/).

**Home-cost**: what a specific Home really costs a Buyer: cash to close plus the Monthly total. Lanai's product noun.
_Avoid_: mortgage, affordability.

**Buyer**: a person buying a Home in Florida, who owns their Estimates and their data.
_Avoid_: user, lead, customer (until they pay).

**Guide**: anyone who helps a Buyer buy: a realtor, broker, lender, attorney or relative. Works on Estimates the Buyer
shares.
_Avoid_: agent (ambiguous with AI agents), realtor (a trademark and only one kind of Guide).

**Home**: one property, identified by its county parcel id or address.
_Avoid_: listing (that is the MLS record, which Lanai does not use).

**Estimate**: the full cost breakdown for one Home and one set of Buyer answers, every Cost line cited.
_Avoid_: quote (lenders and insurers give quotes), calculation.

**Confirmed Estimate**: an Estimate whose inputs the Buyer has checked. The north-star unit in
[.sdlc/GOALS.md](.sdlc/GOALS.md).

**Cost line**: one line of an Estimate: an amount, how it is computed, and its Citation.

**Citation**: the statute, rule or ordinance a Cost line implements, with section and effective date. No Citation, no
Cost line.

**Law inventory**: the list of every Florida law that touches a Home's cost, each with a rule, a Citation and a test.

**Rule**: the coded form of one law in `rules/*.json`: its value, Citation, Effective date and source link.

**Statute**: a law passed by the Legislature, numbered in the Florida Statutes (s. 201.02, F.S.).

**Administrative rule**: a regulation an agency adopts under a Statute, numbered in the Florida Administrative Code
(Rule 69O-186.003, F.A.C.).
_Avoid_: "rule" alone for it; in Lanai a Rule is the coded form.

**Section**: the numbered part of a Statute or Administrative rule that a Citation points to.

**Jurisdiction**: who makes the law: the state, a county or a municipality.

**Millage**: a property tax rate in dollars per $1,000 of taxable value, set each year by every taxing authority over a
Home.
_Avoid_: mill rate, tax rate (too vague).

**Effective date**: the first day a law applies. Most Florida laws start on July 1 or January 1.

**Law version**: one wording of a law and the dates it is in force. An Estimate applies the Law version in force on the
closing date.

**Bill**: a proposed law. Not law until passed, signed and past its Effective date.
_Avoid_: law, for a Bill.

**Law change**: a new Law version, or a Section whose text changed at its source.

**Change alert**: the issue Lanai opens when a Law change or a Bill touches a Section in the Law inventory.

**Source fingerprint**: the SHA-256 of a Section's normalized text as last fetched. Lanai stores it and the link, never
the text.
_Avoid_: checksum, hash (in copy).

**Verified date**: the last day the Source fingerprint matched the official source.

**Reviewer**: the Florida attorney or title agent who signed off a Law inventory entry, with their role and date.

**Closing costs**: one-time charges at closing (taxes, title, recording, lender fees).
_Avoid_: using it for cash to close.

**Cash to close**: closing costs plus down payment minus credits: what the Buyer wires.

**Monthly total**: every recurring cost: principal and interest, property tax, insurance, HOA or condo fees.
_Avoid_: monthly payment (means principal and interest only to lenders).

**Step**: one of the five questions of the guided flow.
_Avoid_: section, page.

**Teaser**: the anonymous result: the two totals without the per-line breakdown.

**Full report**: the Estimate with every Cost line and Citation, shown after sign-in.

**Closing Disclosure**: the lender's final five-page form (CFPB). Lanai's accuracy is measured against it.

**Accuracy**: the gap between an Estimate's cash to close and the Closing Disclosure's, as a percent.

**Blind lead card**: what a Guide sees about a Buyer who asked for help: origin state or 3-digit zip, budget band,
target area, Home type, timeline, financing status. No name or contact until the Buyer accepts.
_Avoid_: lead (implies contact details are sold).

**Demand data**: counts of Estimates grouped by area, price band, Home type and Buyer origin, released only for groups of
at least 10 Buyers.
_Avoid_: user data, buyer data.
