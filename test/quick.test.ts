// quick.js (intent 27, spec step 2): every Quick answer gives the engine the same totals as the matching Advanced
// inputs, on each golden case, and the golden cases told as Quick answers still match the old engine to the cent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const calc = require('../apps/florida-calculator/calc.js');
const quick = require('../apps/florida-calculator/quick.js');
const golden = require('../apps/florida-calculator/test/golden.json');
const html = fs.readFileSync(new URL('../apps/florida-calculator/index.html', import.meta.url), 'utf8');
const run = async (input) => calc.calculate(input, await calc.loadRules(input.closingDate));

// What the Advanced form sets for each answer, written from the spec rather than from quick.js.
const NO_EX = { senior: false, vet10: false, disabled: false, widow: false, firstResponder: false };
const ex = (k) => (s) => ({ homestead: true, exemptions: { ...s.exemptions, ...NO_EX, ...(k ? { [k]: true } : {}) } });
const ADVANCED: Record<string, Record<string, [Record<string, any>, (s: any) => any]>> = {
  q1: {
    300000: [{}, () => ({ price: 300000 })], 400000: [{}, () => ({ price: 400000 })], 500000: [{}, () => ({ price: 500000 })],
    750000: [{}, () => ({ price: 750000 })], 1000000: [{}, () => ({ price: 1000000 })], typed: [{ q1price: '612345' }, () => ({ price: 612345 })],
  },
  q2: { yes: [{}, () => ({ homestead: true })], no: [{}, () => ({ homestead: false })] },
  q3: {
    'miami-dade': [{}, () => ({ county: 'miami-dade' })], broward: [{}, () => ({ county: 'broward' })], 'palm-beach': [{}, () => ({ county: 'palm-beach' })],
    hillsborough: [{}, () => ({ county: 'other' })], orange: [{}, () => ({ county: 'other' })], other: [{ q3c: 'palm-beach' }, () => ({ county: 'palm-beach' })],
  },
  q4: { 3.5: [{}, () => ({ down: 3.5, downIsPercent: true })], 5: [{}, () => ({ down: 5, downIsPercent: true })], 10: [{}, () => ({ down: 10, downIsPercent: true })], 20: [{}, () => ({ down: 20, downIsPercent: true })], unsure: [{}, () => ({})] },
  q5: { house: [{}, () => ({ hoa: 0 })], condo: [{}, () => ({})] },
  q6: {
    senior: [{ q2: 'yes' }, ex('senior')], vet: [{ q2: 'yes' }, ex('vet10')], disabled: [{ q2: 'yes' }, ex('disabled')],
    widow: [{ q2: 'yes' }, ex('widow')], responder: [{ q2: 'yes' }, ex('firstResponder')], none: [{ q2: 'yes' }, ex(null)],
  },
};

test('every Quick answer has an Advanced twin, and back', () => {
  assert.deepEqual(Object.keys(quick.MAP), Object.keys(ADVANCED));
  for (const step of Object.keys(ADVANCED)) assert.deepEqual(Object.keys(quick.MAP[step]).sort(), Object.keys(ADVANCED[step]).sort(), step);
});

for (const s of golden.scenarios) {
  test(`every Quick answer gives the Advanced totals: ${s.name}`, async () => {
    for (const [step, answers] of Object.entries(ADVANCED)) {
      for (const [value, [ctx, adv]] of Object.entries(answers)) {
        const got = await run(quick.toInput({ ...ctx, [step]: value }, s.input));
        const want = await run({ ...s.input, ...adv(s.input) });
        assert.deepEqual(got, want, `${step}=${value}`);
      }
    }
  });
}

test('the golden cases told as Quick answers match the old engine to the cent', async () => {
  const told = [
    { q1: 'typed', q1price: '650000', q2: 'yes', q3: 'miami-dade', q4: '20', q5: 'condo', q6: ['none'] },
    { q1: 'typed', q1price: '720000', q2: 'yes', q3: 'broward', q4: '10', q5: 'house', q6: ['widow'] },
    { q1: 'typed', q1price: '410000', q2: 'no', q3: 'other', q3c: 'lake', q4: 'unsure', q5: 'condo', q6: ['senior'] },
  ];
  for (const [i, s] of golden.scenarios.entries()) assert.deepEqual(await run(quick.toInput(told[i], s.input)), s.expected, s.name);
});

test('the exemptions Step counts only for a main home', () => {
  assert.deepEqual(quick.fromAnswers({ q2: 'no', q6: ['senior'] }), { homestead: false });
  assert.deepEqual(quick.fromAnswers({ q2: 'yes', q6: ['senior', 'widow'] }).exemptions, { ...NO_EX, senior: true, widow: true });
});

test('a typed price must be a positive number', () => {
  assert.deepEqual(quick.fromAnswers({ q1: 'typed', q1price: '' }), {});
  assert.deepEqual(quick.fromAnswers({ q1: 'typed', q1price: '-5' }), {});
  assert.deepEqual(quick.fromAnswers({ q1: 'nope' }), {});
});

test('what the answers leave unset is our assumption', () => {
  assert.deepEqual(quick.assumed({}), ['price', 'main home', 'county', 'down payment', 'HOA fee', 'interest rate', 'insurance', 'lender fees']);
  assert.deepEqual(quick.assumed({ q1: '400000', q2: 'yes', q3: 'broward', q4: '5', q5: 'house' }), ['interest rate', 'insurance', 'lender fees']);
  assert.deepEqual(quick.assumed({ q3: 'orange' }).slice(-1), ['tax rate']);
});

test('DEFAULTS are the Advanced form defaults in index.html', () => {
  const value = (id) => new RegExp(`id="${id}"[^>]*\\bvalue="([^"]*)"`).exec(html)?.[1];
  const first = (id) => new RegExp(`id="${id}"[^>]*>\\s*<option value="([^"]*)"`).exec(html)?.[1];
  const d = quick.DEFAULTS;
  for (const k of ['price', 'down', 'rate', 'pmiRate', 'hoa', 'insurance', 'flood', 'cushion', 'otherFees']) assert.equal(Number(value(k)), d[k], k);
  assert.equal(Number(first('term')), d.term);
  for (const k of ['downIsPercent', 'singleFamily', 'homestead']) assert.equal(first(k) === '1', d[k], k);
  assert.equal(Object.keys(calc.COUNTIES)[0], d.county, 'the county select starts on the first county in calc.js');
  assert.deepEqual(d.exemptions, {});
});
