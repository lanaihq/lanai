// check:steps (intent 27, spec step 1): each rule trips its own message on a mutated page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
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
