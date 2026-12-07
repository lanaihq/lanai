// The law-sync jobs only report. These tests call each pure plan() directly (no network, no gh).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const fx = (n) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures', n), 'utf8'));
const load = (n) => import(`../scripts/${n}.ts`);

test('verify: a drifted phrase opens one rule-drift issue; an unchanged page and a rule with no phrase do not', async () => {
  const { plan } = await load('verify');
  const f = fx('verify.json');
  const got = plan(f.rules, f.today, { ...f, openIssues: [] });
  assert.deepEqual(got.filter((a) => a.rule === 'drifted').map((a) => [a.op, a.labels]), [['create', ['rule-drift', 'data-refresh', 'rule:drifted']]]);
  assert.ok(!got.some((a) => a.rule === 'steady' || a.rule === 'manual-only'));
  assert.equal(plan(f.rules.filter((r) => r.id === 'steady'), f.today, f).length, 0, 'no drift, no issue');
  const down = plan(f.rules.slice(0, 1), f.today, { pages: { 'https://example.test/a': { error: 'HTTP 503' } } });
  assert.match(down[0].body, /HTTP 503/, 'an outage is reported too');
});

test('verify: an open issue for the same rule is not duplicated (no repeat comment)', async () => {
  const { plan } = await load('verify');
  const f = fx('verify.json');
  const dup = plan(f.rules, f.today, f).find((a) => a.rule === 'already-open');
  assert.equal(dup.op, 'skip');
  assert.equal(dup.number, 7);
});

test('calendar: 30 days ahead is an issue; 31 days and failed rules are not', async () => {
  const { plan } = await load('calendar');
  const rule = (id, effective, status = 'law') => ({ id, title: id, status, effective, sunset: null, usedInMath: true, url: 'https://example.test', fetchedOn: '2026-11-01' });
  const got = plan([rule('in30', '2026-12-30'), rule('in31', '2026-12-31'), rule('bad', '2026-12-05', 'failed')], '2026-11-30', {});
  assert.deepEqual(got.map((a) => `${a.kind}:${a.rule}`), ['issue:in30']);
  assert.deepEqual(got[0].labels, ['calendar', 'calendar:effective:2026-12-30', 'rule:in30']);
});

test('calendar: on the day a PR flips adopted -> law and stamps asOf, and edits nothing else', async () => {
  const { plan } = await load('calendar');
  const f = fx('calendar.json');
  const pr = plan(f.rules, f.today, f).find((a) => a.kind === 'pr');
  assert.equal(pr.rule, 'today-adopted');
  assert.deepEqual(pr.edits, [{ type: 'rule-status', id: 'today-adopted', status: 'law' }, { type: 'as-of', date: '2026-11-30' }]);
  const sunset = plan([{ ...f.rules[1], sunset: '2026-11-30', effective: null }], f.today, {}).find((a) => a.kind === 'pr');
  assert.deepEqual(sunset.edits, [{ type: 'as-of', date: '2026-11-30' }], 'a sunset only stamps asOf');
  assert.equal(plan(f.rules, f.today, { ...f, openPrs: [{ head: pr.branch }] }).find((a) => a.kind === 'pr').op, 'skip', 'no second PR');
});

test('calendar: the 30-day issue is deduped by its rule label', async () => {
  const { plan } = await load('calendar');
  const f = fx('calendar.json');
  const got = plan(f.rules, f.today, f);
  assert.equal(got.find((a) => a.rule === 'soon-open').op, 'skip');
  assert.equal(got.find((a) => a.rule === 'soon').op, 'create');
});

test('calendar --check: a passed date with no matching rules change fails; reviewing the rule clears it', async () => {
  const { check } = await load('calendar');
  const r = { id: 'x', title: 'x', status: 'adopted-not-yet-effective', effective: '2027-01-01', sunset: null, usedInMath: true, fetchedOn: '2026-11-29' };
  assert.deepEqual(check([r], '2026-12-31'), []);
  assert.equal(check([r], '2027-01-02').length, 1, 'passed, rule not reviewed since');
  assert.match(check([{ ...r, fetchedOn: '2027-01-02' }], '2027-01-02')[0], /still adopted-not-yet-effective/);
  assert.deepEqual(check([{ ...r, fetchedOn: '2027-01-02', status: 'law' }], '2027-01-02'), []);
  const sun = { ...r, status: 'law', effective: null, sunset: '2027-01-01', fetchedOn: '2027-01-01' };
  assert.match(check([sun], '2027-01-05')[0], /still used in the math/);
  assert.deepEqual(check([{ ...sun, usedInMath: false }], '2027-01-05'), []);
});

test('watch: a changed hash opens an issue labelled with every citing rule; same hash, scripts and first sight do not', async () => {
  const { plan, contentHash } = await load('watch');
  const f = fx('watch.json');
  const got = plan(f.rules, f.today, { ...f, openIssues: [] });
  const issues = got.filter((a) => a.kind === 'issue');
  const changed = issues.find((a) => a.url === 'https://example.test/changed');
  assert.ok(changed.labels.includes('rule:r-changed') && changed.labels.includes('rule:r-changed-2'));
  assert.ok(!issues.some((a) => /same|new|blocked/.test(a.url)), 'unchanged, baseline and blocked pages stay quiet');
  assert.equal(contentHash('<p>x</p><script>a=1</script>'), contentHash('<p>x</p><script>a=2</script>'), 'script noise is ignored');
  assert.notEqual(contentHash('<p>x</p>'), contentHash('<p>y</p>'));
  const pr = got.find((a) => a.kind === 'pr');
  assert.deepEqual(pr.edits.map((e) => e.type), ['watch-hashes']);
  assert.equal(pr.edits[0].hashes['https://example.test/new'].checkedOn, '2026-11-30', 'baseline recorded');
});

test('watch: an open law-watch issue for the page is not duplicated; no change means no actions', async () => {
  const { plan } = await load('watch');
  const f = fx('watch.json');
  const got = plan(f.rules, f.today, f);
  assert.equal(got.find((a) => a.url === 'https://example.test/open').op, 'skip');
  assert.equal(got.find((a) => a.kind === 'pr').op, 'open');
  assert.equal(plan(f.rules, f.today, { ...f, openPrs: [{ head: 'watch/hashes' }] }).find((a) => a.kind === 'pr').op, 'update', 'hash PR is refreshed, not duplicated');
  const quiet = plan(f.rules.filter((r) => r.id === 'r-same'), f.today, f);
  assert.deepEqual(quiet, []);
});

test('manual: one quarterly issue lists rules without a phrase, deduped per quarter, even when closed', async () => {
  const { planManual } = await load('watch');
  const f = fx('watch.json');
  const [a] = planManual(f.rules, '2026-11-30', { openIssues: [] });
  assert.equal(a.title, 'Quarterly manual check 2026-Q4');
  assert.match(a.body, /r-changed-2/);
  assert.ok(!/r-same/.test(a.body));
  assert.equal(planManual(f.rules, '2026-11-30', { openIssues: [{ number: 1, state: 'closed', labels: ['manual-check:2026-Q4'] }] })[0].op, 'skip');
  assert.equal(planManual(f.rules, '2027-01-02', { openIssues: [{ number: 1, labels: ['manual-check:2026-Q4'] }] })[0].op, 'create', 'a new quarter opens a new issue');
});

test('editRuleText changes only status and asOf, leaving every other byte', async () => {
  const { editRuleText } = await load('lib');
  const text = '{\n  "asOf": "2026-11-29",\n  "rules": [\n    { "id": "a", "status": "law", "value": 1 },\n    { "id": "b",\n      "status": "adopted-not-yet-effective", "value": 2 }\n  ]\n}\n';
  const out = editRuleText(editRuleText(text, { type: 'rule-status', id: 'b', status: 'law' }), { type: 'as-of', date: '2027-01-01' });
  assert.equal(out, text.replace('adopted-not-yet-effective', 'law').replace('2026-11-29', '2027-01-01'));
  assert.throws(() => editRuleText(text, { type: 'value', id: 'a' }));
});

test('the real rules pass the calendar check today', async () => {
  const { check } = await load('calendar');
  const { loadRules } = await load('lib');
  assert.deepEqual(check(await loadRules('2026-11-30'), '2026-11-30'), []);
});

test('calendar: no PR the day after, for reviewed rules, or for not-law rules; a closed 30-day issue is not reopened', async () => {
  const { plan } = await load('calendar');
  const base = { title: 'x', status: 'law', effective: '2026-11-30', sunset: null, usedInMath: true, url: 'https://example.test', fetchedOn: '2026-11-01' };
  const prs = (rules, today) => plan(rules, today, {}).filter((a) => a.kind === 'pr').length;
  assert.equal(prs([{ ...base, id: 'a' }], '2026-11-30'), 1);
  assert.equal(prs([{ ...base, id: 'a' }], '2026-12-01'), 0, 'the day after a merge there is no duplicate PR');
  assert.equal(prs([{ ...base, id: 'a', fetchedOn: '2026-11-30' }], '2026-11-30'), 0, 'already reviewed');
  assert.equal(prs([{ ...base, id: 'a', status: 'not-law' }], '2026-11-30'), 0);
  const warn = { ...base, id: 'w', effective: '2026-12-20' };
  const closed = [{ number: 5, state: 'closed', labels: ['calendar', 'calendar:effective:2026-12-20', 'rule:w'] }];
  assert.equal(plan([warn], '2026-11-30', { openIssues: closed })[0].op, 'skip');
});

test('editRuleText never reaches into the next rule', async () => {
  const { editRuleText } = await load('lib');
  const text = '{ "rules": [ { "id": "a", "value": 1 }, { "id": "b", "status": "law" } ] }';
  assert.throws(() => editRuleText(text, { type: 'rule-status', id: 'a', status: 'x' }), /no status/);
});

test('rule ids fit in a GitHub label (rule:<id> <= 50 chars)', async () => {
  const { loadRules } = await load('lib');
  for (const r of await loadRules('2026-11-30')) assert.ok(`rule:${r.id}`.length <= 50, r.id);
});

// Spec 26: verify and watch issues carry the five data-refresh fields, run link included.
test('verify and watch issue bodies carry the five fields and the run link', async () => {
  const { fields } = await import('../scripts/lib.ts');
  const v = await load('verify');
  const rule = { id: 'r', title: 'R', citation: 's. 1', verify: { url: 'https://example.test/v', phrase: 'Fee is $5' } };
  const tail = '\n\nRead the page, then update the rule (value, `fetchedOn`, quoted phrase) in a PR, or fix the phrase if only the wording moved. This job never edits a rule.';
  const [gone] = v.plan([rule], '2026-12-07', { pages: { 'https://example.test/v': 'nothing' }, runUrl: 'R1' });
  assert.equal(gone.body, fields({ url: 'https://example.test/v', citation: 's. 1', change: '"Fee is $5" → not on the page', rules: ['r'], checkedOn: '2026-12-07', runUrl: 'R1' }) + tail);
  const [down] = v.plan([rule], '2026-12-07', { pages: { 'https://example.test/v': { error: 'HTTP 503' } } });
  assert.equal(down.body, fields({ url: 'https://example.test/v', citation: 's. 1', change: '"Fee is $5" → page unreachable (HTTP 503)', rules: ['r'], checkedOn: '2026-12-07' }) + tail);

  const w = await load('watch');
  const url = 'https://example.test/w';
  const cited = [{ id: 'a', citation: 'c1', watch: url, status: 'law' }, { id: 'b', citation: 'c2', watch: url, status: 'law' }];
  const sha = w.contentHash('<p>new</p>');
  const [issue] = w.plan(cited, '2026-12-07', { pages: { [url]: '<p>new</p>' }, hashes: { [url]: { sha256: 'abcdef0123456789', checkedOn: 'x' } }, runUrl: 'R2' });
  assert.equal(issue.labels[1], 'data-refresh');
  assert.equal(issue.match[1], 'data-refresh');
  assert.equal(issue.body, fields({ url, citation: 'c1; c2', change: `page hash abcdef012345 → ${sha.slice(0, 12)}`, rules: ['a', 'b'], checkedOn: '2026-12-07', runUrl: 'R2' })
    + '\n\nRead what changed. If a rule is affected, update it in a PR; this job never edits a rule. Merging the hash PR acknowledges the change.');
});
