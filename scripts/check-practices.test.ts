import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, loadedLines, CONTEXT_BUDGET_LINES, unregisteredSignOffs, publishProblems, checkWorkflows } from './check-practices.ts';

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
