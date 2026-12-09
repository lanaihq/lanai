#!/usr/bin/env node
// check:accounts (intent 15). Static: the migrations define lanai_homes, lanai_estimates, lanai_shares and
// lanai_deletion_requests with RLS forced, owner-only policies, no file columns, and the account and share_with_guide
// consent texts exactly as account.js shows them; the calculator stays static (R6) and its account wording is marked
// for sign-off (R7). Live: with LANAI_TEST_PG set (an admin URL of a throwaway Postgres server), it creates a scratch
// database, applies supabase/tests/shim.sql when there is no Supabase `auth` schema, then every migration, then runs
// supabase/tests/accounts.sql: user A's rows are invisible to user B, and a revoked Guide reads nothing. CI sets it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'apps/florida-calculator');
const MIG = path.join(ROOT, 'supabase/migrations');
export const TABLES = ['lanai_homes', 'lanai_estimates', 'lanai_shares', 'lanai_deletion_requests'];
const CSP_CONNECT = "connect-src 'self' https://*.supabase.co;";

const ddl = (sql: string, t: string) => sql.split(`create table public.${t} (`)[1]?.split(');')[0] ?? '';

export function problems({ migrations, account, html, vercel, appFiles }: { migrations: string; account: any; html: string; vercel: string; appFiles: string[] }) {
  const bad: string[] = [];
  for (const t of TABLES) {
    if (!ddl(migrations, t)) { bad.push(`no migration creates public.${t}`); continue; }
    if (!migrations.includes(`alter table public.${t} enable row level security;`)) bad.push(`RLS is not enabled on ${t}`);
    if (!migrations.includes(`alter table public.${t} force row level security;`)) bad.push(`RLS is not forced on ${t}`);
    if (!new RegExp(`revoke all on public\\.${t} from anon,[^;]*\\bpublic;`).test(migrations)) bad.push(`${t} must revoke everything from anon`);
    if (/\bbytea\b|storage\.objects|\bfile_?(path|url)\b/i.test(ddl(migrations, t))) bad.push(`${t} must not hold document files`);
  }
  const est = ddl(migrations, 'lanai_estimates');
  for (const col of ['input', 'engine_version', 'rule_versions', 'totals']) if (est && !new RegExp(`^\\s+${col}\\s`, 'm').test(est)) bad.push(`lanai_estimates needs a ${col} column (R2)`);
  for (const t of ['lanai_homes', 'lanai_estimates']) if (!/user_id\s+uuid not null default auth\.uid\(\) references auth\.users \(id\) on delete cascade/.test(ddl(migrations, t))) bad.push(`${t}.user_id must default to auth.uid() and cascade from auth.users (R2, R4)`);
  const shares = ddl(migrations, 'lanai_shares');
  if (shares && (!/^\s+revoked_at\s+timestamptz/m.test(shares) || !/^\s+guide_email\s+text not null/m.test(shares))) bad.push('lanai_shares must record guide_email and revoked_at (R3)');
  if (!migrations.includes("cron.schedule('lanai-purge-deleted-accounts'")) bad.push('account deletion needs the daily purge schedule (R4)');

  for (const c of [account.ACCOUNT_CONSENT, account.SHARE_CONSENT]) {
    if (!c || !migrations.includes(`'${c.version}',\n  $consent$${c.text}$consent$`)) bad.push(`lanai_consent_texts must hold ${c?.version} exactly as account.js has it`);
  }

  if (!vercel.includes(CSP_CONNECT)) bad.push(`the CSP must keep ${CSP_CONNECT} (R6)`);
  const server = appFiles.filter((f) => /^(api|server|functions)\//.test(f) || /\.(server|edge)\.[jt]s$/.test(f));
  if (server.length) bad.push(`apps/florida-calculator must stay static, found server code: ${server.join(', ')}`);
  if (/service_role|sb_secret_/.test(JSON.stringify(account) + html)) bad.push('the calculator must use the anon key only (R6)');
  if (!/id="account"[^]*Needs professional sign-off/.test(html)) bad.push('the account and sharing wording must be marked Needs professional sign-off (R7)');
  if (!/<input type="checkbox" id="account-consent" autocomplete="off">/.test(html)) bad.push('the sign-in screen must ask the account consent, unticked (R1)');
  if (!/<input type="checkbox" id="share-consent" autocomplete="off">/.test(html)) bad.push('sharing must ask the share_with_guide consent, unticked (R3)');
  return bad;
}

const walk = (dir: string, base = dir): string[] => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]));

// Stryker disable next-line StringLiteral: readFileSync without an encoding gives a Buffer that join decodes as utf8 anyway
const read = (f: string) => fs.readFileSync(f, 'utf8');
export const migrationsText = () => migrationFiles().map(read).join('\n');

export function load() {
  const accountPath = path.join(APP, 'account.js');
  return {
    migrations: migrationsText(),
    account: fs.existsSync(accountPath) ? createRequire(import.meta.url)(accountPath) : {},
    html: fs.readFileSync(path.join(APP, 'index.html'), 'utf8'),
    vercel: fs.readFileSync(path.join(APP, 'vercel.json'), 'utf8'),
    appFiles: walk(APP).filter((f) => !f.startsWith('vendor/')),
  };
}

export const sqlInOrder = (names: string[]) => names.filter((x) => x.endsWith('.sql')).sort();
export const migrationFiles = () => sqlInOrder(fs.readdirSync(MIG)).map((f) => path.join(MIG, f));
export const SHIM = path.join(ROOT, 'supabase/tests/shim.sql');
export const ACCOUNTS_SQL = path.join(ROOT, 'supabase/tests/accounts.sql');

type Psql = (url: string, ...args: string[]) => string;
// Stryker disable next-line all: the real psql process; tests pass a recording psql instead
const realPsql: Psql = (url, ...args) => execFileSync('psql', [url, '-X', '-q', '-v', 'ON_ERROR_STOP=1', ...args], { stdio: ['ignore', 'pipe', 'inherit'] }).toString();

// The policy test. A scratch database on the given server, dropped afterwards; never the database in the URL.
export function policyTest(adminUrl: string, psql: Psql = realPsql, migrations = migrationFiles(), pid = process.pid) {
  const db = `lanai_accounts_check_${pid}`;
  const at = new URL(adminUrl);
  at.pathname = `/${db}`;
  psql(adminUrl, '-c', `create database ${db}`);
  try {
    if (psql(at.href, '-tAc', "select count(*) from pg_namespace where nspname = 'auth'").trim() === '0') psql(at.href, '-f', SHIM);
    for (const f of migrations) psql(at.href, '-f', f);
    psql(at.href, '-f', ACCOUNTS_SQL);
  } finally {
    psql(adminUrl, '-c', `drop database if exists ${db} with (force)`);
  }
}

type Io = { log: (s: string) => void; error: (s: string) => void };
export function main(env: Record<string, string | undefined>, io: Io = console, data = load(), run: (url: string) => void = policyTest): number {
  const bad = problems(data);
  if (bad.length) { io.error('check:accounts failed\n- ' + bad.join('\n- ')); return 1; }
  const url = env.LANAI_TEST_PG;
  if (url) {
    try { run(url); } catch { io.error('check:accounts failed: the RLS policy test (supabase/tests/accounts.sql) did not pass'); return 1; }
    io.log('check:accounts ok (static and RLS policy test)');
    return 0;
  }
  if (env.CI) { io.error('check:accounts failed: CI must set LANAI_TEST_PG so the RLS policy test runs'); return 1; }
  io.log('check:accounts ok (static; set LANAI_TEST_PG=postgres://… to run the RLS policy test)');
  return 0;
}

// Stryker disable next-line all: runs only when this file is the program; main() is tested directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.env);
