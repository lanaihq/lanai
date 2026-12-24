// Florida mortgage math. Pure functions, no dependencies; used by index.html and test.js.
// Every rate comes from rules/*.json (value + citation + official URL + dates),
// and every rule is gated by date: a rule counts only if it is law (or adopted) and
// in force on the date that matters (closing date for deed taxes, Jan 1 of the tax year
// for property tax). Failed or pending proposals ("failed", "not-law") never count.

// Typical total millage (mills = $ per $1,000 of taxable value). Estimates for a
// representative city in each county, from the county property appraisers' adopted
// millage reports (see README); your exact parcel can differ by several mills.
// `school` is the school-board share, which only ever gets the first $25K homestead exemption.
const COUNTIES = {
  'miami-dade': { name: 'Miami-Dade (City of Miami est.)', millage: 19.9544, school: 6.623, buyerPaysOwnerTitle: true },
  broward: { name: 'Broward (Fort Lauderdale est.)', millage: 18.5714, school: 6.4845, buyerPaysOwnerTitle: true },
  'palm-beach': { name: 'Palm Beach (West Palm Beach est.)', millage: 20.3456, school: 6.287, buyerPaysOwnerTitle: false },
  other: { name: 'Other county (enter millage)', millage: 18.0, school: 6.0, buyerPaysOwnerTitle: false },
};

// ZIP -> county, South Florida only; approximate (a few ZIPs straddle lines), the person can override.
function countyForZip(zip) {
  const z = String(zip || '').trim();
  if (!/^\d{5}$/.test(z)) return null;
  const n = Number(z);
  if (n === 33004 || n === 33009 || n === 33019 || (n >= 33020 && n <= 33029)) return 'broward';
  if (n >= 33000 && n <= 33299) return 'miami-dade';
  if (n >= 33300 && n <= 33399) return 'broward';
  if (n >= 33400 && n <= 33499) return 'palm-beach';
  return n >= 32000 && n <= 34999 ? 'other' : null;
}

const round2 = (x) => Math.round(x * 100) / 100;

// A rule applies on `date` (YYYY-MM-DD) if it is (or will be) law and in force that day.
function active(rule, date) {
  if (!rule || !['law', 'adopted-not-yet-effective'].includes(rule.status)) return false;
  if (rule.effective && date < rule.effective) return false;
  if (rule.sunset && date >= rule.sunset) return false;
  return true;
}

function indexRules(rules) {
  const list = Array.isArray(rules) ? rules : rules.rules;
  return Object.fromEntries(list.map((r) => [r.id, r]));
}

// Standard amortization: P * r / (1 - (1 + r)^-n).
function monthlyPI(principal, annualRate, years) {
  const n = years * 12;
  const r = annualRate / 12;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

// Promulgated owner's title premium (Rule 69O-186.003, F.A.C.). ponytail: $100 minimum premium ignored; fine above ~$20K.
function titlePremium(amount, tiers) {
  let premium = 0;
  let floor = 0;
  for (const [cap, perThousand] of tiers) {
    if (amount <= floor) break;
    const top = cap ?? Infinity;
    premium += ((Math.min(amount, top) - floor) / 1000) * perThousand;
    floor = top;
  }
  return premium;
}

// Doc stamps are $ per $100 "or fraction thereof" (s.201.02, s.201.08), so round the base up.
const per100 = (amount, rate) => round2(Math.ceil(amount / 100) * rate);

// Deed stamps. Miami-Dade: 60 cents, plus the 45-cent surtax only when the deed is NOT
// a single-family residence; s.201.031 counts a condo or co-op unit as single-family.
function deedDocStamps(price, countyKey, singleFamily, R, date) {
  if (countyKey !== 'miami-dade') return per100(price, R['deed-doc-stamps'].value.per100);
  const surtax = !singleFamily && active(R['miami-dade-surtax'], date) ? per100(price, R['miami-dade-surtax'].value.per100) : 0;
  return round2(per100(price, R['miami-dade-deed'].value.per100) + surtax);
}

// Second ($50K-$75K) homestead exemption, CPI-indexed by DOR; latest known figure for later years.
function secondExemption(taxYear, base) {
  const years = Object.keys(base.secondByTaxYear).map(Number).filter((y) => y <= taxYear);
  return years.length ? base.secondByTaxYear[Math.max(...years)] : 25000;
}

// Is this person on the new-resident tier of Amendment 3 (2026)? Not a Florida permanent
// resident on 2026-12-31 -> $50K non-school for the first 4 exemption years.
// ponytail: an empty "resident since" is treated as new resident (higher tax, the safe budget).
function isNewResident(residentSince, a3) {
  return !residentSince || residentSince > a3.value.residentBy;
}

// First full tax year after closing, owner-occupied or not. Returns the gross tax and one
// savings line per exemption, each with its rule id so the page can show the citation.
// ponytail: assessed = price (a sale resets the cap); appraisers often land ~85% of price.
function propertyTax(input, county, R, trace) {
  const assessed = input.price;
  const millage = input.millage ?? county.millage;
  const school = Math.min(county.school, millage);
  const taxYear = Number(input.closingDate.slice(0, 4)) + 1;
  const jan1 = `${taxYear}-01-01`;
  const ex = input.exemptions || {};
  const s = { schoolEx: 0, nonSchoolEx: 0, full: false, nonSchoolZero: false, discount: 0, deployed: 0 };
  const tax = () => {
    if (s.full) return 0;
    let t = (Math.max(assessed - s.schoolEx, 0) * school) / 1000;
    if (!s.nonSchoolZero) t += (Math.max(assessed - s.nonSchoolEx, 0) * (millage - school)) / 1000;
    return t * (1 - s.discount) * (1 - s.deployed);
  };
  const gross = tax();
  const lines = [];
  const notes = [];
  const apply = (id, change) => {
    if (!active(R[id], jan1)) return;
    const before = tax();
    change();
    const savings = round2(before - tax());
    if (savings > 0) lines.push({ id, savings });
    // Optional trace for explain.js: the parameters each exemption changed, kept off the result so its shape is stable.
    if (savings > 0 && trace) trace.push({ id, savings, before: round2(before), after: round2(tax()), next: { ...s } });
  };

  if (input.homestead) {
    const base = R['homestead-base'].value;
    const a3 = R['const-2026-homestead'];
    if (active(a3, jan1)) {
      // Amendment 3: school levies keep $25K; non-school up to $150K (2027) / $250K (2028+).
      const byYear = a3.value.nonSchoolByTaxYear;
      const years = Object.keys(byYear).map(Number).filter((y) => y <= taxYear);
      const full = byYear[Math.max(...years)];
      const nonSchool = isNewResident(input.residentSince, a3) ? a3.value.newResidentNonSchool : full;
      if (nonSchool < full) notes.push('new-resident');
      apply('const-2026-homestead', () => {
        s.schoolEx = base.school;
        s.nonSchoolEx = nonSchool;
      });
    } else {
      apply('homestead-base', () => {
        s.schoolEx = base.school;
        s.nonSchoolEx = base.first + Math.min(Math.max(assessed - base.secondFloor, 0), secondExemption(taxYear, base));
      });
    }
    // Local-option senior exemptions: modelled on all non-school levies, so an upper bound.
    if (ex.senior) apply('senior-low-income', () => (s.nonSchoolEx += R['senior-low-income'].value.max));
    if (ex.seniorLongTerm && assessed < R['senior-long-term'].value.justValueBelow)
      apply('senior-long-term', () => (s.nonSchoolZero = true));
    if (ex.vetTotal) apply('vet-total-perm', () => (s.full = true));
    if (ex.firstResponder) apply('first-responder-tpd', () => (s.full = true));
    if (ex.disabledIncome) apply('disabled-income-limited', () => (s.full = true));
    if (ex.vetCombatPct > 0) apply('vet-combat-senior', () => (s.discount = Math.min(ex.vetCombatPct, 100) / 100));
    if (ex.deployedDays > 0) apply('deployed-military', () => (s.deployed = Math.min(ex.deployedDays, 365) / 365));
  }
  // $5,000 each, all levies; residents, homestead not required.
  const wbd = ['widow', 'blind', 'disabled'].filter((k) => ex[k]).length;
  if (wbd) apply('widow-blind-disabled', () => { s.schoolEx += 5000 * wbd; s.nonSchoolEx += 5000 * wbd; });
  if (ex.vet10) apply('vet-10pct', () => { s.schoolEx += 5000; s.nonSchoolEx += 5000; });

  const annual = round2(tax());
  const disc = R['bill-discount'].value.novemberPct / 100;
  return { taxYear, assessed, millage, school, gross: round2(gross), lines, annual, paidInNovember: round2(annual * (1 - disc)), notes };
}

function calculate(input, rules, trace) {
  const R = indexRules(rules);
  const closingDate = input.closingDate || new Date().toISOString().slice(0, 10);
  const county = COUNTIES[input.county] || COUNTIES.other;
  const down = input.downIsPercent ? input.price * (input.down / 100) : input.down;
  const loan = Math.max(input.price - down, 0);
  const ltv = input.price ? loan / input.price : 0;
  const tax = propertyTax({ ...input, closingDate }, county, R, trace && (trace.exemptions = []));

  const pi = loan ? monthlyPI(loan, input.rate / 100, input.term) : 0;
  const pmi = ltv > 0.8 ? (loan * (input.pmiRate ?? 0.5)) / 100 / 12 : 0;
  const monthly = {
    principalInterest: round2(pi),
    propertyTax: round2(tax.annual / 12),
    insurance: round2(input.insurance || 0),
    hoa: round2(input.hoa || 0),
    flood: round2(input.flood || 0),
    specialAssessmentCushion: round2(input.cushion || 0),
    pmi: round2(pmi),
  };
  monthly.total = round2(Object.values(monthly).reduce((a, b) => a + b, 0));

  const title = R['title-rates'].value;
  const ownerTitle = titlePremium(input.price, title.tiers);
  const closing = {
    noteDocStamps: loan ? per100(loan, R['note-doc-stamps'].value.per100) : 0,
    intangibleTax: round2(loan * R['intangible-tax'].value.rate),
    lenderTitle: loan ? title.simultaneousLender : 0,
    ownerTitle: county.buyerPaysOwnerTitle ? round2(ownerTitle) : 0,
    otherFees: input.otherFees || 0,
  };
  const buyerClosing = round2(Object.values(closing).reduce((a, b) => a + b, 0));
  const singleFamily = input.singleFamily ?? true;

  return {
    closingDate,
    loan: round2(loan),
    down: round2(down),
    ltv,
    monthly,
    propertyTax: tax,
    closing,
    buyerClosing,
    cashToClose: round2(down + buyerClosing),
    sellerCustomary: {
      deedDocStamps: deedDocStamps(input.price, input.county, singleFamily, R, closingDate),
      ownerTitle: county.buyerPaysOwnerTitle ? 0 : round2(ownerTitle),
    },
    // Which rule backs each line, so the page can print its citation.
    sources: {
      noteDocStamps: 'note-doc-stamps',
      intangibleTax: 'intangible-tax',
      lenderTitle: 'title-rates',
      ownerTitle: 'title-rates',
      deedDocStamps: input.county === 'miami-dade' ? (singleFamily ? 'miami-dade-surtax-sfr' : 'miami-dade-surtax') : 'deed-doc-stamps',
      propertyTax: tax.lines.length ? tax.lines[0].id : 'trim',
    },
  };
}

// Rules live in one file per authority. loadRules merges them into one list.
// `date` (YYYY-MM-DD, default today) stamps each rule with `current`: whether it is in force that day.
// Nothing is dropped: expired and pending rules stay, because the date that matters differs per rule
// (closing date for deed taxes, January 1 of the tax year for property tax), and calculate() decides.
const RULE_FILES = ['florida-statutes', 'florida-counties', 'agencies'];

async function readRuleFile(name) {
  if (typeof window !== 'undefined') return (await fetch(`rules/${name}.json`, { signal: AbortSignal.timeout(10000) })).json();
  return JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'rules', `${name}.json`), 'utf8'));
}

async function loadRules(date, read = readRuleFile) {
  const day = date || new Date().toISOString().slice(0, 10);
  const files = await Promise.all(RULE_FILES.map((n) => read(n)));
  const seen = new Set();
  const rules = [];
  for (const f of files) {
    for (const r of f.rules) {
      if (seen.has(r.id)) throw new Error(`duplicate rule id ${r.id}`);
      seen.add(r.id);
      rules.push({ ...r, current: active(r, day) });
    }
  }
  return { asOf: files.map((f) => f.asOf).sort().pop(), rules };
}


// Rules the math actually uses for this input: marked usedInMath and in force on the closing date
// (deed and note taxes) or on Jan 1 of the tax year (property tax). Drives "Used in the numbers".
function rulesInUse(rules, input = {}) {
  const closing = input.closingDate || new Date().toISOString().slice(0, 10);
  const jan1 = `${Number(closing.slice(0, 4)) + 1}-01-01`;
  return rules.filter((r) => r.usedInMath && (active(r, closing) || active(r, jan1)));
}

// Saved with every Estimate (intent 15) so it can be recomputed the same way. Bump it when calculate() changes its math.
const ENGINE_VERSION = '2026-12-07';

const api = { ENGINE_VERSION, rulesInUse, COUNTIES, countyForZip, active, loadRules, RULE_FILES, indexRules, monthlyPI, titlePremium, deedDocStamps, propertyTax, calculate };
if (typeof module !== 'undefined') module.exports = api;
else window.FLCalc = api;
