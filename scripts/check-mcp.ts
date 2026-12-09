#!/usr/bin/env node
// check:mcp (intent 17, spec R1, R3, R4). Packs both packages, starts the MCP server over stdio, calls each tool with
// the golden inputs, and fails when a result differs from calculate() on the same inputs or a number lacks its Citation.
// The client is a few lines of newline-delimited JSON-RPC, so the check does not trust the SDK it is checking.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { toInput } = require(path.join(ROOT, 'apps/florida-calculator/quick.js'));
export const RULES = 'packages/florida-rules';
export const MCP = 'packages/florida-rules-mcp';
export const TOOLS = ['florida_home_cost_estimate', 'florida_law_changes_since', 'florida_law_for_cost_line'];
export const NOTE = 'verify with your closing agent';
// Intent 27 step 6: a golden case told as Quick answers (test/quick.test.ts) gives the estimate its inputs give.
// Stryker disable next-line StringLiteral: fixture; the server and toInput() both read QUICK, so a changed answer changes both sides
export const QUICK = { q1: 'typed', q1price: '720000', q2: 'yes', q3: 'broward', q4: '10', q5: 'house', q6: ['widow'] };
// R1: the package carries the engine and every rule file, by path reference to the calculator.
export const PACKED = {
  [RULES]: ['calc.js', 'explain.js', 'quick.js', 'index.js', 'input-schema.json', 'rules/agencies.json', 'rules/florida-counties.json', 'rules/florida-statutes.json', 'rules/schema.json', 'LICENSE'],
  [MCP]: ['server.js', 'LICENSE'],
};

// R4: every object that holds a number also holds its citation and verifiedOn, and the result carries the note.
export function problems(name: string, result: unknown) {
  const bad = [];
  if (!JSON.stringify(result).includes(NOTE)) bad.push(`${name}: no "${NOTE}" note`);
  const walk = (v, at) => {
    if (!v || typeof v !== 'object') return;
    if (Object.values(v).some((x) => typeof x === 'number') && !(v.citation && v.verifiedOn)) bad.push(`${name}: ${at} has a number without citation and verifiedOn`);
    for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
  };
  walk(result, '$');
  return bad;
}

export function packProblems(pkg: string, files: string[]) {
  return PACKED[pkg].filter((f) => !files.includes(f)).map((f) => `${pkg} does not pack ${f}`);
}

// The estimate tool's lines must equal calculate() to the cent on the same inputs.
export function differences(name: string, lines: { key: string; amount: number }[], expected) {
  const want = { monthlyTotal: expected.monthly.total, cashToClose: expected.cashToClose, annualTax: expected.propertyTax.annual, deedDocStamps: expected.sellerCustomary.deedDocStamps };
  return Object.entries(want)
    .filter(([key, amount]) => lines.find((l) => l.key === key)?.amount !== amount)
    .map(([key, amount]) => `${name}: ${key} is ${lines.find((l) => l.key === key)?.amount} but calculate() says ${amount}`);
}

// A minimal stdio MCP client: one JSON-RPC message per line.
export function connect(file: string) {
  // Stryker disable next-line all: inherited stderr only shows server errors; pipes are the default
  const child = spawn(process.execPath, [file], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = new Map();
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    const msg = JSON.parse(line);
    // Stryker disable next-line OptionalChaining: guards a server notification (no id); this server sends none
    waiting.get(msg.id)?.(msg);
  });
  const send = (msg) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  const rpc = (method, params): Promise<any> => new Promise((resolve) => { const id = waiting.size; waiting.set(id, resolve); send({ id, method, params }); });
  const call = async (name, args) => JSON.parse((await rpc('tools/call', { name, arguments: args })).result.content[0].text);
  return { rpc, send, call, close: () => child.kill() };
}

// The tools against the golden scenarios: names, Citations on every number, and the estimate equal to calculate().
export async function toolProblems(mcp, scenarios, expected) {
  const bad = [];
  const names = (await mcp.rpc('tools/list', {})).result.tools.map((t) => t.name).sort();
  if (names.join() !== TOOLS.join()) bad.push(`tools must be ${TOOLS.join(', ')}, found ${names.join(', ')}`);
  for (const s of scenarios) {
    const estimate = await mcp.call(TOOLS[0], { inputs: s.input });
    bad.push(...problems(`${TOOLS[0]} ${s.name}`, estimate));
    bad.push(...differences(s.name, estimate.lines, await expected(s.input)));
    bad.push(...problems(`${TOOLS[2]} ${s.name}`, await mcp.call(TOOLS[2], { costLine: 'deedDocStamps', inputs: s.input })));
  }
  bad.push(...differences('Quick answers', (await mcp.call(TOOLS[0], { answers: QUICK })).lines, await expected(toInput(QUICK))));
  const changes = await mcp.call(TOOLS[1], { since: '2026-01-01' });
  if (!changes.changes?.length) bad.push(`${TOOLS[1]} found no change since 2026-01-01`);
  bad.push(...problems(TOOLS[1], changes));
  return bad;
}

export async function run(root = ROOT) {
  const missing = [RULES, MCP].filter((p) => !fs.existsSync(path.join(root, p, 'package.json'))).map((p) => `${p} is missing`);
  if (missing.length) return missing;
  const bad = [];
  for (const pkg of [RULES, MCP]) {
    // Stryker disable next-line StringLiteral: JSON.parse reads a Buffer as well as the utf8 string
    const [packed] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '-w', pkg], { cwd: root, encoding: 'utf8' }));
    bad.push(...packProblems(pkg, packed.files.map((f) => f.path)));
  }
  const calc = require(path.join(root, 'apps/florida-calculator/calc.js'));
  const golden = require(path.join(root, 'apps/florida-calculator/test/golden.json'));
  // Stryker disable next-line StringLiteral: the package directory resolves through its main to the same server.js
  const mcp = connect(path.join(root, MCP, 'server.js'));
  try {
    // Stryker disable next-line all: this server answers without the handshake; the spec's client sends it
    await mcp.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check-mcp', version: '0' } });
    // Stryker disable next-line all: this server ignores notifications; the spec's handshake sends it
    mcp.send({ method: 'notifications/initialized' });
    bad.push(...(await toolProblems(mcp, golden.scenarios, async (input) => calc.calculate(input, await calc.loadRules(input.closingDate)))));
  } finally {
    mcp.close();
  }
  return bad;
}

// The CLI entry is not mutated: npm run check:mcp (in ci:local) runs it; the tests call run() in-process.
// Stryker disable next-line all: CLI entry
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = await run();
  // Stryker disable next-line all: CLI entry
  if (bad.length) { console.error('check:mcp failed\n- ' + bad.join('\n- ')); process.exit(1); }
  // Stryker disable next-line all: CLI entry
  console.log('check:mcp ok');
}
