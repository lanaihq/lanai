import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, loadedLines, CONTEXT_BUDGET_LINES, unregisteredSignOffs, publishProblems } from './check-practices.ts';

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
  lines.forEach((_, i) => assert.deepEqual(publishProblems(lines.filter((_, j) => j !== i).join('\n')), [all[i]]));
});
