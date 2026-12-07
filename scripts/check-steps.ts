#!/usr/bin/env node
// check:steps (intent 27, spec step 1). One tap at a time: lanai.homes' <main> stays at 60 words or fewer and opens on
// Step 1; the calculator asks Steps q1–q6 in order, each one short question with few short choices; every Quick answer
// maps to engine inputs in quick.js, and the MCP server (when present) uses the same mapping.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ORDER = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];
export const LIMITS = { mainWords: 60, legendWords: 12, choices: 6, labelWords: 4 };

const untag = (s) => s.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
export const words = (s) => untag(s).split(/\s+/).filter((w) => /\w/.test(w)).length;

export function steps(html) {
  return [...html.matchAll(/<fieldset\b([^>]*\bclass="step"[^>]*)>([\s\S]*?)<\/fieldset>/g)].map(([, attrs, body]) => ({
    id: /\bdata-step="([^"]*)"/.exec(attrs)?.[1] ?? '',
    legends: [...body.matchAll(/<legend\b[^>]*>([\s\S]*?)<\/legend>/g)].map((m) => m[1]),
    labels: [...body.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g), ...body.matchAll(/<button\b[^>]*\bname="[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1]),
    answers: [...body.matchAll(/<input\b[^>]*\btype="(?:radio|checkbox)"[^>]*>/g)].map((m) => [/\bname="([^"]*)"/.exec(m[0])?.[1], /\bvalue="([^"]*)"/.exec(m[0])?.[1]]),
  }));
}

function shape(where, list) {
  const bad = [];
  for (const s of list) {
    if (s.legends.length !== 1) bad.push(`${where} ${s.id}: a Step needs exactly one <legend>, found ${s.legends.length}`);
    for (const l of s.legends) if (words(l) > LIMITS.legendWords) bad.push(`${where} ${s.id}: legend over ${LIMITS.legendWords} words: ${untag(l).trim()}`);
    if (s.labels.length > LIMITS.choices) bad.push(`${where} ${s.id}: more than ${LIMITS.choices} choices (${s.labels.length})`);
    for (const l of s.labels) if (words(l) > LIMITS.labelWords) bad.push(`${where} ${s.id}: label over ${LIMITS.labelWords} words: ${untag(l).trim()}`);
  }
  return bad;
}

export function problems({ site, calc, quick, mcp }) {
  const bad = [];
  const main = site.slice(site.indexOf('<main'), site.indexOf('</main>'));
  if (words(main) > LIMITS.mainWords) bad.push(`lanai.homes <main> has ${words(main)} words, over ${LIMITS.mainWords}`);
  const first = steps(main);
  if (first[0]?.id !== 'q1') bad.push('lanai.homes <main> must open on Step 1 (<fieldset class="step" data-step="q1">)');
  bad.push(...shape('lanai.homes', first));

  const list = steps(calc);
  if (list.map((s) => s.id).join() !== ORDER.join()) bad.push(`calculator Steps must be ${ORDER.join(', ')} in that order, found ${list.map((s) => s.id).join(', ') || 'none'}`);
  bad.push(...shape('calculator', list));

  if (!quick) bad.push('apps/florida-calculator/quick.js is missing');
  else for (const s of list) for (const [name, value] of s.answers) if (!quick.MAP?.[name] || !(value in quick.MAP[name])) bad.push(`Quick answer ${name}=${value} has no mapping in quick.js`);

  if (mcp != null && !/(?:import|require)\b[^;\n]*quick\.js/.test(mcp)) bad.push('packages/florida-rules-mcp/server.js must import quick.js');
  return bad;
}

export function load(root = ROOT) {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const opt = (f) => (fs.existsSync(path.join(root, f)) ? read(f) : null);
  const q = path.join(root, 'apps/florida-calculator/quick.js');
  return {
    site: read('apps/site/index.html'),
    calc: read('apps/florida-calculator/index.html'),
    quick: fs.existsSync(q) ? createRequire(import.meta.url)(q) : null,
    mcp: opt('packages/florida-rules-mcp/server.js'),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = problems(load());
  if (bad.length) { console.error('check:steps failed\n- ' + bad.join('\n- ')); process.exit(1); }
  console.log('check:steps ok');
}
