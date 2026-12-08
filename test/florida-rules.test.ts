// @lanai/florida-rules (intent 17, R1, R2): the package runs the calculator's own files and cites every line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = require('../packages/florida-rules/index.js');
const calc = require('../apps/florida-calculator/calc.js');
const golden = require('../apps/florida-calculator/test/golden.json');

test('the package uses the calculator files themselves (R1)', () => {
  // ponytail: contents, not paths; the oxmutate sandbox rewrites the links to absolute ones.
  for (const f of ['calc.js', 'explain.js', 'rules/florida-statutes.json']) {
    assert.equal(fs.readFileSync(new URL(`../packages/florida-rules/${f}`, import.meta.url), 'utf8'), fs.readFileSync(new URL(`../apps/florida-calculator/${f}`, import.meta.url), 'utf8'), f);
  }
});

test('estimate matches calculate() and cites every line (R2)', async () => {
  for (const s of golden.scenarios) {
    const e = await pkg.estimate(s.input);
    const want = calc.calculate(s.input, await calc.loadRules(s.input.closingDate));
    const at = (k) => e.lines.find((l) => l.key === k).amount;
    assert.equal(at('monthlyTotal'), want.monthly.total, s.name);
    assert.equal(at('cashToClose'), want.cashToClose, s.name);
    for (const l of e.lines) assert.ok(l.citation && l.verifiedOn, `${s.name}: ${l.key}`);
    assert.equal(e.sources.deedDocStamps.citation, e.lines.find((l) => l.key === 'deedDocStamps').citation);
    assert.match(e.note, /verify with your closing agent/);
  }
});

test('the date argument overrides the closing date', async () => {
  assert.equal((await pkg.estimate(golden.scenarios[0].input, { date: '2027-03-01' })).closingDate, '2027-03-01');
});

test('rules({date}) returns only the Law versions in force (R5)', async () => {
  const inForce = await pkg.rules({ date: '2026-06-01' });
  assert.ok(inForce.length > 0);
  for (const r of inForce) assert.ok(calc.active(r, '2026-06-01'), r.id);
});

test('explain returns the answers and Citation for one Cost line', async () => {
  const x = await pkg.explain('deedDocStamps', golden.scenarios[0].input);
  assert.equal(x.amount, 3900);
  assert.match(x.citation, /201\.02/);
  assert.ok(x.answers.why);
  await assert.rejects(pkg.explain('nope', golden.scenarios[0].input), /unknown cost line nope/);
});

test('invalid inputs are refused by the exported schema', async () => {
  assert.equal(pkg.inputSchema.type, 'object');
  await assert.rejects(pkg.estimate({ price: '1' }), TypeError);
});
