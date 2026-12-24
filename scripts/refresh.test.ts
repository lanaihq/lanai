import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { plan, read, STATE_FILE, SOURCES_FILE } from './refresh.ts';
import { summary, fields, runUrl } from './lib.ts';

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

// Exact shapes, so a changed label, title or line fails (mutation testing, spec 26).
const hex = (s) => createHash('sha256').update(s).digest('hex');

test('a changed value plans one fully labelled issue', () => {
  const [a] = plan([src], '2026-12-07', { pages, state, runUrl: 'https://run/1' });
  const v = `sha:${hex('$300').slice(0, 12)}`;
  assert.deepEqual(a.labels, ['data-refresh', 'source:fee', 'rule:estoppel', v]);
  assert.deepEqual(a.match, ['data-refresh', 'source:fee']);
  assert.equal(a.version, v);
  assert.equal(a.replaces, 'sha:');
  assert.equal(a.kind, 'issue');
  assert.equal(a.title, 'Data refresh: fee changed');
  const five = fields({ url: src.url, citation: src.citation, change: '$250 → $300', rules: ['estoppel'], checkedOn: '2026-12-07', runUrl: 'https://run/1' });
  assert.equal(a.body, `${five}\n\nThe Scout opens a PR that records the new value in \`${STATE_FILE}\`. A PR that changes a rule waits for a person.`);
  assert.equal(a.comment, `The source changed again.\n\n${five}`);
  assert.equal(STATE_FILE, 'apps/florida-calculator/rules/refresh-state.json');
  assert.equal(SOURCES_FILE, 'apps/florida-calculator/rules/sources.json');
});

test('an unchanged value, a missing baseline or no fetched data plans nothing', () => {
  assert.equal(plan([src], '2026-12-07', { pages, state: { fee: { sha256: hex('$300') } } }).length, 0);
  assert.equal(plan([src], '2026-12-07', { pages }).length, 0);
  assert.deepEqual(plan([src], '2026-12-07').unreachable, ['fee']);
  assert.deepEqual(plan([src], '2026-12-07', { pages, state }).unreachable, []);
});

test('a hash source shows its sha in the change line', () => {
  const h = { ...src, extract: 'hash' };
  const [a] = plan([h], '2026-12-07', { pages, state: { fee: { sha256: 'abcdef0123456789', value: null } } });
  assert.match(a.body, /\*\*Old → new:\*\* sha abcdef012345 → sha [0-9a-f]{12}\n/);
});

test('read: trims the capture, ignores case, hashes the value, and misses cleanly', () => {
  assert.deepEqual(read({ extract: 'FEE (\\S+ )' }, 'fee $5 '), { sha256: hex('$5'), value: '$5' });
  assert.equal(read({ extract: 'nope (\\d)' }, 'x'), null);
  assert.equal(read({ extract: 'hash' }, { error: 'down' }), null);
  assert.equal(read({ extract: 'hash' }, '<p>x</p>').sha256.length, 64);
});

test('the third miss opens the quarterly issue with the manual list when none is open', () => {
  const down = { pages: { [src.url]: { error: 'HTTP 503' } }, state };
  assert.equal(plan([src], '2026-12-07', { ...down }).length, 0);
  const line = `- [ ] Data source \`fee\` could not be read 3 runs in a row (2026-12-07): ${src.url}`;
  const [a] = plan([src], '2026-12-07', { ...down, misses: { fee: 2 } });
  assert.deepEqual([a.op, a.kind, a.labels, a.match, a.version, a.title, a.body, a.comment],
    ['create', 'issue', ['manual-check', 'manual-check:2026-Q4', 'unreachable:fee'], ['manual-check:2026-Q4'], 'unreachable:fee', 'Quarterly manual check 2026-Q4', line, line]);
  const rules = [{ id: 'r1', status: 'law', citation: 'c', url: 'u' }];
  const [b] = plan([src], '2026-12-07', { ...down, misses: { fee: 3 }, rules });
  assert.ok(b.body.startsWith('1 rule(s) have no machine-checkable phrase.'));
  assert.ok(b.body.endsWith(`\n${line}`));
});

test('fields and runUrl', () => {
  assert.equal(fields({ url: 'u', citation: 'c', change: 'a → b', rules: [], checkedOn: 'd' }),
    '- **Source:** u\n- **Citation:** c\n- **Old → new:** a → b\n- **Affected rules:** none\n- **Checked on:** d');
  assert.match(fields({ url: 'u', citation: 'c', change: 'x', rules: ['a', 'b'], checkedOn: 'd', runUrl: 'R' }), /- \*\*Affected rules:\*\* `a`, `b`\n- \*\*Checked on:\*\* d\n- \*\*Run:\*\* R$/);
  assert.equal(runUrl({ GITHUB_SERVER_URL: 'https://g', GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '9' }), 'https://g/o/r/actions/runs/9');
  for (const k of ['GITHUB_SERVER_URL', 'GITHUB_REPOSITORY', 'GITHUB_RUN_ID']) {
    const env = { GITHUB_SERVER_URL: 'https://g', GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '9', [k]: '' };
    assert.equal(runUrl(env), undefined);
  }
});

test('dedupe skips an open issue that already carries the version, and a closed one it may match', async () => {
  const { dedupe } = await import('./lib.ts');
  const a = { kind: 'issue', match: ['m'], version: 'sha:1', replaces: 'sha:' };
  assert.deepEqual(dedupe([a], { openIssues: [{ number: 3, state: 'open', labels: ['m', 'sha:1'] }] }), [{ ...a, op: 'skip', number: 3 }]);
  assert.deepEqual(dedupe([{ ...a, matchClosed: true }], { openIssues: [{ number: 4, state: 'closed', labels: ['m'] }] }), [{ ...a, matchClosed: true, op: 'skip', number: 4 }]);
  // A new version comments and drops only the labels it replaces.
  assert.deepEqual(dedupe([a], { openIssues: [{ number: 5, state: 'open', labels: ['m', 'sha:0', 'x-sha:9'] }] }), [{ ...a, op: 'comment', number: 5, removeLabels: ['sha:0'] }]);
});
