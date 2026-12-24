// Accounts and saved Homes (intent 15, R1-R4): the pure helpers in account.js, against a fake supabase-js client.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const a = require('../account.js');
const c = require('../calc.js');

// Records every call; `results` maps 'table.op' to what the next await returns.
function fakeSb(results = {}) {
  const calls = [];
  const chain = (table) => {
    const q = { table, ops: [] };
    calls.push(q);
    const self = new Proxy({}, {
      get: (_, op) => op === 'then'
        ? (ok, fail) => Promise.resolve(results[`${table}.${q.ops[0][0]}`] || { data: null, error: null }).then(ok, fail)
        : (...args) => { q.ops.push([op, ...args]); return self; },
    });
    return self;
  };
  return {
    calls,
    from: chain,
    rpc: (fn, args) => { calls.push({ rpc: fn, args }); return Promise.resolve(results[`rpc.${fn}`] || { data: null, error: null }); },
    auth: { signInWithOtp: (args) => { calls.push({ otp: args }); return Promise.resolve({ error: null }); } },
  };
}

test('consents ship unticked, versioned, with their wording', () => {
  assert.equal(a.CONSENT_DEFAULT_TICKED, false);
  assert.match(a.ACCOUNT_CONSENT.version, /^account-\d{4}-\d{2}-\d{2}$/);
  assert.match(a.SHARE_CONSENT.version, /^share_with_guide-\d{4}-\d{2}-\d{2}$/);
  assert.ok(a.ACCOUNT_CONSENT.text.length > 40 && a.SHARE_CONSENT.text.length > 40);
});

test('normalizeEmail lowercases and refuses what is not an address', () => {
  assert.equal(a.normalizeEmail('  Guide@Example.COM '), 'guide@example.com');
  for (const bad of ['', 'guide', 'a@b', 'a b@c.com', null, `${'x'.repeat(250)}@a.com`]) assert.equal(a.normalizeEmail(bad), null, String(bad));
});

test('estimateRow keeps inputs, engine version, rule versions and totals, nothing else (R2)', async () => {
  const rules = (await c.loadRules('2026-12-07', async (f) => require(`../rules/${f}.json`))).rules;
  const input = { price: 400000, downPct: 20, rate: 6.5, county: 'broward', closingDate: '2026-12-15' };
  const row = a.estimateRow(input, c.calculate(input, rules), rules);
  assert.deepEqual(Object.keys(row).sort(), ['engine_version', 'input', 'rule_versions', 'totals']);
  assert.equal(row.engine_version, c.ENGINE_VERSION);
  assert.deepEqual(row.input, input);
  assert.ok(Object.keys(row.rule_versions).length > 0);
  for (const k of ['monthly', 'cashToClose', 'buyerClosing']) assert.ok(k in row.totals, k);
});

test('saveHome writes the Home then its Estimate, and removes the Home if the Estimate fails', async () => {
  const ok = fakeSb({ 'lanai_homes.insert': { data: { id: 'h1' }, error: null } });
  assert.deepEqual(await a.saveHome(ok, 'My home', { input: {} }), { ok: true, homeId: 'h1' });
  assert.equal(ok.calls[1].table, 'lanai_estimates');
  assert.deepEqual(ok.calls[1].ops[0][1], { input: {}, home_id: 'h1' });

  const bad = fakeSb({ 'lanai_homes.insert': { data: { id: 'h1' }, error: null }, 'lanai_estimates.insert': { error: { code: '42501' } } });
  assert.equal((await a.saveHome(bad, 'My home', { input: {} })).ok, false);
  assert.deepEqual(bad.calls[2].ops.map((o) => o[0]), ['delete', 'eq']);
});

test('share refuses a bad address without a call, and sends a normalized one (R3)', async () => {
  const sb = fakeSb();
  assert.equal((await a.share(sb, 'e1', 'nope')).ok, false);
  assert.equal(sb.calls.length, 0);
  assert.equal((await a.share(sb, 'e1', 'Guide@Example.com')).ok, true);
  assert.deepEqual(sb.calls[0].ops[0], ['insert', { estimate_id: 'e1', guide_email: 'guide@example.com' }]);
});

test('revoke sets revoked_at on that share only', async () => {
  const sb = fakeSb();
  await a.revoke(sb, 's1');
  assert.equal(sb.calls[0].ops[0][0], 'update');
  assert.ok(sb.calls[0].ops[0][1].revoked_at);
  assert.deepEqual(sb.calls[0].ops[1], ['eq', 'id', 's1']);
});

test('requestDeletion calls the RPC; signInWithEmail sends a magic link back to this page (R1, R4)', async () => {
  const sb = fakeSb();
  assert.equal((await a.requestDeletion(sb)).ok, true);
  assert.equal(sb.calls[0].rpc, 'lanai_request_deletion');
  assert.equal((await a.signInWithEmail(sb, 'x', 'https://lanai.homes/calc')).ok, false);
  assert.equal((await a.signInWithEmail(sb, 'Me@Example.com', 'https://lanai.homes/calc')).ok, true);
  assert.deepEqual(sb.calls[1].otp, { email: 'me@example.com', options: { emailRedirectTo: 'https://lanai.homes/calc' } });
});
