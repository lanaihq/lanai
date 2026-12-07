// The calculator's anonymous step counter (intent 10, spec R1–R2): each drift trips its own check:flow message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problems, load } from '../scripts/check-flow.ts';

const base = load();
test('the committed calculator passes check:flow', () => assert.deepEqual(problems(base), []));

const on = (part, f) => (s) => ({ ...s, [part]: f(s[part]) });
const hdr = (key, value) => on('vercel', (v) => ({ ...v, headers: v.headers.map((h) => ({ ...h, headers: h.headers.map((x) => (x.key === key ? { ...x, value } : x)) })) }));
const csp = (f) => (s) => hdr('Content-Security-Policy', f(s.vercel.headers[0].headers.find((x) => x.key === 'Content-Security-Policy').value))(s);
const cases: Record<string, [(b: any) => any, RegExp]> = {
  'steps reordered': [on('html', (h) => h.replace('data-step="loan"', 'data-step="x"').replace('data-step="property"', 'data-step="loan"').replace('data-step="x"', 'data-step="property"')), /in that order/],
  'a step dropped': [on('html', (h) => h.replace(' data-step="closing"', '')), /in that order/],
  'count.js not loaded': [on('html', (h) => h.replace('<script src="count.js"></script>', '')), /load count\.js/],
  'count.js after app.js': [on('html', (h) => h.replace('<script src="count.js"></script>\n<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="count.js"></script>')), /before app\.js/],
  'extra property': [on('count', (c) => c.replace("send('step_open', { step })", "send('step_open', { step, n: 1 })")), /outside R2/],
  'field value as a property value': [on('count', (c) => c.replace("send('step_open', { step })", "send('step_open', { step: String(form.price.value) })")), /field value/],
  'answer smuggled without .value': [on('count', (c) => c.replace("send('first_total', { ms: Math.round(performance.now()) })", "send('first_total', { ms: Math.round(+form.elements[0].valueAsNumber) })")), /outside R2/],
  'unknown event': [on('count', (c) => c.replace("send('first_total'", "send('page_view'")), /outside R2/],
  'url added in the helper': [on('count', (c) => c.replace('$process_person_profile: false', '$process_person_profile: false, u: location.href')), /URL/],
  'string with // hides code': [on('count', (c) => c.replace('const id = ', "const u = 'a//'; document.cookie = 'a=1'; const id = ")), /cookies/],
  'cookie': [on('count', (c) => c.replace('const id = ', 'document.cookie = "a=1"; const id = ')), /cookies/],
  'localStorage': [on('count', (c) => c.replace('const id = ', 'localStorage.x = 1; const id = ')), /storage/],
  'direct to posthog': [on('count', (c) => c.replace("sendBeacon('/ingest/i/v0/e/'", "sendBeacon('https://us.i.posthog.com/i/v0/e/'")), /pinned/],
  'second beacon': [on('count', (c) => c.replace('const id = ', "navigator.sendBeacon(t, d); const id = ")), /pinned/],
  'fetch side channel': [on('count', (c) => c.replace('const id = ', 'fetch("/x"); const id = ')), /only through sendBeacon/],
  'non-literal send': [on('count', (c) => c.replace("send('step_open', { step });", "send('step_open', { step }); send(name, props);")), /pinned calls/],
  'stored id': [on('count', (c) => c.replace('const id = crypto.randomUUID();', "const id = 'fixed';")), /random per page load/],
  'always on': [on('count', (c) => c.replace("(window.LANAI_ENV || {}).LANAI_COUNT !== '1' || ", '')), /LANAI_COUNT/],
  'programmatic changes counted': [on('count', (c) => c.replace(' || !e.isTrusted', '')), /isTrusted/],
  'rewrite missing': [on('vercel', (v) => ({ ...v, rewrites: [] })), /\/ingest rewrite/],
  'posthog in CSP': [csp((v) => v.replace("connect-src 'self'", "connect-src 'self' https://us.i.posthog.com")), /CSP must not name posthog/],
  'price param ignored': [on('app', (a) => a.replace("new URLSearchParams(location.search).get('price')", "null")), /read after DEFAULTS/],
  'price read but not used': [on('app', (a) => a.replace("$('price').value = askedPrice;", 'void 0;')), /must fill the price/],
  'price not bounded': [on('app', (a) => a.replace('askedPrice > 0 && askedPrice < 1e9', 'askedPrice')), /0 < price < 1e9/],
  'price kept in the URL': [on('app', (a) => a.replace(/history\.replaceState\(/, 'void (')), /drop \?price=/],
  'price read before the saved inputs': [on('app', (a) => { const line = a.split('\n').find((l) => l.includes(".get('price')")); return a.replace(line + '\n', '').replace('try { restore(', line + '\ntry { restore('); }), /after DEFAULTS and the saved inputs/],
  'price read before DEFAULTS': [on('app', (a) => { const line = a.split('\n').find((l) => l.includes(".get('price')")); return a.replace(line + '\n', '').replace('const DEFAULTS', line + '\nconst DEFAULTS'); }), /after DEFAULTS/],
  'referrer sent': [hdr('Referrer-Policy', 'strict-origin-when-cross-origin'), /no-referrer/],
};
for (const [name, [mutate, re]] of Object.entries(cases)) {
  test(`check:flow fails when: ${name}`, () => {
    const m = mutate(base);
    assert.notDeepEqual(m, base, 'mutation applied');
    assert.match(problems(m).join('\n'), re);
  });
}
