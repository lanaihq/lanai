// check:auth must fail on each unfixed state (intent 05, rule 4: a check is proven to fail).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const base = () => ({
  hook: read('auth', 'hook.sql'), list: read('auth', 'blocked-domains.txt'), html: read('apps', 'florida-calculator', 'index.html'),
  gateJs: read('apps', 'florida-calculator', 'gate.js'), config: read('apps', 'florida-calculator', 'config.js'),
  terms: read('legal', 'terms.md'),
  migrations: fs.readdirSync(path.join(root, 'supabase', 'migrations')).map((f) => read('supabase', 'migrations', f)).join('\n'),
});
const load = () => import('../scripts/auth.ts');

test('the committed gate passes every check', async () => {
  const { problems } = await load();
  assert.deepEqual(problems(base()), []);
});

const cases = {
  'hook list out of sync': (f) => ({ ...f, list: `${f.list}\nnewrelay.example.com\n` }),
  'relay domain dropped from the hook': (f) => ({ ...f, hook: f.hook.replace("'privaterelay.appleid.com',", '') }),
  'relay domain listed only as a subdomain': (f) => ({ ...f, list: f.list.replace(/^privaterelay\.appleid\.com$/m, 'x.privaterelay.appleid.com'), hook: f.hook.replace("'privaterelay.appleid.com'", "'x.privaterelay.appleid.com'") }),
  'Apple offered in the page': (f) => ({ ...f, html: f.html.replace('<div id="providers">', '<div id="providers"><button>Sign in with Apple</button>') }),
  'RLS off on consents': (f) => ({ ...f, migrations: f.migrations.replace('alter table public.lanai_consents enable row level security;', '') }),
  'policy without auth.uid()': (f) => ({ ...f, migrations: f.migrations.replace('using (user_id = (select auth.uid()));\ncreate policy lanai_scenarios_insert', 'using (true);\ncreate policy lanai_scenarios_insert') }),
  'consent ticked by default': (f) => ({ ...f, html: f.html.replace('id="consent" autocomplete="off"', 'id="consent" checked autocomplete="off"') }),
  'consent default flag true': (f) => ({ ...f, gateJs: f.gateJs.replace('CONSENT_DEFAULT_TICKED = false', 'CONSENT_DEFAULT_TICKED = true') }),
  'consent drops the IP': (f) => ({ ...f, migrations: f.migrations.replace(/^\s+ip\s+inet,\n/m, '') }),
  'consent text drifts from the migration': (f) => ({ ...f, migrations: f.migrations.replace('I can withdraw it at any time.', 'I can withdraw it.') }),
  'client-controlled IP header read': (f) => ({ ...f, migrations: f.migrations.replace("v_headers ->> 'x-real-ip'", "v_headers ->> 'x-forwarded-for'") }),
  'consents cascade with the account': (f) => ({ ...f, migrations: f.migrations.replace('user_id      uuid not null,\n  granted', 'user_id      uuid not null references auth.users (id) on delete cascade,\n  granted') }),
  'consents editable': (f) => ({ ...f, migrations: f.migrations.replace('before update or delete on public.lanai_consents', 'before truncate on public.lanai_consents') }),
  'Terms version in legal/terms.md moves on': (f) => ({ ...f, terms: f.terms.replace('Version 0.1', 'Version 0.2') }),
  'Terms version missing from terms_versions': (f) => ({ ...f, migrations: f.migrations.replace("insert into public.lanai_terms_versions (version) values ('0.1')", "insert into public.lanai_terms_versions (version) values ('0.0')") }),
  'object without the lanai_ prefix': (f) => ({ ...f, migrations: f.migrations + '\ncreate unique index stray_idx on public.lanai_scenarios (id);' }),
  'RLS off on terms_acceptances': (f) => ({ ...f, migrations: f.migrations.replace('alter table public.lanai_terms_acceptances enable row level security;', '') }),
  'terms_acceptances cascade with the account': (f) => ({ ...f, migrations: f.migrations.replace('user_id       uuid not null,', 'user_id       uuid not null references auth.users (id) on delete cascade,') }),
  'terms_acceptances editable': (f) => ({ ...f, migrations: f.migrations.replace('before update or delete on public.lanai_terms_acceptances', 'before truncate on public.lanai_terms_acceptances') }),
  'terms_acceptances writable by users': (f) => ({ ...f, migrations: f.migrations.replace('grant select on public.lanai_terms_acceptances to authenticated;', 'grant select, insert on public.lanai_terms_acceptances to authenticated;') }),
  'key committed in config.js': (f) => ({ ...f, config: 'window.LANAI_ENV = {SUPABASE_ANON_KEY:"sb_secret_abc"};' }),
  'ponytail comment missing': (f) => ({ ...f, gateJs: f.gateJs.replace('ponytail:', 'note:') }),
  'secret committed': (f) => ({ ...f, html: `${f.html}<!-- eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9abcdefgh -->` }),
};
for (const [name, mutate] of Object.entries(cases)) {
  test(`check:auth fails when: ${name}`, async () => {
    const { problems } = await load();
    assert.ok(problems(mutate(base())).length > 0);
  });
}
