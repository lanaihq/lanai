import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, read } from './refresh.ts';
import { summary } from './lib.ts';

const CANARY = 'CANARY-CONFIDENTIAL-7f3a';
const src = { id: 'fee', url: 'https://example.test/fee', citation: 's. 1, F.S.', asOf: '2026-12-01', rules: ['estoppel'], extract: 'exceed (\\$[\\d,]+)', public: true, cadence: 'weekly' };
const pages = { [src.url]: '<p>may not exceed $300</p>' };
const state = { fee: { sha256: 'old', value: '$250', checkedOn: '2026-11-30' } };

test('the issue text comes from the allowlist, not from every source field', () => {
  const [a] = plan([{ ...src, note: CANARY }], '2026-12-07', { pages, state });
  assert.equal(summary(a), 'issue:create:data-refresh+source:fee');
  assert.ok(!JSON.stringify([a.title, a.body, a.comment]).includes(CANARY));
  for (const f of ['Source', 'Citation', 'Old → new', 'Affected rules', 'Checked on']) assert.match(a.body, new RegExp(`\\*\\*${f}:\\*\\*`));
  assert.match(a.body, /\$250 → \$300/);
});

test('a non-public source never produces an action', () => {
  assert.equal(plan([{ ...src, public: false }], '2026-12-07', { pages, state }).length, 0);
});

test('an unreachable source joins the quarterly manual check on its third miss', () => {
  const down = { pages: { [src.url]: { error: 'HTTP 503' } }, state };
  assert.deepEqual(plan([src], '2026-12-07', { ...down, misses: { fee: 1 } }).unreachable, ['fee']);
  assert.equal(plan([src], '2026-12-07', { ...down, misses: { fee: 1 } }).length, 0);
  const open = [{ number: 5, state: 'open', labels: ['manual-check', 'manual-check:2026-Q4'] }];
  const [a] = plan([src], '2026-12-07', { ...down, misses: { fee: 2 }, openIssues: open });
  assert.equal(summary(a), 'issue:comment:manual-check:2026-Q4');
  assert.deepEqual(a.removeLabels, []);
});

test('a hash source compares the whole page', () => {
  assert.equal(read({ extract: 'hash' }, '<p>x</p>').value, null);
  assert.equal(read({ extract: '(\\d+) units' }, '<b>25</b> units').value, '25');
});
