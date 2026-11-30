const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verify, norm } = require('../verify.js');

const rule = [{ id: 'x', verify: { url: 'https://example.invalid/', phrase: 'exemption of $6,000' } }];

test('a changed official value fails, an unchanged one passes, an outage fails', async () => {
  assert.equal((await verify(rule, async () => '<p>an exemption of&nbsp;$5,000</p>')).length, 1, 'wrong value must fail');
  assert.equal((await verify(rule, async () => '<p>an Exemption of&nbsp;<b>$6,000</b></p>')).length, 0);
  assert.equal((await verify(rule, async () => { throw new Error('HTTP 500'); }))[0].reason, 'HTTP 500');
});

test('norm decodes &amp; last, so an escaped entity stays literal', () => {
  assert.equal(norm('a &amp;quot;b&amp;quot; &amp;rsquo;'), 'a &quot;b&quot; &rsquo;');
});

test('norm decodes each entity once, and keeps an out-of-range code point as text', () => {
  assert.equal(norm('&#38;quot; &#x26;amp; &#38;nbsp;'), '&quot; &amp; &nbsp;');
  assert.equal(norm('a &#99999999; b'), 'a &#99999999; b');
});
