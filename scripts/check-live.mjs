#!/usr/bin/env node
// check:live (intent 09). Fetches the real domains and asserts 200, the page marker, the security headers.
// Exit non-zero on any problem (including DNS not pointed yet). Pass URL=marker pairs to override: node check-live.mjs https://x=Title
import { fileURLToPath } from 'node:url';
import { MESSAGING } from './check-site.mjs';

export const TARGETS = [
  { url: 'https://lanai.homes', marker: MESSAGING.tagline },
  { url: 'https://calculator.florida.lanai.homes', marker: 'Florida Mortgage Calculator' },
];

// Header name -> test on its value. All must pass on every target.
export const HEADERS = {
  'strict-transport-security': (v) => /max-age=(\d+)/.test(v) && Number(/max-age=(\d+)/.exec(v)[1]) >= 15552000,
  'x-content-type-options': (v) => v.toLowerCase() === 'nosniff',
  'referrer-policy': (v) => v.length > 0 && v.toLowerCase() !== 'unsafe-url',
  'permissions-policy': (v) => v.length > 0,
  'content-security-policy': (v) => /frame-ancestors\s+'none'/.test(v) && /script-src\s/.test(v) && !/script-src[^;]*'unsafe-inline'/.test(v),
};

// res: { status, headers: Headers-like with get(), body }. Returns a list of problems.
export function problems(target, res) {
  const bad = [];
  if (res.status !== 200) bad.push(`${target.url}: status ${res.status}, expected 200`);
  if (!res.body.includes(target.marker)) bad.push(`${target.url}: page marker not found: ${target.marker}`);
  for (const [name, ok] of Object.entries(HEADERS)) {
    const v = res.headers.get(name);
    if (v == null) bad.push(`${target.url}: missing header ${name}`);
    else if (!ok(v)) bad.push(`${target.url}: bad ${name}: ${v}`);
  }
  return bad;
}

export async function check(targets = TARGETS, fetchFn = fetch) {
  const bad = [];
  for (const t of targets) {
    try {
      const r = await fetchFn(t.url, { redirect: 'follow', signal: AbortSignal.timeout(15000) });
      bad.push(...problems(t, { status: r.status, headers: r.headers, body: await r.text() }));
    } catch (e) {
      bad.push(`${t.url}: request failed: ${e.cause?.code || e.message}`);
    }
  }
  return bad;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).map((a) => { const i = a.indexOf('='); if (i < 1) { console.error(`bad argument (want URL=marker): ${a}`); process.exit(2); } return { url: a.slice(0, i), marker: a.slice(i + 1) }; });
  const bad = await check(args.length ? args : TARGETS);
  if (bad.length) { console.error(bad.map((b) => `FAIL ${b}`).join('\n')); process.exit(1); }
  console.log('check:live ok');
}
