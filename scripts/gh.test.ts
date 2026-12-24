import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertPublic } from './gh.ts';

test('assertPublic stops a connection string', () => {
  assert.throws(() => assertPublic('row from postgres://u:p@h/db', {}), /not public/);
  assert.throws(() => assertPublic('postgresql://u:p@h/db', {}), /not public/);
});

test('assertPublic stops the value of a secret-shaped env var', () => {
  const env = { LANAI_REFRESH_DB_URL: 'host-7f3a-seeded', SOME_KEY: 'k-seeded-123', GITHUB_SERVER_URL: 'https://github.com' };
  assert.throws(() => assertPublic('connected to host-7f3a-seeded', env), /LANAI_REFRESH_DB_URL/);
  assert.throws(() => assertPublic('k-seeded-123', env), /SOME_KEY/);
  assert.doesNotThrow(() => assertPublic('run https://github.com/lanaihq/lanai/actions/runs/1', env));
  // Only a name that ends in _URL is a public run link; a token whose name merely contains _URL is not.
  assert.throws(() => assertPublic('t-seeded-456', { GITHUB_API_URL_TOKEN: 't-seeded-456' }), /GITHUB_API_URL_TOKEN/);
});

test('assertPublic stops JWTs, emails and Supabase keys, and lets an issue body through', () => {
  for (const bad of ['eyJhbGciOiJIUzI1NiJ9.eyJ4Ijox', 'mail me at a.b@example.com', 'sb_secret_abc', 'service_role']) {
    assert.throws(() => assertPublic(bad, {}), /not public/, bad);
  }
  assert.doesNotThrow(() => assertPublic('- **Old → new:** $250 → $300\n- **Checked on:** 2026-12-07', {}));
});

test('assertPublic boundaries: returns the text, reads only long _URL/_KEY/_TOKEN values, exempts run links', () => {
  assert.equal(assertPublic('ok', {}), 'ok');
  assert.throws(() => assertPublic('POSTGRES://h', {}), /secret-shaped/);
  assert.doesNotThrow(() => assertPublic('eyJabcdefghi.x', {})); // 9 chars: not a JWT
  assert.throws(() => assertPublic('eyJabcdefghij.x', {}), /secret-shaped/);
  assert.doesNotThrow(() => assertPublic('eyJabcdefghijklm', {}));
  const v = 'seeded-value-1';
  assert.throws(() => assertPublic(v, { A_TOKEN: v }), /A_TOKEN/);
  assert.throws(() => assertPublic(v, { MY_URL: v }), /MY_URL/);
  assert.throws(() => assertPublic(v, { GITHUB_TOKEN: v }), /GITHUB_TOKEN/);
  assert.throws(() => assertPublic('12345678', { A_KEY: '12345678' }), /A_KEY/);
  for (const env of [{ A_KEYS: v }, { A_KEY_X: v }, { URL: v }, { RUNNER_X_URL: v }, { ACTIONS_X_URL: v }, { GITHUB_X_URL: v }, { A_KEY: '' }, { A_KEY: '1234567' }])
    assert.doesNotThrow(() => assertPublic(`${v} 1234567`, env), JSON.stringify(env));
  assert.throws(() => assertPublic(v, { XGITHUB_X_URL: v }), /XGITHUB_X_URL/);
  assert.throws(() => assertPublic(v, { GITHUB_URL: v }), /GITHUB_URL/);
});
