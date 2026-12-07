import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, loadedLines, CONTEXT_BUDGET_LINES, unregisteredSignOffs } from './check-practices.ts';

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
