// check:accounts must fail on each unfixed state (intent 15; rule 4: a check is proven to fail). Each case asserts
// the exact problem list, so a check that reports the wrong thing, or one thing too many, fails too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { ACCOUNTS_SQL, SHIM, TABLES, load, main, migrationFiles, migrationsText, policyTest, problems, sqlInOrder } from '../scripts/check-accounts.ts';

// Built from parts: this test is not legal text, so it stays off the sign-off register scan (check-practices).
const MARK = ['Needs professional', 'sign-off'].join(' ');
const base = () => load();
type F = ReturnType<typeof base>;
const swap = (f: F, key: 'migrations' | 'html' | 'vercel', from: string | RegExp, to: string): F => {
  const next = f[key].replace(from, to);
  assert.notEqual(next, f[key], `mutation applied: ${String(from)}`);
  return { ...f, [key]: next };
};

test('the committed accounts work passes every check', () => {
  assert.deepEqual(problems(base()), []);
  assert.deepEqual(problems(swap(base(), 'migrations', /^(\s+)guide_email text not null/m, '$1guide_email    text not null')), []);
});

test('load reads every app file, nested files included', () => {
  const f = base();
  assert.deepEqual(TABLES, ['lanai_homes', 'lanai_estimates', 'lanai_shares', 'lanai_deletion_requests']);
  assert.ok(f.appFiles.includes('account.js'));
  assert.ok(f.appFiles.includes(path.join('terms', 'index.html')));
  assert.equal(typeof f.account.normalizeEmail, 'function');
  assert.ok(migrationFiles().every((x) => x.endsWith('.sql')));
  assert.deepEqual(sqlInOrder(['b.sql', 'notes.md', 'a.sql', 'c.sql.bak']), ['a.sql', 'b.sql']);
  assert.equal(migrationsText(), migrationFiles().map((x) => fs.readFileSync(x, 'utf8')).join('\n'));
});

const cases: Record<string, [(f: F) => F, string[]]> = {
  'a table is never created': [(f) => swap(f, 'migrations', 'create table public.lanai_deletion_requests (', 'create table public.lanai_deletion_requestz ('), ['no migration creates public.lanai_deletion_requests']],
  'RLS is not enabled': [(f) => swap(f, 'migrations', 'alter table public.lanai_shares enable row level security;', ''), ['RLS is not enabled on lanai_shares']],
  'RLS is not forced': [(f) => swap(f, 'migrations', 'alter table public.lanai_homes force row level security;', ''), ['RLS is not forced on lanai_homes']],
  'anon keeps its grants': [(f) => swap(f, 'migrations', 'revoke all on public.lanai_estimates from anon, public;', 'revoke all on public.lanai_estimates from public;'), ['lanai_estimates must revoke everything from anon']],
  'the anon revoke stops short of public': [(f) => swap(f, 'migrations', 'revoke all on public.lanai_estimates from anon, public;', 'revoke all on public.lanai_estimates from anon, publicity;'), ['lanai_estimates must revoke everything from anon']],
  'a table holds a file': [(f) => swap(f, 'migrations', /(create table public\.lanai_homes \(\n)/, '$1  scan bytea,\n'), ['lanai_homes must not hold document files']],
  'a table holds a file path': [(f) => swap(f, 'migrations', /(create table public\.lanai_shares \(\n)/, '$1  file_path text,\n'), ['lanai_shares must not hold document files']],
  'a table holds a file url': [(f) => swap(f, 'migrations', /(create table public\.lanai_shares \(\n)/, '$1  FILEURL text,\n'), ['lanai_shares must not hold document files']],
  'a table points at storage': [(f) => swap(f, 'migrations', /(create table public\.lanai_estimates \(\n)/, '$1  doc text references storage.objects (name),\n'), ['lanai_estimates must not hold document files']],
  'an estimate drops its engine version': [(f) => swap(f, 'migrations', /^(\s+)engine_version(\s)/m, '$1engine_ver$2'), ['lanai_estimates needs a engine_version column (R2)']],
  'an estimate drops its totals': [(f) => swap(f, 'migrations', /^(\s+)totals(\s)/m, '$1total_sum$2'), ['lanai_estimates needs a totals column (R2)']],
  'an estimate column only appears mid-line': [(f) => swap(f, 'migrations', /(create table public\.lanai_estimates \([^]*?\n\s+)input(\s)/, '$1raw input$2'), ['lanai_estimates needs a input column (R2)']],
  'an estimate drops its rule versions': [(f) => swap(f, 'migrations', /^(\s+)rule_versions(\s)/m, '$1rules$2'), ['lanai_estimates needs a rule_versions column (R2)']],
  'revoked_at only appears mid-line': [(f) => swap(f, 'migrations', /^(\s+)revoked_at(\s+)timestamptz/m, '$1ended_at$2timestamptz -- was revoked_at timestamptz'), ['lanai_shares must record guide_email and revoked_at (R3)']],
  'guide_email only appears mid-line': [(f) => swap(f, 'migrations', /^(\s+)guide_email text not null/m, '$1guide text not null, -- was guide_email text not null\n  x'), ['lanai_shares must record guide_email and revoked_at (R3)']],
  'a home is not owned by its user': [(f) => swap(f, 'migrations', /(create table public\.lanai_homes \([^]*?)default auth\.uid\(\) /, '$1'), ['lanai_homes.user_id must default to auth.uid() and cascade from auth.users (R2, R4)']],
  'an estimate survives its account': [(f) => swap(f, 'migrations', /(create table public\.lanai_estimates \([^]*?references auth\.users \(id\)) on delete cascade/, '$1'), ['lanai_estimates.user_id must default to auth.uid() and cascade from auth.users (R2, R4)']],
  'a share cannot be revoked': [(f) => swap(f, 'migrations', /^(\s+)revoked_at(\s+)timestamptz/m, '$1ended_at$2timestamptz'), ['lanai_shares must record guide_email and revoked_at (R3)']],
  'a share has no guide': [(f) => swap(f, 'migrations', /^(\s+)guide_email(\s+)text not null/m, '$1guide_email$2text'), ['lanai_shares must record guide_email and revoked_at (R3)']],
  'no purge schedule': [(f) => swap(f, 'migrations', "cron.schedule('lanai-purge-deleted-accounts'", "cron.schedule('lanai-purge'"), ['account deletion needs the daily purge schedule (R4)']],
  'the account consent text drifts': [(f) => ({ ...f, account: { ...f.account, ACCOUNT_CONSENT: { ...f.account.ACCOUNT_CONSENT, text: `${f.account.ACCOUNT_CONSENT.text}!` } } }), ['lanai_consent_texts must hold account-2026-12-07 exactly as account.js has it']],
  'the share consent version drifts': [(f) => ({ ...f, account: { ...f.account, SHARE_CONSENT: { ...f.account.SHARE_CONSENT, version: 'share_with_guide-2027-01-01' } } }), ['lanai_consent_texts must hold share_with_guide-2027-01-01 exactly as account.js has it']],
  'account.js loses a consent': [(f) => ({ ...f, account: { ...f.account, SHARE_CONSENT: undefined } }), ['lanai_consent_texts must hold undefined exactly as account.js has it']],
  'the CSP opens connect-src': [(f) => swap(f, 'vercel', "connect-src 'self' https://*.supabase.co;", "connect-src *;"), ["the CSP must keep connect-src 'self' https://*.supabase.co; (R6)"]],
  'server code in the app': [(f) => ({ ...f, appFiles: [...f.appFiles, 'api/save.js', 'functions/x.ts', 'a.server.js', 'b.edge.ts', 'notapi/ok.js', 'server.js', 'c.server.js.map'] }), ['apps/florida-calculator must stay static, found server code: api/save.js, functions/x.ts, a.server.js, b.edge.ts']],
  'a service_role key in the page': [(f) => swap(f, 'html', '</body>', '<script>const k = "service_role";</script></body>'), ['the calculator must use the anon key only (R6)']],
  'a secret key in account.js': [(f) => ({ ...f, account: { ...f.account, KEY: 'sb_secret_x' } }), ['the calculator must use the anon key only (R6)']],
  'the sign-off marker is missing': [(f) => swap(f, 'html', new RegExp(`${MARK}: the wording about saving`), 'Draft: the wording about saving'), [`the account and sharing wording must be marked ${MARK} (R7)`]],
  'the sign-off marker sits before the account section': [(f) => swap(swap(f, 'html', new RegExp(`${MARK}: the wording about saving`), 'Draft: the wording about saving'), 'html', '<body', `<!-- ${MARK} --><body`), [`the account and sharing wording must be marked ${MARK} (R7)`]],
  'the account consent is ticked': [(f) => swap(f, 'html', 'id="account-consent" autocomplete="off"', 'id="account-consent" checked autocomplete="off"'), ['the sign-in screen must ask the account consent, unticked (R1)']],
  'the share consent is ticked': [(f) => swap(f, 'html', 'id="share-consent" autocomplete="off"', 'id="share-consent" checked autocomplete="off"'), ['sharing must ask the share_with_guide consent, unticked (R3)']],
};
for (const [name, [mutate, expected]] of Object.entries(cases)) {
  test(`check:accounts fails when: ${name}`, () => {
    assert.deepEqual(problems(mutate(base())), expected);
  });
}

const io = () => {
  const out: { log: string[]; error: string[] } = { log: [], error: [] };
  return { out, io: { log: (s: string) => out.log.push(s), error: (s: string) => out.error.push(s) } };
};

test('main: static only, outside CI', () => {
  const { out, io: o } = io();
  assert.equal(main({}, o, base(), () => assert.fail('no policy test without LANAI_TEST_PG')), 0);
  assert.deepEqual(out, { log: ['check:accounts ok (static; set LANAI_TEST_PG=postgres://… to run the RLS policy test)'], error: [] });
});

test('main: CI without LANAI_TEST_PG fails', () => {
  const { out, io: o } = io();
  assert.equal(main({ CI: 'true' }, o, base()), 1);
  assert.deepEqual(out, { log: [], error: ['check:accounts failed: CI must set LANAI_TEST_PG so the RLS policy test runs'] });
});

test('main: runs the policy test on LANAI_TEST_PG', () => {
  const { out, io: o } = io();
  const urls: string[] = [];
  assert.equal(main({ LANAI_TEST_PG: 'postgres://x/y', CI: 'true' }, o, base(), (u) => { urls.push(u); }), 0);
  assert.deepEqual(urls, ['postgres://x/y']);
  assert.deepEqual(out, { log: ['check:accounts ok (static and RLS policy test)'], error: [] });
});

test('main: a failing policy test fails', () => {
  const { out, io: o } = io();
  assert.equal(main({ LANAI_TEST_PG: 'postgres://x/y' }, o, base(), () => { throw new Error('rls'); }), 1);
  assert.deepEqual(out, { log: [], error: ['check:accounts failed: the RLS policy test (supabase/tests/accounts.sql) did not pass'] });
});

test('main: static problems fail before the policy test', () => {
  const { out, io: o } = io();
  const f = cases['RLS is not forced'][0](base());
  const g = cases['no purge schedule'][0](f);
  assert.equal(main({ LANAI_TEST_PG: 'postgres://x/y' }, o, g, () => assert.fail('policy test after a static failure')), 1);
  assert.deepEqual(out, { log: [], error: ['check:accounts failed\n- RLS is not forced on lanai_homes\n- account deletion needs the daily purge schedule (R4)'] });
});

const recorder = (authCount: string, failOn?: string) => {
  const calls: string[][] = [];
  const psql = (url: string, ...args: string[]) => {
    calls.push([url, ...args]);
    if (failOn && args.includes(failOn)) throw new Error('psql failed');
    return args[0] === '-tAc' ? `${authCount}\n` : '';
  };
  return { calls, psql };
};

test('policyTest: plain Postgres gets the shim, every migration, then the test, then the drop', () => {
  const { calls, psql } = recorder('0');
  policyTest('postgres://u:p@h:5/admin', psql, ['/m/1.sql', '/m/2.sql'], 42);
  const db = 'postgres://u:p@h:5/lanai_accounts_check_42';
  assert.deepEqual(calls, [
    ['postgres://u:p@h:5/admin', '-c', 'create database lanai_accounts_check_42'],
    [db, '-tAc', "select count(*) from pg_namespace where nspname = 'auth'"],
    [db, '-f', SHIM],
    [db, '-f', '/m/1.sql'],
    [db, '-f', '/m/2.sql'],
    [db, '-f', ACCOUNTS_SQL],
    ['postgres://u:p@h:5/admin', '-c', 'drop database if exists lanai_accounts_check_42 with (force)'],
  ]);
});

test('policyTest: Supabase keeps its own auth schema, and a failure still drops the database', () => {
  const { calls, psql } = recorder('1', ACCOUNTS_SQL);
  assert.throws(() => policyTest('postgres://h/admin', psql, ['/m/1.sql'], 7), /psql failed/);
  assert.deepEqual(calls.map((c) => c.slice(1).join(' ')), [
    '-c create database lanai_accounts_check_7',
    "-tAc select count(*) from pg_namespace where nspname = 'auth'",
    '-f /m/1.sql',
    `-f ${ACCOUNTS_SQL}`,
    '-c drop database if exists lanai_accounts_check_7 with (force)',
  ]);
  assert.ok(SHIM.endsWith(path.join('supabase', 'tests', 'shim.sql')));
  assert.ok(ACCOUNTS_SQL.endsWith(path.join('supabase', 'tests', 'accounts.sql')));
});
