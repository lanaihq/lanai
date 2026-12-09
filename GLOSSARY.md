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

**Step**: one screen of the guided flow: one question, answered by tapping a choice (intent 27).
_Avoid_: section, page.

**Quick answers**: the six Step answers (price, main home, county, down payment, home type, exemptions). The
wizard, the MCP server and a saved profile all turn them into engine inputs the same way.

**Advanced**: the full form with every input, for a Buyer who wants to set each number. Optional, never required.

**Teaser**: the anonymous result: the two totals without the per-line breakdown.

**Receipt**: how the Teaser is drawn (intent 28): a slip that prints the Cost lines each answered Step settles, with
the totals at its foot.

**Stub**: the § tap target on a Receipt line. Tapping it unfolds that line's Citation.

**Full report**: the Estimate with every Cost line and Citation, shown after sign-in.

**Closing Disclosure**: the lender's final five-page form (CFPB). Lanai's accuracy is measured against it.

**Accuracy**: the gap between an Estimate's cash to close and the Closing Disclosure's, as a percent.

**Blind lead card**: what a Guide sees about a Buyer who asked for help: origin state or 3-digit zip, budget band,
target area, Home type, timeline, financing status. No name or contact until the Buyer accepts.
_Avoid_: lead (implies contact details are sold).

**Demand data**: counts of Estimates grouped by area, price band, Home type and Buyer origin, released only for groups of
at least 10 Buyers.
_Avoid_: user data, buyer data.

**Data source**: one public page or dataset Lanai watches for changes (a statute, a bill, a published count), with its
URL, Citation and the rules that use it. Listed in `apps/florida-calculator/rules/sources.json`.

**Refresh issue**: the GitHub issue a Data source change opens: source, Citation, old and new value, affected rules, date.
One open issue per Data source.

**Scout**: the agent that turns a Refresh issue into a pull request and works it until it merges.
_Avoid_: bot, agent (alone).

## Loan and closing

Lanai is not a lender or broker; these terms name what a Buyer's lender and closing agent use.

**Purchase price**: the price in the signed contract for the Home.

**Down payment**: the part of the Purchase price the Buyer pays in cash at closing.

**Deposit**: money the Buyer pays into escrow when the contract is signed, credited at closing.
_Avoid_: earnest money (not the Florida contract's word), escrow (alone, see Escrow account).

**Loan amount**: Purchase price minus Down payment, plus any financed fees.

**Loan-to-value (LTV)**: Loan amount divided by the lower of Purchase price and appraised value. Sets mortgage
insurance and some lender fees.

**Debt-to-income (DTI)**: the Buyer's monthly debts, the new loan included, divided by gross monthly income. A lender's
test; Lanai only shows it.

**Interest rate**: the yearly rate on the Loan amount that sets Principal and interest.

**APR**: the Interest rate plus most lender charges, as a yearly rate (Truth in Lending Act). Compares loans; it is not
the rate the payment uses.
_Avoid_: rate, for APR.

**Principal and interest (P&I)**: the fixed monthly loan payment. One part of the Monthly total.
_Avoid_: monthly payment, for the Monthly total.

**Points**: lender fees as a percent of the Loan amount; discount points buy a lower Interest rate.

**Loan type**: Conventional (Fannie Mae or Freddie Mac rules), FHA, VA or USDA. Each sets its own down payment, mortgage
insurance and condo rules.

**Conforming loan limit**: the largest Conventional loan Fannie Mae and Freddie Mac buy, set yearly per county by FHFA.
Above it is a jumbo loan.

**Mortgage insurance**: insurance the Buyer pays to protect the lender: PMI on Conventional loans with LTV over 80%,
MIP on FHA loans, a funding fee on VA loans. Part of the Monthly total.
_Avoid_: PMI, for FHA or VA.

**Escrow account**: the lender's account that collects property tax and insurance each month and pays the bills.
_Avoid_: escrow (alone), impound.

**Prepaids**: amounts paid at closing ahead of time: interest to month end, the first insurance premium, and the
months of tax and insurance that open the Escrow account.

**Proration**: splitting the year's property tax (and HOA or condo fees) between seller and Buyer by the closing
date. Florida property tax is paid in arrears, so the seller usually credits the Buyer.

**Seller credit**: an amount the seller pays toward the Buyer's Closing costs, agreed in the contract.

**Closing date**: the day the deed and mortgage are signed and funds move. Sets which Law version applies.

**Closing agent**: the title agent or attorney who runs the closing, collects the taxes and records the documents.

**Loan Estimate**: the lender's three-page CFPB form, due within three business days of the application. Lanai's
Estimate is not one.

**Documentary stamp tax**: Florida's excise tax on documents: on the deed (s. 201.02, F.S.), customarily paid by the
seller, and on the note (s. 201.08, F.S.), paid by the Buyer.
_Avoid_: transfer tax (other states' name).

**Intangible tax**: the one-time nonrecurring tax on a new mortgage (s. 199.133, F.S.), paid by the Buyer.

**Discretionary surtax**: a county surtax on deed documentary stamps; only Miami-Dade levies it (s. 201.031, F.S.).

**Title insurance**: insurance against defects in the Home's title. The lender's policy protects the lender; the
owner's policy protects the Buyer. Premiums are set by the state (Rule 69O-186.003, F.A.C.), not by the agent.

**Simultaneous issue**: buying the lender's and the owner's policy together, which lowers the lender's premium.

**Endorsement**: an addition to a title policy that covers a specific risk, with its own charge.

**Recording fee**: the county clerk's fee to record the deed and mortgage (s. 28.24, F.S.).

**Survey**: a drawing of the Home's boundaries and improvements, usually required for owner's title coverage.

## Property tax

**Property appraiser**: the county officer who sets each Home's values every January 1.

**Tax collector**: the county officer who sends the bill and collects the tax.

**Taxing authority**: a body that levies Millage over a Home: county, city, school board, special districts.

**Just value**: the property appraiser's market value of the Home on January 1 (s. 193.011, F.S.).
_Avoid_: market value, appraised value (the lender's appraisal is a different number).

**Assessed value**: Just value after any assessment cap (Save Our Homes or the non-homestead cap).

**Taxable value**: Assessed value minus exemptions. Millage applies to it.

**Tax year**: the calendar year. Values are set as of January 1; the bill comes in November and is due by March 31.

**Homestead exemption**: the exemption on a Florida Buyer's permanent residence (Art. VII, s. 6, Fla. Const.;
s. 196.031, F.S.). The Buyer files by March 1 of the first Tax year they own and live in the Home.

**Save Our Homes cap**: the yearly limit on growth of a homestead's Assessed value, 3% or CPI, whichever is lower
(Art. VII, s. 4(d); s. 193.155, F.S.).
_Avoid_: SOH (in copy).

**Reassessment on sale**: after a change of ownership the Home is assessed at Just value the next January 1, so the
seller's capped tax is not the Buyer's tax (s. 193.155(3), F.S.).

**Portability**: moving up to a set amount of Save Our Homes benefit from a previous Florida homestead to the new one
(s. 193.155(8), F.S.).

**Non-homestead cap**: the 10% yearly limit on Assessed value growth for Homes that are not a homestead, on non-school
levies (ss. 193.1554–193.1555, F.S.).

**Recapture**: Assessed value rising toward Just value under the cap even in a year Just value does not rise.

**TRIM notice**: the August notice of proposed property taxes (s. 200.065, F.S.). Shows proposed Millage and the
hearing dates.

**Non-ad valorem assessment**: a flat charge on the tax bill for a service (garbage, fire, stormwater), not based on
value (s. 197.3632, F.S.).

**Early-payment discount**: 4% off the bill if paid in November, down to 1% in February (s. 197.162, F.S.).

**Value Adjustment Board**: the county board that hears appeals of values and exemptions after the TRIM notice
(ch. 194, F.S.).

## Insurance

**Homeowners insurance**: the policy on the Home's structure and contents; HO-3 for a house, HO-6 for a condo unit.
Lenders require it. Part of the Monthly total.

**Windstorm coverage**: coverage for wind and hurricane damage, inside the homeowners policy or in a separate wind-only
policy.

**Hurricane deductible**: a separate deductible for hurricane damage, as a percent of the dwelling limit
(s. 627.712, F.S.).

**Wind mitigation inspection**: an inspection of roof and openings that earns premium discounts (s. 627.0629, F.S.).

**Four-point inspection**: an insurer's check of roof, electrical, plumbing and HVAC on older Homes before it will
write a policy.

**Citizens**: Citizens Property Insurance Corporation, Florida's state-created insurer of last resort
(s. 627.351(6), F.S.).

**Flood zone**: the FEMA map zone of the Home. A Special Flood Hazard Area (zones A and V) requires flood insurance for
a federally backed loan.

**Flood insurance**: a separate policy for flood damage, from the NFIP or a private insurer (s. 627.715, F.S.);
homeowners policies exclude flood.
_Avoid_: water damage (homeowners policies cover some of it, not flood).

## Condo and HOA

**Condominium association**: the association that runs a condo building and owns the common elements (ch. 718, F.S.).

**HOA**: a homeowners' association for a community of houses or townhomes (ch. 720, F.S.).
_Avoid_: HOA, for a condominium association.

**Association fee**: the regular charge a condo or HOA owner pays, usually monthly or quarterly. Part of the Monthly
total.
_Avoid_: HOA fee, for a condo.

**Special assessment**: a one-time or temporary charge on top of the Association fee, for repairs or shortfalls.

**Reserves**: money an association sets aside for future repairs and replacement.

**SIRS**: structural integrity reserve study, required for condo buildings three stories or higher; its items must be
fully funded (s. 718.112(2)(g), F.S.).

**Milestone inspection**: the structural inspection required for condo and co-op buildings three stories or higher
at set building ages (s. 553.899, F.S.).

**Estoppel certificate**: the association's statement of what the seller owes, needed at closing; its fee is capped by
law (s. 718.116(8) and s. 720.30851, F.S.).

**Warrantable condo**: a condo project that meets Fannie Mae or Freddie Mac rules, so Conventional loans can finance
it. A non-warrantable condo needs another loan type or more cash.

## Funding

How a Buyer pays for the Home. Lanai shows the trade-offs; it does not recommend a loan.

**Cash purchase**: buying with no loan. No Mortgage insurance, Intangible tax or note Documentary stamp tax.

**Pre-approval**: a lender's written statement of how much it will lend, after checking credit and income.
_Avoid_: pre-qualification (no checks, weaker).

**Fixed-rate mortgage**: a loan whose Interest rate never changes, usually over 15 or 30 years.

**Adjustable-rate mortgage (ARM)**: a loan whose Interest rate is fixed for an initial period, then resets on an index.

**Rate lock**: the lender's promise to hold an Interest rate until a set date.

**Buydown**: cash paid at closing to lower the Interest rate, for the whole loan (Points) or the first years
(temporary buydown), often by the seller.

**Down payment assistance**: a grant or second loan toward the Down payment or Closing costs, such as Florida
Housing Finance Corporation programs, with income and price limits.

**Gift funds**: money from a relative toward the Down payment, documented by a gift letter.

**Assumable mortgage**: the seller's existing loan the Buyer takes over at its rate; FHA and VA loans can be assumable.

**Seller financing**: the seller lends the Buyer part of the price, secured by a mortgage on the Home.

**Bridge loan**: a short loan against a Buyer's current home to fund the next purchase before the sale.

**Home equity line (HELOC)**: a credit line secured by a home the Buyer already owns.

**Non-QM loan**: a loan outside the federal qualified-mortgage rules, such as bank-statement or DSCR (rental income)
loans. Higher rates.

**Cash reserves**: savings a lender requires the Buyer to keep after closing, counted in months of payments.
_Avoid_: reserves, for this (see Reserves).

**Refinance**: replacing the loan with a new one, with new Closing costs.

## Costs of owning

**Appraisal fee**: the lender's charge for the appraisal of the Home.

**Home inspection**: the Buyer's inspection of the Home's condition before closing; separate from insurer inspections.

**Origination fee**: the lender's charge for making the loan.

**Maintenance**: yearly upkeep and repair, often estimated as a share of the Home's value. Not a Cost line Lanai cites
law for.

**Utilities**: power, water, sewer, gas and internet. Not part of the Monthly total.

## Risks and coverage

**Peril**: a cause of loss, such as wind, flood, fire, sinkhole or earthquake. Each policy names the perils it covers.

**Dwelling coverage**: the homeowners policy limit for rebuilding the structure.

**Replacement cost**: coverage that pays to rebuild or replace without deducting for age.
_Avoid_: market value, Just value (rebuild cost is a different number).

**Actual cash value (ACV)**: coverage that pays replacement cost minus depreciation; common on older roofs.

**Roof age**: the years since the roof was replaced. Insurers limit coverage or decline above set ages.

**Named storm**: a storm named by the National Hurricane Center. Some policies use it to start the Hurricane
deductible.

**Storm surge**: sea water pushed ashore by a storm. Covered as flood, not wind.

**Fire coverage**: fire and smoke damage, covered by a standard homeowners policy.

**Wildfire**: fire from outside spreading to the Home; covered as fire, priced by the area's wildfire risk.

**Sinkhole loss**: structural damage from ground collapse into a sinkhole. Insurers must cover catastrophic ground
cover collapse; wider sinkhole coverage is optional (s. 627.706, F.S.).

**Earthquake coverage**: an endorsement or separate policy; homeowners policies exclude earthquake. Florida's risk is
low.

**Mold**: often excluded or capped by homeowners policies.

**Elevation certificate**: a surveyor's form showing the Home's elevation against the flood level; it can lower
Flood insurance.

**Risk Rating 2.0**: FEMA's NFIP pricing method, priced per Home by its own flood risk rather than by Flood zone alone.

**Florida Hurricane Catastrophe Fund**: the state reinsurance fund behind residential insurers (s. 215.555, F.S.).

**My Safe Florida Home**: the state program that pays for wind inspections and grants for hardening
(s. 215.5586, F.S.).

**Hardening**: upgrades that resist wind, such as impact windows, shutters and roof straps. Earns Wind mitigation
discounts.
