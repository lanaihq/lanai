// The rules MCP server (intent 17, R3–R4): a number without its Citation fails check:mcp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problems, packProblems, differences, NOTE, PACKED, RULES } from '../scripts/check-mcp.ts';

const line = { key: 'deedDocStamps', amount: 3900, citation: 's.201.02(1)(a), F.S.', verifiedOn: '2026-11-29' };

test('a cited result passes', () => assert.deepEqual(problems('t', { note: NOTE, lines: [line] }), []));
test('a stub tool result missing its Citation fails', () => {
  const { citation: _c, ...stub } = line;
  assert.deepEqual(problems('t', { note: NOTE, lines: [stub] }), ['t: $.lines.0 has a number without citation and verifiedOn']);
});
test('a number without verifiedOn fails', () => {
  const { verifiedOn: _v, ...stub } = line;
  assert.match(problems('t', { note: NOTE, lines: [stub] }).join(), /\$\.lines\.0 has a number/);
});
test('a result without the closing-agent note fails', () => assert.deepEqual(problems('t', { lines: [line] }), [`t: no "${NOTE}" note`]));
test('an object without numbers needs no citation', () => assert.deepEqual(problems('t', { note: NOTE, meta: { a: 'x', b: null } }), []));

test('the package must pack every rule file', () => {
  assert.deepEqual(packProblems(RULES, PACKED[RULES]), []);
  assert.deepEqual(packProblems(RULES, PACKED[RULES].filter((f) => f !== 'rules/schema.json')), [`${RULES} does not pack rules/schema.json`]);
});

test('a line that differs from calculate() fails', () => {
  const expected = { monthly: { total: 1 }, cashToClose: 2, propertyTax: { annual: 3 }, sellerCustomary: { deedDocStamps: 4 } };
  const lines = [{ key: 'monthlyTotal', amount: 1 }, { key: 'cashToClose', amount: 2 }, { key: 'annualTax', amount: 3 }, { key: 'deedDocStamps', amount: 4 }];
  assert.deepEqual(differences('s', lines, expected), []);
  assert.deepEqual(differences('s', lines.slice(1), expected), ['s: monthlyTotal is undefined but calculate() says 1']);
  assert.deepEqual(differences('s', [{ key: 'monthlyTotal', amount: 9 }, ...lines.slice(1)], expected), ['s: monthlyTotal is 9 but calculate() says 1']);
});
