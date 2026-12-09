// The rules MCP server (intent 17, R3–R4): a number without its Citation fails check:mcp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { problems, packProblems, differences, toolProblems, run, NOTE, PACKED, QUICK, RULES, MCP, TOOLS } from '../scripts/check-mcp.ts';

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
  assert.deepEqual(packProblems(MCP, ['server.js']), [`${MCP} does not pack LICENSE`]);
});

test('a line that differs from calculate() fails', () => {
  const expected = { monthly: { total: 1 }, cashToClose: 2, propertyTax: { annual: 3 }, sellerCustomary: { deedDocStamps: 4 } };
  const lines = [{ key: 'monthlyTotal', amount: 1 }, { key: 'cashToClose', amount: 2 }, { key: 'annualTax', amount: 3 }, { key: 'deedDocStamps', amount: 4 }];
  assert.deepEqual(differences('s', lines, expected), []);
  assert.deepEqual(differences('s', lines.slice(1), expected), ['s: monthlyTotal is undefined but calculate() says 1']);
  assert.deepEqual(differences('s', [{ key: 'monthlyTotal', amount: 9 }, ...lines.slice(1)], expected), ['s: monthlyTotal is 9 but calculate() says 1']);
});

// A fake client answering each tool from a table, so every failure branch runs without a process.
const cited = { citation: 'c', verifiedOn: '2026-11-29', note: NOTE };
const amounts = { monthlyTotal: 1, cashToClose: 2, annualTax: 3, deedDocStamps: 4 };
const want = { monthly: { total: 1 }, cashToClose: 2, propertyTax: { annual: 3 }, sellerCustomary: { deedDocStamps: 4 } };
const fake = (over: Record<string, unknown> & { tools?: string[] } = {}) => {
  const seen = [];
  const answers = {
    [TOOLS[0]]: { note: NOTE, lines: Object.entries(amounts).map(([key, amount]) => ({ key, amount, ...cited })) },
    [TOOLS[1]]: { note: NOTE, changes: [{ id: 'x', effective: '2027-01-01', ...cited }] },
    [TOOLS[2]]: { amount: 4, ...cited },
    ...over,
  };
  return {
    seen,
    rpc: async () => ({ result: { tools: (over.tools ?? [TOOLS[2], TOOLS[0], TOOLS[1]]).map((name) => ({ name })) } }),
    call: async (name, args) => (seen.push([name, args]), answers[name]),
  };
};
const scenarios = [{ name: 's', input: { price: 1 } }];

test('tools that answer with cited numbers equal to calculate() pass, in any listed order', async () => {
  const mcp = fake();
  assert.deepEqual(await toolProblems(mcp, scenarios, async () => want), []);
  assert.deepEqual(mcp.seen, [
    [TOOLS[0], { inputs: { price: 1 } }],
    [TOOLS[2], { costLine: 'deedDocStamps', inputs: { price: 1 } }],
    [TOOLS[0], { answers: QUICK }],
    [TOOLS[1], { since: '2026-01-01' }],
  ]);
});
test('an estimate from Quick answers that differs from calculate() on their inputs fails', async () => {
  const expected = async (input) => (input.price === 720000 && input.exemptions?.widow ? { ...want, cashToClose: 9 } : want);
  assert.deepEqual(await toolProblems(fake(), scenarios, expected), ['Quick answers: cashToClose is 2 but calculate() says 9']);
});
test('a missing tool fails', async () => {
  assert.deepEqual(await toolProblems(fake({ tools: [TOOLS[1], TOOLS[0]] }), scenarios, async () => want), [`tools must be ${TOOLS.join(', ')}, found ${TOOLS[0]}, ${TOOLS[1]}`]);
});
test('an estimate that differs from calculate() fails', async () => {
  assert.deepEqual(await toolProblems(fake(), scenarios, async () => ({ ...want, cashToClose: 9 })), [
    's: cashToClose is 2 but calculate() says 9',
    'Quick answers: cashToClose is 2 but calculate() says 9',
  ]);
});
test('an uncited estimate, explanation or change fails', async () => {
  const bare = { note: NOTE, n: 1 };
  assert.deepEqual(await toolProblems(fake({ [TOOLS[0]]: { ...bare, lines: [] } }), scenarios, async () => want), [
    `${TOOLS[0]} s: $ has a number without citation and verifiedOn`,
    ...Object.entries(amounts).map(([k, a]) => `s: ${k} is undefined but calculate() says ${a}`),
    ...Object.entries(amounts).map(([k, a]) => `Quick answers: ${k} is undefined but calculate() says ${a}`),
  ]);
  assert.deepEqual(await toolProblems(fake({ [TOOLS[2]]: bare }), scenarios, async () => want), [`${TOOLS[2]} s: $ has a number without citation and verifiedOn`]);
  assert.deepEqual(await toolProblems(fake({ [TOOLS[1]]: { ...bare, changes: [{}] } }), scenarios, async () => want), [`${TOOLS[1]}: $ has a number without citation and verifiedOn`]);
});
test('no change since the date fails', async () => {
  for (const changes of [{ note: NOTE, changes: [] }, { note: NOTE }]) {
    assert.deepEqual(await toolProblems(fake({ [TOOLS[1]]: changes }), scenarios, async () => want), [`${TOOLS[1]} found no change since 2026-01-01`]);
  }
});
test('a checkout without the packages fails before anything starts', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-'));
  assert.deepEqual(await run(root), [`${RULES} is missing`, `${MCP} is missing`]);
  // A package folder without its package.json is still missing.
  fs.mkdirSync(path.join(root, RULES), { recursive: true });
  assert.deepEqual(await run(root), [`${RULES} is missing`, `${MCP} is missing`]);
});
// One real run, from another directory, with one extra required file and one extra tool, so the pack loop, its cwd
// and the server session are all proven to run.
test('the real packages and server pass check:mcp, and a file or tool they lack fails it', async () => {
  const cwd = process.cwd();
  const found = TOOLS.join(', ');
  PACKED[MCP].push('nope.js');
  TOOLS.push('zz_nope');
  process.chdir(os.tmpdir());
  try {
    assert.deepEqual(await run(), [`${MCP} does not pack nope.js`, `tools must be ${TOOLS.join(', ')}, found ${found}`]);
  } finally {
    process.chdir(cwd);
    PACKED[MCP].pop();
    TOOLS.pop();
  }
});
