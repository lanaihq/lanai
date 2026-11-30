import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, loadedLines, CONTEXT_BUDGET_LINES } from './check-practices.mjs';

test('the repo satisfies its own practices', () => {
  assert.deepEqual(check(), []);
});

test('context stays inside the budget', () => {
  assert.ok(loadedLines('CLAUDE.md') <= CONTEXT_BUDGET_LINES);
});
