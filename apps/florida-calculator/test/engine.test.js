// Math, date gating, deed stamps, title tiers, ZIP lookup, property tax: ported from the old repo's test.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const c = require('../calc.js');

const RULES = { rules: [] };
const R = {};
test.before(async () => {
  Object.assign(RULES, await c.loadRules('2026-06-01'));
  Object.assign(R, c.indexRules(RULES));
});

const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg}: got ${actual}, expected ${expected} +/-${tol}`);

test('date gating', () => {
  assert.equal(c.active({ status: 'law' }, '2026-01-01'), true);
  assert.equal(c.active({ status: 'failed' }, '2030-01-01'), false, 'failed never applies');
  assert.equal(c.active({ status: 'not-law' }, '2030-01-01'), false, 'pending never applies');
  assert.equal(c.active({ status: 'adopted-not-yet-effective', effective: '2027-01-01' }, '2026-12-31'), false);
  assert.equal(c.active({ status: 'adopted-not-yet-effective', effective: '2027-01-01' }, '2027-01-01'), true);
  assert.equal(c.active({ status: 'law', sunset: '2031-10-01' }, '2031-10-01'), false, 'sunset day is out');
});

test('loadRules stamps current and keeps expired rules', async () => {
  const early = await c.loadRules('2026-06-01');
  const late = await c.loadRules('2031-10-01');
  const id = (rs, k) => rs.rules.find((r) => r.id === k);
  assert.equal(id(early, 'miami-dade-surtax').current, true);
  assert.equal(id(late, 'miami-dade-surtax').current, false, 'expired, not deleted');
  assert.equal(id(early, 'const-2026-homestead').current, false, 'effective 2027-01-01');
  assert.equal(early.rules.length, late.rules.length);
  await assert.rejects(c.loadRules('2026-06-01', async () => ({ asOf: 'x', rules: [{ id: 'a' }, { id: 'a' }] })), /duplicate/);
});

test('amortization', () => {
  near(c.monthlyPI(480000, 0.075, 30), 3356.23, 0.01, 'P&I 30yr');
  near(c.monthlyPI(100000, 0.06, 15), 843.86, 0.01, 'P&I 15yr');
  assert.equal(c.monthlyPI(120000, 0, 10), 1000, 'zero rate');
});

test('deed doc stamps, title premium, ZIP', () => {
  const D = '2026-06-01';
  assert.equal(c.deedDocStamps(500000, 'broward', true, R, D), 3500);
  assert.equal(c.deedDocStamps(100050, 'broward', true, R, D), 700.7, 'fraction of $100 rounds up');
  assert.equal(c.deedDocStamps(500000, 'miami-dade', true, R, D), 3000);
  assert.equal(c.deedDocStamps(500000, 'miami-dade', false, R, D), 5250);
  assert.equal(c.deedDocStamps(500000, 'miami-dade', false, R, '2031-10-01'), 3000, 'surtax gone after sunset');
  assert.equal(c.titlePremium(500000, R['title-rates'].value.tiers), 2575);
  assert.equal(c.titlePremium(1500000, R['title-rates'].value.tiers), 575 + 4500 + 1250);
  assert.equal(c.countyForZip('33137'), 'miami-dade');
  assert.equal(c.countyForZip('33021'), 'broward');
  assert.equal(c.countyForZip('33401'), 'palm-beach');
  assert.equal(c.countyForZip('32801'), 'other');
  assert.equal(c.countyForZip('1234'), null);
});

test('property tax by tax year', () => {
  const base = { price: 400000, down: 20, downIsPercent: true, rate: 7, term: 30, county: 'other', homestead: true };
  const tax = (extra, rules = RULES) => c.calculate({ ...base, ...extra }, rules).propertyTax;
  assert.equal(tax({ homestead: false, closingDate: '2026-06-01' }).annual, 7200);
  near(tax({ closingDate: '2025-06-01' }).annual, (375000 * 6 + 348589 * 12) / 1000, 0.01, '2026 homestead');
  const t27 = tax({ closingDate: '2026-06-01', residentSince: '2020-01-01' });
  assert.equal(t27.taxYear, 2027);
  assert.equal(t27.annual, 5250);
  assert.equal(t27.lines[0].id, 'const-2026-homestead');
  assert.equal(t27.paidInNovember, 5040);
  assert.equal(tax({ closingDate: '2027-06-01', residentSince: '2020-01-01' }).annual, 4050);
  const nr = tax({ closingDate: '2027-06-01', residentSince: '2027-03-01' });
  assert.equal(nr.annual, 6450);
  assert.ok(nr.notes.includes('new-resident'));
  assert.equal(tax({ closingDate: '2027-06-01' }).annual, 6450, 'unknown residence date -> new-resident');
  const failed = { rules: RULES.rules.map((r) => (r.id === 'const-2026-homestead' ? { ...r, status: 'failed' } : r)) };
  near(tax({ closingDate: '2026-06-01', residentSince: '2020-01-01' }, failed).annual, (375000 * 6 + 348589 * 12) / 1000, 0.01, 'failed amendment excluded');
  const w = tax({ closingDate: '2026-06-01', residentSince: '2020-01-01', exemptions: { widow: true } });
  assert.equal(w.annual, (370000 * 6 + 245000 * 12) / 1000);
  assert.deepEqual(w.lines[1], { id: 'widow-blind-disabled', savings: 90 });
  assert.equal(tax({ closingDate: '2026-06-01', exemptions: { vetTotal: true } }).annual, 0);
  assert.equal(tax({ closingDate: '2026-06-01', residentSince: '2020-01-01', exemptions: { vetCombatPct: 40 } }).annual, 3150);
  assert.equal(tax({ closingDate: '2026-06-01', residentSince: '2020-01-01', exemptions: { deployedDays: 73 } }).annual, 4200);
});

test('full case', () => {
  const base = { price: 400000, down: 20, downIsPercent: true, rate: 7, term: 30, county: 'other', homestead: true };
  const r = c.calculate({ ...base, county: 'miami-dade', millage: 19, homestead: false, price: 600000, hoa: 900, insurance: 150, closingDate: '2026-06-01' }, RULES);
  assert.equal(r.loan, 480000);
  assert.equal(r.monthly.pmi, 0);
  assert.equal(r.closing.noteDocStamps, 1680);
  assert.equal(r.closing.intangibleTax, 960);
  assert.equal(r.closing.ownerTitle, 575 + 500000 * 0.005);
  assert.equal(r.sellerCustomary.deedDocStamps, 3600);
  near(r.monthly.total, c.monthlyPI(480000, 0.07, 30) + (600000 * 0.019) / 12 + 900 + 150, 0.02, 'monthly total');
  near(r.cashToClose, 120000 + 1680 + 960 + 25 + 3075, 0.01, 'cash to close');
  near(c.calculate({ ...base, down: 10, county: 'broward' }, RULES).monthly.pmi, (360000 * 0.005) / 12, 0.01, 'PMI below 20% down');
  assert.equal(c.calculate({ ...base, county: 'palm-beach' }, RULES).closing.ownerTitle, 0);
});

test('calc.js has no backend or sign-in code', () => {
  assert.ok(!/FL_CONFIG|supabase|leads/i.test(fs.readFileSync(path.join(__dirname, '..', 'calc.js'), 'utf8')));
});

test('"Used in the numbers" lists only rules used in the math and in force for this closing', async () => {
  const ids = async (closingDate) => c.rulesInUse((await c.loadRules(closingDate)).rules, { closingDate }).map((r) => r.id);
  const old = (await c.loadRules('2025-06-01')).rules.filter((r) => r.usedInMath).map((r) => r.id); // the old page filter
  assert.ok(old.includes('const-2026-homestead'), 'the old filter listed it for any date');

  const early = await ids('2025-06-01'); // tax year 2026: Amendment 3 not yet in force
  assert.ok(!early.includes('const-2026-homestead'), 'not yet in force');
  assert.ok(early.includes('homestead-base'));
  assert.ok((await ids('2026-12-15')).includes('const-2026-homestead'), 'tax year 2027 uses it');
  assert.ok(!(await ids('2032-01-15')).includes('miami-dade-surtax'), 'expired rule hidden');
  for (const d of ['2025-06-01', '2026-12-15', '2032-01-15'])
    assert.ok(!(await ids(d)).includes('non-warrantable-condo') && !(await ids(d)).includes('soh-cap'), 'not used in the math');
});
