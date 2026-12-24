import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { mkdtempSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, loadedLines, CONTEXT_BUDGET_LINES, unregisteredSignOffs, publishProblems, checkWorkflows, sourceErrors, scoutErrors } from './check-practices.ts';

test('the repo satisfies its own practices', () => {
  assert.deepEqual(check(), []);
});

test('context stays inside the budget', () => {
  assert.ok(loadedLines('CLAUDE.md') <= CONTEXT_BUDGET_LINES);
});

test('a sign-off marker without a register row fails', () => {
  const files = [
    { path: 'a.md', text: '**Needs professional sign-off** (entity).' },
    { path: 'b.md', text: 'Legal text is **Needs professional sign-off**.' },
  ];
  assert.deepEqual(unregisteredSignOffs(files, ''), ['a.md']);
  assert.deepEqual(unregisteredSignOffs(files, '| 1 | `a.md` |'), []);
});

test('publish.yml must tag, wait for approval and publish both packages with provenance', () => {
  const lines = [
    "    tags: ['rules-v*']",
    '    environment: npm',
    '      - run: npm publish --provenance -w packages/florida-rules',
    '      - run: npm publish --provenance -w packages/florida-rules-mcp',
  ];
  assert.deepEqual(publishProblems(lines.join('\n')), []);
  const all = publishProblems('');
  assert.equal(all.length, 4);
  assert.ok(all.every((m) => m.startsWith('publish.yml must')));
  lines.forEach((_, i) => assert.deepEqual(publishProblems(lines.filter((_, j) => j !== i).join('\n')), [all[i]]));
  // An unquoted tag pattern is fine; a publish line with more after the package path is not that package.
  assert.deepEqual(publishProblems(lines.join('\n').replace("['rules-v*']", '[rules-v*]')), []);
  assert.deepEqual(publishProblems(lines.join('\n').replace(/florida-rules-mcp$/m, 'florida-rules-mcp-x')), [all[3]]);
});

test('a checkout without publish.yml fails the workflow check', () => {
  const cwd = process.cwd();
  process.chdir(mkdtempSync(join(tmpdir(), 'wf-')));
  try {
    const errors = [];
    checkWorkflows(errors);
    assert.ok(errors.includes('publish.yml must run on a rules-v* tag'));
  } finally {
    process.chdir(cwd);
  }
});

test('a Data source with no citation, or not public, fails', () => {
  const ok = { id: 'a', url: 'https://x.test', citation: 's. 1, F.S.', asOf: '2026-12-07', rules: [], hash: true, public: true, cadence: 'weekly' };
  assert.deepEqual(sourceErrors({ sources: [ok] }), []);
  const { citation: _citation, ...noCite } = ok;
  assert.ok(sourceErrors({ sources: [noCite] }).some((e) => /missing citation/.test(e)));
  assert.ok(sourceErrors({ sources: [{ ...ok, public: false }] }).some((e) => /public/.test(e)));
});

test('scout.yml may only run on schedule or workflow_dispatch, and holds no database secret', () => {
  const ok = "name: scout\non:\n  schedule:\n    - cron: '0 9 * * *'\n  workflow_dispatch:\npermissions:\n  contents: write\n";
  assert.deepEqual(scoutErrors(ok), []);
  assert.ok(scoutErrors(ok.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  issues:\n    types: [opened]\n')).length > 0);
  assert.ok(scoutErrors(`${ok}env:\n  X: \${{ secrets.LANAI_REFRESH_DB_URL }}\n`).length > 0);
  assert.ok(scoutErrors('name: scout\non: [issues]\n').length > 0);
});

test('sourceErrors names a source with both or neither of extract and hash', () => {
  const base = { id: 'a', url: 'https://x.test', citation: 's. 1, F.S.', asOf: '2026-12-07', rules: [], public: true, cadence: 'weekly' };
  assert.deepEqual(sourceErrors({ sources: [{ ...base, hash: true, extract: 'x(\\d)' }, { ...base, id: 'b' }] }).filter((e) => /exactly one/.test(e)),
    ['sources.json a: needs exactly one of extract or hash', 'sources.json b: needs exactly one of extract or hash']);
  assert.ok(!sourceErrors({}).some((e) => /exactly one/.test(e)));
});

test('scoutErrors reads only the top-level on: block and its two-space keys', () => {
  const ok = "name: scout\non:  \n  schedule:\n    - cron: '0 9 * * *'\n  workflow_dispatch:\n    inputs:\n      x:\n        type: string\njobs:\n  run: echo\n";
  assert.deepEqual(scoutErrors(`# runs on: a schedule\n${ok}`), []);
  assert.deepEqual(scoutErrors(ok.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  issues:\n')), ['scout.yml: trigger issues is not allowed']);
  assert.deepEqual(scoutErrors('on: [issues]\n'), ['scout.yml: `on:` must be a block of schedule and workflow_dispatch only']);
  assert.deepEqual(scoutErrors(`${ok}env:\n  X: LANAI_REFRESH_DB_URL\n`), ['scout.yml: must not reference LANAI_REFRESH_DB_URL']);
});

test('check() runs the scout and sources checks on the real files', (t) => {
  const real = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (p, ...rest) => {
    if (String(p).endsWith('scout.yml')) return 'on: [issues]\n';
    if (String(p).endsWith('sources.json')) return JSON.stringify({ sources: [{ id: 'a', url: 'https://x.test', citation: 'c', asOf: '2026-12-07', rules: [], public: true, cadence: 'weekly' }] });
    return real.call(fs, p, ...rest);
  });
  syncBuiltinESMExports();
  try {
    const errors = check();
    assert.ok(errors.includes('scout.yml: `on:` must be a block of schedule and workflow_dispatch only'), errors.join('\n'));
    assert.ok(errors.includes('sources.json a: needs exactly one of extract or hash'), errors.join('\n'));
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});
