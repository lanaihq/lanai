// check:steps (intent 27, spec step 1): each rule trips its own message on a mutated page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { problems, load } from '../scripts/check-steps.ts';

const step = (id, legend, choices) => `<fieldset class="step" data-step="${id}"><legend>${legend}</legend>${choices.map((c) => `<label><input type="radio" name="${id}" value="${c}"> ${c}</label>`).join('')}</fieldset>`;
const calcSteps = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((id) => step(id, 'Short question?', ['a', 'b']));
const fixture = {
  site: `<main><h1>Five words in the headline</h1><form method="get"><fieldset class="step" data-step="q1"><legend>Price?</legend><button name="price" value="1">$1</button></fieldset></form></main>`,
  calc: `<form id="q">${calcSteps.join('')}</form>`,
  quick: { MAP: Object.fromEntries(['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((id) => [id, { a: {}, b: {} }])) },
  mcp: null,
};
test('the fixture passes check:steps', () => assert.deepEqual(problems(fixture), []));
test('the committed pages pass check:steps', () => assert.deepEqual(problems(load()), []));

const on = (part, f) => (s) => ({ ...s, [part]: f(s[part]) });
const cases: Record<string, [(b: any) => any, RegExp]> = {
  'a 61-word <main>': [on('site', (h) => h.replace('</h1>', `</h1><p>${'word '.repeat(54)}</p>`)), /61 words, over 60/],
  'words hidden in a comment or style do not count': [on('site', (h) => h.replace('</h1>', `</h1><p>${'word '.repeat(54)}</p><!-- x --><style>a b c</style>`)), /61 words/],
  'site without Step 1': [on('site', (h) => h.replace('data-step="q1"', 'data-step="q2"')), /open on Step 1/],
  'a 7th choice': [on('calc', (h) => h.replace('</fieldset>', '<label><input type="radio" name="q1" value="c"> c</label>'.repeat(5) + '</fieldset>')), /q1: more than 6 choices \(7\)/],
  'a 7th button on the site': [on('site', (h) => h.replace('</button>', '</button>' + '<button name="price" value="2">$2</button>'.repeat(6))), /lanai\.homes q1: more than 6 choices/],
  'a long legend': [on('calc', (h) => h.replace('Short question?', 'one two three four five six seven eight nine ten eleven twelve thirteen?')), /q1: legend over 12 words/],
  'two legends': [on('calc', (h) => h.replace('<legend>Short question?</legend>', '<legend>A?</legend><legend>B?</legend>')), /q1: a Step needs exactly one <legend>, found 2/],
  'no legend': [on('site', (h) => h.replace('<legend>Price?</legend>', '')), /lanai\.homes q1: a Step needs exactly one <legend>, found 0/],
  'a long label': [on('calc', (h) => h.replace('value="a"> a</label>', 'value="a"> one two three four five</label>')), /q1: label over 4 words/],
  'Steps out of order': [on('calc', (h) => h.replace('data-step="q1"', 'data-step="x"').replace('data-step="q2"', 'data-step="q1"').replace('data-step="x"', 'data-step="q2"')), /must be q1, q2, q3, q4, q5, q6 in that order, found q2, q1/],
  'a Step missing': [on('calc', (h) => h.replace(calcSteps[5], '')), /found q1, q2, q3, q4, q5$/m],
  'no Steps': [on('calc', () => '<form></form>'), /found none/],
  'a missing mapping': [on('quick', (q) => ({ MAP: { ...q.MAP, q4: { a: {} } } })), /Quick answer q4=b has no mapping/],
  'a missing Step mapping': [on('quick', (q) => ({ MAP: { ...q.MAP, q2: undefined } })), /Quick answer q2=a has no mapping/],
  'no quick.js': [on('quick', () => null), /quick\.js is missing/],
  'a tag inside a comment': [on('site', (h) => h.replace('</h1>', `</h1><p>${'word '.repeat(54)}</p><!-- a b <i>c</i> -->`)), /has 61 words/],
  'two words joined by a comment': [on('site', (h) => h.replace('</h1>', `</h1><p>${'word '.repeat(52)}x<!---->y</p>`)), /has 61 words/],
  'two words joined by a style': [on('site', (h) => h.replace('</h1>', `</h1><p>${'word '.repeat(52)}x<style>a</style>y</p>`)), /has 61 words/],
  'an attribute before class': [on('site', (h) => h.replace('<fieldset class', '<fieldset id="s" class').replace('<legend>Price?</legend>', '')), /lanai\.homes q1: a Step needs exactly one <legend>, found 0/],
  'site without any Step': [on('site', () => '<main><h1>Hi</h1></main>'), /open on Step 1/],
  'a Step without data-step': [on('calc', (h) => h.replace('data-step="q6"', 'data-x="q6"')), /found q1, q2, q3, q4, q5, $/m],
  'a long legend with attributes': [on('calc', (h) => h.replace('<legend>Short question?', '<legend class="l">one two three four five six seven eight nine ten eleven twelve thirteen?')), /^calculator q1: legend over 12 words: one two three four five six seven eight nine ten eleven twelve thirteen\?$/m],
  'a long label with attributes': [on('calc', (h) => h.replace('<label><input type="radio" name="q1" value="a"> a', '<label for="x"><input type="radio" name="q1" value="a"> one two three four five')), /^calculator q1: label over 4 words: one two three four five$/m],
  'a long button with attributes': [on('site', (h) => h.replace('<button name="price" value="1">$1', '<button class="c" name="price" value="1">one two three four five')), /^lanai\.homes q1: label over 4 words: one two three four five$/m],
  'an answer with name before type': [on('calc', (h) => h.replace('<input type="radio" name="q3" value="a">', '<input name="q3" type="radio" value="z">')), /Quick answer q3=z has no mapping/],
  'an answer without a name': [on('calc', (h) => h.replace('<input type="radio" name="q3" value="a">', '<input type="radio" value="a">')), /Quick answer undefined=a has no mapping/],
  'an answer without a value': [on('calc', (h) => h.replace('<input type="radio" name="q3" value="a">', '<input type="radio" name="q3">')), /Quick answer q3=undefined has no mapping/],
  'quick.js without MAP': [on('quick', () => ({})), /Quick answer q1=a has no mapping/],
  'MCP server without quick.js': [on('mcp', () => "import { calculate } from './calc.js';"), /server\.js must import quick\.js/],
};
for (const [name, [mutate, re]] of Object.entries(cases)) {
  test(`check:steps fails when: ${name}`, () => {
    const m = mutate(fixture);
    assert.notDeepEqual(m, fixture, 'mutation applied');
    assert.match(problems(m).join('\n'), re);
  });
}
test('an MCP server that imports quick.js passes', () => assert.deepEqual(problems({ ...fixture, mcp: "const quick = require('../../apps/florida-calculator/quick.js');" }), []));

test('exactly at every limit passes', () => {
  const m = on('site', (h) => h.replace('</h1>', `</h1><p>${'word '.repeat(53)}</p>`))(fixture);
  m.calc = m.calc.replace('Short question?', 'one two three four five six seven eight nine ten eleven twelve?').replace('value="a"> a</label>', 'value="a"> one two three four</label>');
  assert.deepEqual(problems(m), []);
});

const run = (args, opts = {}) => spawnSync(process.execPath, ['--import', 'tsx', ...args], { encoding: 'utf8', ...opts });
test('the CLI passes on the repo and importing it prints nothing', () => {
  // spawnSync waits for the child to exit, so nothing is left running.
  assert.equal(execFileSync(process.execPath, ['--import', 'tsx', 'scripts/check-steps.ts'], { encoding: 'utf8' }), 'check:steps ok\n');
  const r = run(['--input-type=module', '-e', "await import('./scripts/check-steps.ts')"]);
  assert.equal(r.stdout + r.stderr, '');
});
test('the CLI lists every problem: no quick.js, and an MCP server that skips it', () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'check-steps-')));
  try {
    for (const f of ['apps/site/index.html', 'apps/florida-calculator/index.html', 'scripts/check-steps.ts']) {
      fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true });
      fs.copyFileSync(f, path.join(tmp, f));
    }
    fs.mkdirSync(path.join(tmp, 'packages/florida-rules-mcp'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'packages/florida-rules-mcp/server.js'), "import { calculate } from './calc.js';\n");
    assert.deepEqual(problems(load(tmp)), ['apps/florida-calculator/quick.js is missing', 'packages/florida-rules-mcp/server.js must import quick.js']);
    const r = run([path.join(tmp, 'scripts/check-steps.ts')]);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, 'check:steps failed\n- apps/florida-calculator/quick.js is missing\n- packages/florida-rules-mcp/server.js must import quick.js\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
