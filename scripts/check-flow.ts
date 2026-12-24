#!/usr/bin/env node
// check:flow (intent 10, spec R1–R2, R4 order). The calculator's steps keep their order, and count.js sends only the
// four named events with exactly the named properties, to the first-party /ingest path, with no cookie, storage,
// URL or answer. The send calls are pinned as written: changing what is sent means changing this file and the spec.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'apps/florida-calculator');
export const STEPS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];
// R2: each send call exactly as allowed.
export const SENDS = [
  "send('step_open', { step })",
  "send('step_answered', { step })",
  "send('first_total', { ms: Math.round(performance.now()) })",
  "send('estimate_done', { own_share: Math.round((touched.size / fields.length) * 100) / 100 })",
  // Intent 15 R5: the sign-in funnel, with no email and no user id.
  "send('signin_prompt', {})",
  "send('signin_done', {})",
];
export const HELPER = "const send = (event, properties) => navigator.sendBeacon('/ingest/i/v0/e/', JSON.stringify({ api_key: TOKEN, event, distinct_id: id, properties: { ...properties, $process_person_profile: false } }));";

export function problems({ html, count, vercel, app }) {
  const bad = [];
  const steps = [...html.matchAll(/\bdata-step="([^"]*)"/g)].map((m) => m[1]);
  if (steps.join() !== STEPS.join()) bad.push(`steps must be ${STEPS.join(', ')} in that order, found ${steps.join(', ') || 'none'}`);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const at = (s) => scripts.indexOf(s);
  if (at('count.js') < 0 || at('count.js') < at('config.js') || at('count.js') > at('app.js')) bad.push('index.html must load count.js after config.js and before app.js');

  // Only whole-line comments are dropped, so a "//" inside a string cannot hide code.
  const code = count.replace(/^\s*\/\/.*$/gm, '');
  if (/document\.cookie|localStorage|sessionStorage|indexedDB/.test(code)) bad.push('count.js must not use cookies or browser storage');
  if (/\blocation\b|referrer|\.value\b|\.href\b|\bURL\b/.test(code)) bad.push('count.js must not read the URL or a field value');
  if (/\bfetch\(|XMLHttpRequest|new Image|WebSocket|EventSource/.test(code)) bad.push('count.js must send only through sendBeacon');
  if ((code.match(/sendBeacon\(/g) || []).length !== 1 || !code.includes(HELPER)) bad.push('count.js must keep the one send helper as pinned in check-flow.ts');
  if (!code.includes('const id = crypto.randomUUID();')) bad.push('the id must be random per page load');
  if (!/LANAI_COUNT\s*!==\s*'1'/.test(code)) bad.push('count.js must stay off unless LANAI_COUNT is "1"');
  if (!code.includes('!e.isTrusted')) bad.push('count.js must ignore programmatic changes (isTrusted)');
  const calls = [...code.matchAll(/\bsend\('[^]*?\}\)/g)].map((m) => m[0]);
  for (const c of calls) if (!SENDS.includes(c)) bad.push(`count.js sends something outside R2: ${c}`);
  for (const s of SENDS) if (!calls.includes(s)) bad.push(`count.js never sends: ${s}`);
  if ((code.match(/\bsend\(/g) || []).length !== calls.length) bad.push('every send() must be one of the pinned calls');

  const rw = (vercel.rewrites || []).find((r) => r.source === '/ingest/:path*');
  if (rw?.destination !== 'https://us.i.posthog.com/:path*') bad.push('vercel.json needs the /ingest rewrite to https://us.i.posthog.com');
  const headers = Object.fromEntries((vercel.headers || []).flatMap((h) => h.headers).map((h) => [h.key.toLowerCase(), h.value]));
  if (/posthog/i.test(headers['content-security-policy'] || '')) bad.push('the CSP must not name posthog: events go through /ingest on our own host');
  if (headers['referrer-policy'] !== 'no-referrer') bad.push('Referrer-Policy must be no-referrer, so /ingest never receives the page URL');
  // R8: a price from the landing page (?price=) fills the first question after DEFAULTS and saved inputs, so it counts as an answer.
  if (!String(app.split('restore(JSON.parse')[1]).includes("new URLSearchParams(location.search).get('price')")) bad.push('?price= must be read after DEFAULTS and the saved inputs (R8)');
  if (!/askedPrice > 0 && askedPrice < 1e9\) \$\('price'\)\.value = askedPrice;/.test(app)) bad.push('app.js must fill the price from ?price=, only when 0 < price < 1e9 (R8)');
  if (!/history\.replaceState\(/.test(app)) bad.push('app.js must drop ?price= after reading it, so a reload keeps later edits');
  return bad;
}

export const load = () => ({
  html: fs.readFileSync(path.join(APP, 'index.html'), 'utf8'),
  count: fs.readFileSync(path.join(APP, 'count.js'), 'utf8'),
  vercel: JSON.parse(fs.readFileSync(path.join(APP, 'vercel.json'), 'utf8')),
  app: fs.readFileSync(path.join(APP, 'app.js'), 'utf8'),
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = problems(load());
  if (bad.length) { console.error('check:flow failed\n- ' + bad.join('\n- ')); process.exit(1); }
  console.log('check:flow ok');
}
