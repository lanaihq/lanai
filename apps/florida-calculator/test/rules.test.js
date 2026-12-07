const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validate } = require('./schema-validate.js');
const c = require('../calc.js');

const dir = path.join(__dirname, '..', 'rules');
const schema = JSON.parse(fs.readFileSync(path.join(dir, 'schema.json'), 'utf8'));
const file = (n) => JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8'));

test('validator rejects bad rules (it can fail)', () => {
  const bad = { asOf: '2026-11-29', rules: [{ id: 'x', status: 'maybe', usedInMath: 'yes' }] };
  const errs = validate(schema, bad);
  assert.ok(errs.some((e) => /status/.test(e)) && errs.some((e) => /missing citation/.test(e)) && errs.some((e) => /usedInMath/.test(e)), errs.join('\n'));
});

for (const name of c.RULE_FILES) {
  test(`${name}.json validates against schema.json`, () => assert.deepEqual(validate(schema, file(name)), []));
}

test('ids are unique across files and supersedes point at real rules', async () => {
  const { rules } = await c.loadRules('2026-11-30'); // throws on a duplicate id
  const ids = new Set(rules.map((r) => r.id));
  for (const r of rules) if (r.supersedes) assert.ok(ids.has(r.supersedes), `${r.id} supersedes unknown ${r.supersedes}`);
});

test('rules that are not law never feed the math', async () => {
  const { rules } = await c.loadRules('2026-11-30');
  for (const r of rules) if (['not-law', 'market-practice', 'failed'].includes(r.status)) assert.equal(r.usedInMath, false, r.id);
});

test('every agency rule has source, effective, usedInMath; unverified ones stay out of the math', () => {
  const { rules } = file('agencies');
  const ids = rules.map((r) => r.id);
  for (const id of ['fannie-reserves', 'fannie-special-assessment-delinquency', 'freddie-condo', 'agency-reserves-15pct-2027-01',
    'agency-min-down-payment', 'pmi-automatic-termination', 'agency-critical-repairs-threshold', 'non-warrantable-condo'])
    assert.ok(ids.includes(id), `agency rule ${id} missing`);
  for (const r of rules) {
    assert.match(r.source, /^https?:\/\//, `${r.id} source`);
    assert.ok('effective' in r && typeof r.usedInMath === 'boolean', r.id);
    if (!r.verify) assert.equal(r.usedInMath, false, `${r.id}: unverified agency value used in math`);
  }
  const reserve = rules.find((r) => r.id === 'agency-reserves-15pct-2027-01');
  assert.equal(reserve.effective, '2027-01-01');
  assert.equal(reserve.usedInMath, false, 'the reported 15% move stays out of the math');
});

test('market practice is never labelled law, and never counts as in force', async () => {
  const { rules } = await c.loadRules('2026-11-30');
  const r = rules.find((x) => x.id === 'non-warrantable-condo');
  assert.equal(r.status, 'market-practice');
  assert.equal(r.usedInMath, false);
  assert.equal(c.active(r, '2026-11-30'), false);
});
