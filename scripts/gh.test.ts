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
});

test('assertPublic stops JWTs, emails and Supabase keys, and lets an issue body through', () => {
  for (const bad of ['eyJhbGciOiJIUzI1NiJ9.eyJ4Ijox', 'mail me at a.b@example.com', 'sb_secret_abc', 'service_role']) {
    assert.throws(() => assertPublic(bad, {}), /not public/, bad);
  }
  assert.doesNotThrow(() => assertPublic('- **Old → new:** $250 → $300\n- **Checked on:** 2026-12-07', {}));
});
