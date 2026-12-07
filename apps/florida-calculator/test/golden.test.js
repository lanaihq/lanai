// The new engine must match the old engine (ofri-peretz/florida-mortgage-calculator) exactly.
// golden.json was generated once from the old repo at its last commit. Never edit it to make this pass.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const c = require('../calc.js');
const golden = require('./golden.json');

test('golden scenarios match the old engine to the cent', async () => {
  assert.equal(golden.scenarios.length, 3);
  for (const s of golden.scenarios) {
    const rules = await c.loadRules(s.input.closingDate);
    const got = c.calculate(s.input, rules);
    assert.deepEqual(got, s.expected, s.name);
  }
});
