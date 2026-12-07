import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, check, TARGETS, HEADERS } from '../scripts/check-live.ts';

const good = { 'strict-transport-security': 'max-age=63072000; includeSubDomains', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=()', 'content-security-policy': "default-src 'self'; script-src 'self'; frame-ancestors 'none'" };
const res = (o: { headers?: Record<string, string>; [k: string]: unknown } = {}) => ({ status: 200, body: `<title>${TARGETS[0].marker}</title>`, headers: new Headers({ ...good, ...o.headers }), ...o, ...(o.headers ? { headers: new Headers({ ...good, ...o.headers }) } : {}) });

test('a good response passes', () => assert.deepEqual(problems(TARGETS[0], res()), []));
test('wrong marker fails', () => assert.match(problems(TARGETS[1], res()).join(), /marker not found/));
test('non-200 fails', () => assert.match(problems(TARGETS[0], res({ status: 404 })).join(), /status 404/));
test('each security header is required', () => {
  for (const name of Object.keys(HEADERS)) {
    const h = new Headers(good); h.delete(name);
    assert.match(problems(TARGETS[0], { ...res(), headers: h }).join(), new RegExp(`missing header ${name}`));
  }
});
test('unsafe-inline script and missing frame-ancestors fail', () => {
  assert.match(problems(TARGETS[0], res({ headers: { 'content-security-policy': "script-src 'unsafe-inline'; frame-ancestors 'none'" } })).join(), /bad content-security-policy/);
  assert.match(problems(TARGETS[0], res({ headers: { 'content-security-policy': "default-src 'self'" } })).join(), /bad content-security-policy/);
});
test('check fails against a wrong host', async () => {
  const bad = await check([{ url: 'https://nonexistent.invalid', marker: 'x' }]);
  assert.equal(bad.length, 1); assert.match(bad[0], /request failed/);
});
test('CSP without script-src fails', () => assert.match(problems(TARGETS[0], res({ headers: { 'content-security-policy': "default-src 'unsafe-inline'; frame-ancestors 'none'" } })).join(), /bad content-security-policy/));
