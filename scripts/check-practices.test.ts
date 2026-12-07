import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, loadedLines, CONTEXT_BUDGET_LINES, unregisteredSignOffs, sourceErrors, scoutErrors } from './check-practices.ts';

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
