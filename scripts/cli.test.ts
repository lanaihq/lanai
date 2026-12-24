// Runs refresh, verify and watch as the entry script, in process, with `gh` and `git` faked on PATH and fetch stubbed.
// Proves the live wiring: what each job fetches, writes and files, and what cli.main prints.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { main } from './cli.ts';
import { apply } from './gh.ts';
import { loadRules, RULES_DIR, HASH_FILE, summary } from './lib.ts';
import { contentHash } from './watch.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lanai-cli-'));
const log = path.join(tmp, 'calls.log');
fs.mkdirSync(path.join(tmp, 'bin'));
const fake = (name, extra) => fs.writeFileSync(path.join(tmp, 'bin', name),
  `#!/bin/sh\nprintf '${name} %s\\n' "$*" >> '${log}'\n${extra}\n`, { mode: 0o755 });
fake('gh', `case "$1 $2" in "issue list"|"pr list") echo '[]';; esac`);
fake('git', '');
process.env.PATH = `${path.join(tmp, 'bin')}:${process.env.PATH}`;
const cwd = path.join(tmp, 'cwd');
fs.mkdirSync(path.join(cwd, RULES_DIR), { recursive: true });
for (const f of fs.readdirSync(path.join(repo, RULES_DIR))) fs.copyFileSync(path.join(repo, RULES_DIR, f), path.join(cwd, RULES_DIR, f));
fs.rmSync(path.join(cwd, HASH_FILE), { force: true });
process.chdir(cwd);
const today = '2026-12-07';
const run = 'https://github.com/o/r/actions/runs/9';
Object.assign(process.env, { LAW_SYNC_TODAY: today, GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '9' });
for (const k of ['REFRESH_MISSES', 'REFRESH_SNAPSHOTS', 'GITHUB_STEP_SUMMARY']) delete process.env[k];

let pages = {};
const fetched = [];
globalThis.fetch = (async (url) => {
  fetched.push(url);
  if (!(url in pages)) throw new Error('offline');
  return new Response(pages[url], { status: 200 });
}) as typeof fetch;

const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '');
async function entry(t, file, ...args) {
  fs.rmSync(log, { force: true });
  fetched.length = 0;
  const argv = process.argv;
  process.argv = [argv[0], path.join(here, file), ...args];
  const out = t.mock.method(console, 'log', () => {});
  try { await import(`./${file}?run=${Math.random()}`); } finally { process.argv = argv; }
  return out.mock.calls.map((c) => c.arguments[0]);
}
const sha = (v) => createHash('sha256').update(v).digest('hex');

const SOURCES = path.join(RULES_DIR, 'sources.json');
const STATE = path.join(RULES_DIR, 'refresh-state.json');
const src = (id, url) => ({ id, url, citation: 's. 1(8)(a), F.S.', asOf: '2026-12-01', rules: ['estoppel'], extract: 'exceed (\\$[\\d,]+)', public: true, cadence: 'weekly' });

test('refresh --baseline records each readable source once and files nothing', async (t) => {
  fs.writeFileSync(SOURCES, JSON.stringify({ sources: [src('fee', 'https://e.test/a'), src('kept', 'https://e.test/a'), src('gone', 'https://e.test/b')] }));
  fs.writeFileSync(STATE, JSON.stringify({ kept: { value: '$1', sha256: 'x', checkedOn: '2026-01-01' } }));
  pages = { 'https://e.test/a': 'may not exceed $300' };
  const out = await entry(t, 'refresh.ts', '--baseline');
  assert.deepEqual(out, ['0 action(s): none']);
  assert.deepEqual(fetched, ['https://e.test/a', 'https://e.test/b']);
  assert.equal(fs.readFileSync(STATE, 'utf8'), `${JSON.stringify({
    kept: { value: '$1', sha256: 'x', checkedOn: '2026-01-01' },
    fee: { sha256: sha('$300'), value: '$300', checkedOn: today },
  }, null, 2)}\n`);
  assert.equal(calls(), 'gh issue list --state all --limit 1000 --json number,labels,state\ngh pr list --state open --limit 200 --json headRefName\n');
});

test('refresh files changed values, counts misses, notes the summary and writes snapshot rows', async (t) => {
  fs.writeFileSync(STATE, JSON.stringify({ fee: { value: '$300', sha256: sha('$300'), checkedOn: '2026-11-30' } }));
  fs.writeFileSync(SOURCES, JSON.stringify({ sources: [src('fee', 'https://e.test/a'), src('gone', 'https://e.test/b'), src('lost', 'https://e.test/c')] }));
  pages = { 'https://e.test/a': 'may not exceed $350' };
  const misses = path.join(tmp, 'misses.json'); fs.writeFileSync(misses, JSON.stringify({ gone: 1, old: 5 }));
  const summary = path.join(tmp, 'summary.md'); fs.writeFileSync(summary, 'x\n');
  const snaps = path.join(tmp, 'snaps.json');
  Object.assign(process.env, { REFRESH_MISSES: misses, GITHUB_STEP_SUMMARY: summary, REFRESH_SNAPSHOTS: snaps });
  try {
    const out = await entry(t, 'refresh.ts');
    assert.deepEqual(out, ['1 action(s): issue:create:data-refresh+source:fee']);
  } finally {
    for (const k of ['REFRESH_MISSES', 'REFRESH_SNAPSHOTS', 'GITHUB_STEP_SUMMARY']) delete process.env[k];
  }
  assert.equal(fs.readFileSync(misses, 'utf8'), JSON.stringify({ gone: 2, lost: 1 }));
  assert.equal(fs.readFileSync(summary, 'utf8'), 'x\nUnreachable data sources: gone, lost\n');
  assert.equal(fs.readFileSync(snaps, 'utf8'), JSON.stringify([{ source_id: 'fee', fetched_on: today, sha256: sha('$350'), value: '$350', run_url: run }]));
  assert.match(calls(), /^gh issue create --title Data refresh: fee changed --body - \*\*Source:\*\* https:\/\/e\.test\/a$/m);
  assert.match(calls(), new RegExp(`- \\*\\*Run:\\*\\* ${run}`));
  assert.match(calls(), /--label data-refresh --label source:fee --label rule:estoppel --label sha:[0-9a-f]{12} --label post-submit$/m);
});

test('refresh with everything reachable leaves the step summary alone', async (t) => {
  pages = { 'https://e.test/a': 'may not exceed $350', 'https://e.test/b': 'exceed $1', 'https://e.test/c': 'exceed $2' };
  const summary = path.join(tmp, 'quiet.md'); fs.writeFileSync(summary, 'x\n');
  process.env.GITHUB_STEP_SUMMARY = summary;
  try { await entry(t, 'refresh.ts'); } finally { delete process.env.GITHUB_STEP_SUMMARY; }
  assert.equal(fs.readFileSync(summary, 'utf8'), 'x\n');
});

test('refresh with no sources file plans nothing and fetches nothing', async (t) => {
  fs.rmSync(SOURCES);
  assert.deepEqual(await entry(t, 'refresh.ts'), ['0 action(s): none']);
  assert.deepEqual(fetched, []);
});

test('a source unreachable a third time joins the quarterly manual check', async (t) => {
  fs.writeFileSync(SOURCES, JSON.stringify({ sources: [src('fee', 'https://e.test/a'), src('gone', 'https://e.test/b')] }));
  pages = { 'https://e.test/a': 'may not exceed $350' };
  const misses = path.join(tmp, 'third.json'); fs.writeFileSync(misses, JSON.stringify({ gone: 2 }));
  process.env.REFRESH_MISSES = misses;
  try { await entry(t, 'refresh.ts'); } finally { delete process.env.REFRESH_MISSES; }
  assert.match(calls(), /could not be read 3 runs in a row \(2026-12-07\): https:\/\/e\.test\/b/);
  assert.match(calls(), /--label manual-check --label manual-check:2026-Q4 --label unreachable:gone/);
});

test('verify files one drift issue per rule whose page lost its phrase', async (t) => {
  const rules = (await loadRules(today)).filter((r) => r.verify);
  const lost = rules[0].verify.url;
  const all = rules.map((r) => r.verify.phrase).join(' ');
  pages = Object.fromEntries(rules.map((r) => [r.verify.url, r.verify.url === lost ? '' : all]));
  const ids = rules.filter((r) => r.verify.url === lost).map((r) => r.id);
  const out = await entry(t, 'verify.ts');
  assert.deepEqual(out, [`${ids.length} action(s): ${ids.map((id) => `issue:create:rule-drift+data-refresh+rule:${id}`).join(', ')}`]);
  assert.match(calls(), new RegExp(`- \\*\\*Run:\\*\\* ${run}`));
});

test('watch files a page change and records hashes; --manual files the quarterly list', async (t) => {
  const rules = (await loadRules(today)).filter((r) => r.watch && r.status !== 'failed');
  const url = rules[0].watch;
  fs.writeFileSync(HASH_FILE, JSON.stringify({ [url]: { sha256: 'a'.repeat(64), checkedOn: '2026-01-01' } }));
  pages = { [url]: 'new text' };
  const out = await entry(t, 'watch.ts');
  assert.match(out[0], /^2 action\(s\): issue:create:law-watch\+data-refresh\+\S+, pr:open:watch\/hashes$/);
  assert.match(calls(), new RegExp(`page hash aaaaaaaaaaaa → ${contentHash('new text').slice(0, 12)}`));
  assert.match(calls(), /^git checkout -B watch\/hashes$/m);
  assert.match(calls(), / --label law-watch --label data-refresh --label /);
  const manual = await entry(t, 'watch.ts', '--manual');
  assert.deepEqual(manual, ['1 action(s): issue:create:manual-check:2026-Q4']);
  assert.deepEqual(fetched, []);
});

test('refresh --dry-run plans the refresh fixture and matches its expect', async (t) => {
  const exit = t.mock.method(process, 'exit', (code) => { throw new Error(`exit ${code}`); });
  const out = await entry(t, 'refresh.ts', '--dry-run');
  const fx = JSON.parse(fs.readFileSync(path.join(here, '..', 'test', 'fixtures', 'refresh.json'), 'utf8'));
  assert.deepEqual(JSON.parse(out[0]).map(summary), fx.expect);
  assert.equal(exit.mock.callCount(), 0);
  assert.deepEqual(fetched, []);
});

test('dry-run prints the plan with two-space JSON and exits 1 when it leaks the canary', async (t) => {
  const file = path.join(tmp, 'job.ts');
  const argv = process.argv;
  process.argv = [argv[0], file, '--dry-run'];
  const out = t.mock.method(console, 'log', () => {});
  const err = t.mock.method(console, 'error', () => {});
  t.mock.method(process, 'exit', (code) => { throw new Error(`exit ${code}`); });
  try {
    await assert.rejects(main(pathToFileURL(file).href, { fixture: 'refresh.json', plan: (_r, _d, fx) => [{ leak: fx.canary }] }), /exit 1/);
  } finally { process.argv = argv; }
  assert.equal(out.mock.calls[0].arguments[0], JSON.stringify([{ leak: 'CANARY-CONFIDENTIAL-7f3a' }], null, 2));
  assert.equal(err.mock.calls[0].arguments[0], 'dry-run for refresh.json leaked the canary CANARY-CONFIDENTIAL-7f3a');
});

test('a comment action labels the new version and drops the replaced ones', () => {
  fs.rmSync(log, { force: true });
  apply([{ kind: 'issue', op: 'comment', number: 7, title: 't', body: 'b', comment: 'newer', version: 'sha:1', removeLabels: ['sha:0', 'sha:2'] }]);
  assert.equal(calls(), 'gh label create sha:1 --force --description law-sync\ngh issue comment 7 --body newer\ngh issue edit 7 --add-label sha:1 --remove-label sha:0 --remove-label sha:2\n');
});

test('a secret in a comment or a PR stops before any call', () => {
  fs.rmSync(log, { force: true });
  assert.throws(() => apply([{ kind: 'issue', op: 'comment', number: 7, title: 't', body: 'b', comment: 'postgres://x', version: 'v', removeLabels: [] }]), /not public/);
  assert.throws(() => apply([{ kind: 'pr', op: 'open', branch: 'b', title: 'postgres://x', body: '', edits: [] }]), /not public/);
  assert.throws(() => apply([{ kind: 'pr', op: 'open', branch: 'b', title: 't', body: 'postgres://x', edits: [] }]), /not public/);
  assert.equal(calls(), '');
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
