// Every number answers six questions, filled from the rules' own `explain` templates.
// Pure data in, strings out: the page only renders what explain.js returns.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const c = require('../calc.js');
const x = require('../explain.js');
const golden = require('./golden.json');

const TODAY = '2026-11-30';
const SIX = ['what', 'why', 'how', 'who', 'change', 'when'];
const clean = (s) => typeof s === 'string' && s.trim().length > 0 && !/[{}]|undefined|NaN|null/.test(s);

async function reports() {
  const out = [];
  for (const s of golden.scenarios) {
    const { rules } = await c.loadRules(TODAY);
    out.push({ s, report: x.explainReport(s.input, rules, TODAY) });
  }
  return out;
}

test('every usedInMath rule carries all six explain templates', async () => {
  const { rules } = await c.loadRules(TODAY);
  for (const r of rules.filter((q) => q.usedInMath))
    for (const k of SIX) assert.ok(clean(r.explain[k].replace(/\{\w+\}/g, 'x')), `${r.id}.explain.${k}`);
});

test('every line of every golden scenario has six filled answers, none with a leftover placeholder', async () => {
  for (const { s, report } of await reports()) {
    assert.ok(report.lines.length >= 12, `${s.name}: only ${report.lines.length} lines`);
    for (const l of report.lines) for (const k of SIX) assert.ok(clean(l.answers[k]), `${s.name} / ${l.key}.${k}: ${JSON.stringify(l.answers[k])}`);
  }
});

test('the lines are the engine numbers, and "how" shows the result it reached', async () => {
  for (const { s, report } of await reports()) {
    const r = report.result;
    assert.deepEqual(r, c.calculate(s.input, await c.loadRules(TODAY)), s.name);
    const by = Object.fromEntries(report.lines.map((l) => [l.key, l]));
    assert.equal(by.principalInterest.amount, r.monthly.principalInterest);
    assert.equal(by.noteDocStamps.amount, r.closing.noteDocStamps);
    assert.equal(by.deedDocStamps.amount, r.sellerCustomary.deedDocStamps);
    assert.equal(by.cashToClose.amount, r.cashToClose);
    for (const l of report.lines.filter((q) => q.amount !== 0))
      assert.ok(l.answers.how.includes(x.money(Math.abs(l.amount))), `${s.name} / ${l.key}: how lacks ${x.money(Math.abs(l.amount))}: ${l.answers.how}`);
  }
});

test('the formula shows the user\'s own values', async () => {
  const [a, b] = await reports();
  const note = a.report.lines.find((l) => l.key === 'noteDocStamps').answers.how;
  assert.match(note, /5,200 units/); // ceil(520000 / 100)
  assert.match(note, /\$0\.35/);
  assert.match(note, /\$520,000\.00/);
  const pi = a.report.lines.find((l) => l.key === 'principalInterest').answers.how;
  assert.match(pi, /6\.75%/);
  assert.match(pi, /360 payments/);
  const pmi = b.report.lines.find((l) => l.key === 'pmi').answers.how;
  assert.match(pmi, /0\.5%/);
  const gross = a.report.lines.find((l) => l.key === 'grossTax').answers.how;
  assert.match(gross, /19\.9544 mills/);
});

test('each rule-backed line links its law, with the rule\'s citation', async () => {
  for (const { s, report } of await reports()) {
    const note = report.lines.find((l) => l.key === 'noteDocStamps');
    assert.equal(note.source.citation, 's.201.08(1)(a), F.S.');
    assert.match(note.source.url, /^https?:\/\//);
    assert.match(note.answers.why, /201\.08/);
    for (const l of report.lines.filter((q) => q.ruleId)) assert.ok(l.source && l.source.url, `${s.name} / ${l.key}`);
  }
});

test('"when" names the next dated change that touches the line', async () => {
  const [a, b] = await reports();
  const homestead = a.report.lines.find((l) => l.ruleId === 'const-2026-homestead');
  assert.match(homestead.answers.when, /January 1, 2027/);
  assert.match(homestead.answers.when, /\$150,000\.00/);
  assert.match(homestead.answers.change, /March 1, 2027/); // filing deadline for tax year 2027
  assert.equal(a.report.lines.find((l) => l.key === 'noteDocStamps').answers.when, 'No change scheduled.');
  assert.match(b.report.lines.find((l) => l.key === 'pmi').answers.when, /78%/);
});

test('the monthly dollar: shares add up to the monthly total, in cents, and only principal builds equity', async () => {
  for (const { s, report } of await reports()) {
    const bar = report.bar;
    const sum = Math.round(bar.parts.reduce((t, p) => t + p.amount, 0) * 100) / 100;
    assert.equal(sum, report.result.monthly.total, s.name);
    assert.ok(Math.abs(bar.parts.reduce((t, p) => t + p.share, 0) - 100) < 1e-6, s.name);
    for (const p of bar.parts) assert.match(p.label, /\$[\d,]+\.\d\d/, `${s.name}: ${p.key}`);
    assert.deepEqual(bar.parts.filter((p) => p.buildsEquity).map((p) => p.key), ['principal']);
    assert.match(bar.headline, /^\d+(\.\d)?% of your payment is not your loan/);
  }
});

test('timeline: ascending, dated, only changes after today that touch these lines', async () => {
  const [a, b] = await reports();
  for (const { report } of [a, b]) {
    const dates = report.timeline.map((e) => e.date);
    assert.deepEqual(dates, [...dates].sort());
    for (const e of report.timeline) { assert.ok(e.date > TODAY); assert.ok(clean(e.text)); }
  }
  assert.ok(a.report.timeline.some((e) => e.date === '2027-01-01' && /homestead/i.test(e.text)));
  assert.ok(a.report.timeline.some((e) => e.date === '2028-01-01'));
  assert.ok(a.report.timeline.some((e) => e.date === '2031-10-01'), 'Miami-Dade surtax sunset');
  assert.ok(b.report.timeline.some((e) => /PMI/.test(e.text)), 'PMI drop-off');
});

test('the template filler refuses a placeholder it cannot fill (it can fail)', () => {
  assert.throws(() => x.fill('{a} and {missing}', { a: 1 }), /missing/);
  assert.equal(x.fill('{a}-{b}', { a: 1, b: 'z' }), '1-z');
  assert.throws(() => x.explainLine({ key: 'k', label: 'k', amount: 1, ruleId: null, template: { what: 'w', why: 'w', how: 'h {nope}', who: 'w', change: 'c', when: 'x' }, vars: {} }, [], TODAY), /nope/);
});

test('a rule missing an answer fails loudly instead of rendering a blank', () => {
  const rule = { id: 'r', title: 'R', citation: 'c', url: 'http://x', status: 'law', effective: null, sunset: null, explain: { what: 'w' } };
  assert.throws(() => x.explainLine({ key: 'k', label: 'k', amount: 1, ruleId: 'r', vars: {} }, [rule], TODAY), /explain\.why/);
});

test('markup: a <details> per line with all six answers, escaped; timeline is an ordered list', async () => {
  const { report } = (await reports())[0];
  const html = x.toHtml(report);
  assert.equal((html.match(/<details/g) || []).length, report.lines.length);
  for (const l of report.lines) for (const k of SIX) assert.ok(html.includes(l.answers[k].replace(/&/g, '&amp;')) || html.includes(x.esc(l.answers[k])), `${l.key}.${k} missing from markup`);
  assert.match(html, /<ol class="timeline">/);
  assert.match(html, /<dt>What is it\?<\/dt>/);
  assert.equal(x.esc('<b>"&'), '&lt;b&gt;&quot;&amp;');
});
