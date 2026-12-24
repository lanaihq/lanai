// Sign-in gate checks (intent 05). `node scripts/auth.ts` verifies; `--write` regenerates the domain array in auth/hook.sql.
// Checks: hook.sql list == blocked-domains.txt; Apple/GitHub/X absent; RLS on every table; consent unticked and separate;
// no secrets in the gate files.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const gate = createRequire(import.meta.url)('../apps/florida-calculator/gate.js');
const BEGIN = '-- BEGIN blocked-domains';
const END = '-- END blocked-domains';

export function generate(hook, listText) {
  const domains = gate.parseBlocked(listText);
  const b = hook.indexOf(BEGIN), e = hook.indexOf(END);
  if (b < 0 || e < b) throw new Error('hook.sql is missing the blocked-domains markers');
  const head = hook.slice(0, hook.indexOf('\n', b) + 1);
  const body = domains.map((d, i) => `    '${d}'${i < domains.length - 1 ? ',' : ''}`).join('\n');
  return `${head}${body}\n    ${hook.slice(e)}`;
}

export function problems(files) {
  const bad = [];
  const { hook, list, html, gateJs, migrations, config = '', terms = '' } = files;
  if (generate(hook, list) !== hook) bad.push('auth/hook.sql domain list differs from auth/blocked-domains.txt (run: node scripts/auth.ts --write)');
  if (!/before_user_created/.test(hook) || !/email_verified/.test(hook)) bad.push('auth/hook.sql must check email_verified in lanai_hook_before_user_created');
  if (!/grant execute on function public\.lanai_hook_before_user_created\(jsonb\) to supabase_auth_admin/.test(hook)) bad.push('hook.sql must grant execute to supabase_auth_admin');

  const ids = gate.PROVIDERS.map((p) => p.id).join(',');
  if (ids !== 'google,facebook,azure,linkedin_oidc') bad.push(`providers must be google,facebook,azure,linkedin_oidc, got ${ids}`);
  for (const [name, text] of [['index.html', html], ['gate.js', gateJs]]) {
    if (/apple|github|\bx\.com|twitter/i.test(text.replace(/https?:\/\/\S+/g, ''))) bad.push(`${name} mentions a provider that is not offered (Apple, GitHub or X)`);
  }
  if (!list.split(/\r?\n/).some((d) => d.trim() === 'privaterelay.appleid.com')) bad.push('blocked-domains.txt must list privaterelay.appleid.com');

  const tables = [...migrations.matchAll(/create table (?:if not exists )?(public\.\w+)/gi)].map((m) => m[1]);
  // One shared database for now (Ofri, 2026-12-01): every Lanai object carries the lanai_ prefix, so it can be split out later.
  // ponytail: catches the create forms these migrations use; extend the list for views, types or sequences when one appears.
  for (const m of migrations.matchAll(/create\s+(?:or\s+replace\s+)?(?:table|function|policy|(?:unique\s+)?index|trigger)\s+(?:if\s+not\s+exists\s+)?(?:(\w+)\.)?"?(\w+)/gi)) {
    // An object in the private lanai schema is already split out (intent 26).
    if (m[1] !== 'lanai' && !m[2].startsWith('lanai_')) bad.push(`${m[2]} must start with lanai_`);
  }
  if (!tables.includes('public.lanai_scenarios') || !tables.includes('public.lanai_consents')) bad.push('migrations must create public.lanai_scenarios and public.lanai_consents');
  for (const t of tables) {
    if (!new RegExp(`alter table ${t.replace('.', '\\.')} enable row level security`, 'i').test(migrations)) bad.push(`RLS is not enabled on ${t}`);
    if (!new RegExp(`create policy \\w+ on ${t.replace('.', '\\.')} for select`, 'i').test(migrations)) bad.push(`${t} has no select policy`);
    if (!new RegExp(`revoke all on ${t.replace('.', '\\.')} from anon`, 'i').test(migrations)) bad.push(`${t} still grants to anon`);
  }
  for (const stmt of migrations.split(';').map((s) => s.trim()).filter((s) => /^create policy \w+ on public\.\w+/i.test(s))) {
    if (!/auth\.uid\(\)/.test(stmt) || /using\s*\(\s*true\s*\)/i.test(stmt)) bad.push(`policy is not scoped to auth.uid(): ${stmt.slice(0, 60)}`);
  }
  if (!/^\s+ip\s+inet/m.test(migrations) || !/^\s+user_agent\s+text/m.test(migrations) || !/^\s+created_at\s+timestamptz not null default now\(\),\n\s+ip/m.test(migrations) || !/text\s+text not null/.test(migrations))
    bad.push('consents must record text, time, ip and user_agent');

  if (!migrations.includes(`'${gate.CONSENT.version}'`) || !migrations.includes(`$consent$${gate.CONSENT.text}$consent$`)) bad.push('consent_texts in the migration must hold the exact CONSENT version and text from gate.js');
  if (/x-forwarded-for/i.test(migrations.replace(/--.*$/gm, ''))) bad.push('record_consent must not read x-forwarded-for (client-controlled)');
  const consentsDdl = migrations.split('create table public.lanai_consents')[1]?.split(');')[0] || '';
  if (/on delete cascade/i.test(consentsDdl)) bad.push('consents must outlive the account (no on delete cascade)');
  if (!/create trigger \w+ before update or delete on public\.lanai_consents/i.test(migrations)) bad.push('consents must be append-only (trigger on update/delete)');

  // Accepted Terms version (intent 08): gate.js, legal/terms.md and the migration agree; the record is append-only and function-written.
  const termsVersion = /^Version (\S+) \(/m.exec(terms)?.[1];
  if (!termsVersion) bad.push('legal/terms.md has no "Version X (" line');
  else {
    if (gate.TERMS.version !== termsVersion) bad.push(`gate.js TERMS.version (${gate.TERMS.version}) differs from legal/terms.md (${termsVersion})`);
    if (!migrations.includes(`insert into public.lanai_terms_versions (version) values ('${termsVersion}')`)) bad.push(`terms_versions in the migrations has no row for Terms version ${termsVersion}`);
  }
  if (!tables.includes('public.lanai_terms_acceptances') || !tables.includes('public.lanai_terms_versions')) bad.push('migrations must create public.lanai_terms_acceptances and public.lanai_terms_versions');
  const acceptDdl = migrations.split('create table public.lanai_terms_acceptances')[1]?.split(');')[0] || '';
  if (!/\bterms_version\s+text not null/.test(acceptDdl) || !/\baccepted_at\s+timestamptz not null default now\(\)/.test(acceptDdl)) bad.push('terms_acceptances must record terms_version and accepted_at');
  if (/on delete cascade/i.test(acceptDdl)) bad.push('terms_acceptances must outlive the account (no on delete cascade)');
  if (!/create trigger \w+ before update or delete on public\.lanai_terms_acceptances/i.test(migrations)) bad.push('terms_acceptances must be append-only (trigger on update/delete)');
  if (migrations.split(';').some((st) => /^\s*grant\b/i.test(st) && /\b(insert|update|delete)\b/i.test(st) && /\bon public\.lanai_terms_acceptances\b/i.test(st))) bad.push('terms_acceptances must be written only by record_terms_acceptance()');

  // ponytail: index arithmetic instead of /<input[^>]*id=…[^>]*>/, which lint flags as ReDoS-prone
  const at = html.indexOf('id="consent"');
  const start = at < 0 ? -1 : html.lastIndexOf('<input', at);
  const box = start < 0 || html.slice(start, at).includes('>') ? null : [html.slice(start, html.indexOf('>', at) + 1)];
  if (!box) bad.push('index.html has no #consent checkbox');
  else if (/\bchecked\b/.test(box[0])) bad.push('the consent checkbox must start unticked');
  if (gate.CONSENT_DEFAULT_TICKED !== false || !/CONSENT_DEFAULT_TICKED = false;/.test(gateJs)) bad.push('CONSENT_DEFAULT_TICKED must be false');
  if (box && /id="terms-notice"/.test(html.slice(Math.max(0, html.indexOf(box[0]) - 200), html.indexOf(box[0])))) bad.push('consent box sits inside the Terms notice');
  if (!/ponytail:/.test(gateJs)) bad.push('gate.js must carry the ponytail: ceiling comment');

  for (const [name, text] of Object.entries({ hook, html, gateJs, migrations, config })) {
    if (/eyJ[A-Za-z0-9_-]{20,}/.test(text) || /service_role/i.test(text.replace(/--.*$/gm, '')) || /sb_secret_/.test(text)) bad.push(`${name} contains something that looks like a secret`);
  }
  return bad;
}

function load() {
  const dir = path.join(root, 'supabase', 'migrations');
  return {
    hook: read('auth', 'hook.sql'), list: read('auth', 'blocked-domains.txt'), html: read('apps', 'florida-calculator', 'index.html'),
    gateJs: read('apps', 'florida-calculator', 'gate.js'), config: read('apps', 'florida-calculator', 'config.js'), terms: read('legal', 'terms.md'),
    migrations: fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'),
  };
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--write')) {
    const hookPath = path.join(root, 'auth', 'hook.sql');
    fs.writeFileSync(hookPath, generate(read('auth', 'hook.sql'), read('auth', 'blocked-domains.txt')));
    console.log('auth/hook.sql updated');
  } else {
    const bad = problems(load());
    if (bad.length) { console.error(bad.map((b) => `FAIL ${b}`).join('\n')); process.exit(1); }
    console.log('auth checks passed');
  }
}
