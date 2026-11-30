const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verify } = require('../verify.js');

const rule = [{ id: 'x', verify: { url: 'https://example.invalid/', phrase: 'exemption of $6,000' } }];

test('a changed official value fails, an unchanged one passes, an outage fails', async () => {
  assert.equal((await verify(rule, async () => '<p>an exemption of&nbsp;$5,000</p>')).length, 1, 'wrong value must fail');
  assert.equal((await verify(rule, async () => '<p>an Exemption of&nbsp;<b>$6,000</b></p>')).length, 0);
  assert.equal((await verify(rule, async () => { throw new Error('HTTP 500'); }))[0].reason, 'HTTP 500');
});
