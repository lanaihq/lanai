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

**Session law**: an act the Legislature passed, numbered by year and chapter (`ch. 2026-239`) in the Laws of Florida.
It amends statutes and states its own effective date.
_Avoid_: new law (says nothing about when it applies).

**Rule notice**: a Florida Administrative Register notice about an agency rule: development, proposed rule, change or
withdrawal. A filed rule takes effect 20 days after filing unless it names a later date.

**TRIM**: Truth in Millage, the yearly process in which each taxing authority proposes, hears and adopts its millage.
The TRIM notice is the first place a Buyer sees next year's tax.
