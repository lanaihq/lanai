// Accounts and saved Homes (intent 15): consent wording and the reads and writes behind them. No DOM; the supabase-js
// client is passed in. RLS in supabase/migrations/20261207000000_accounts.sql is what keeps each row to its owner.

// Block scope: the page's other classic scripts declare their own top-level names.
{
// Both boxes ship unticked (R1, R3). The text and version must equal a lanai_consent_texts row; `npm run check:accounts`
// compares them. Change the text: bump the version and add a migration row. Needs professional sign-off.
const CONSENT_DEFAULT_TICKED = false;
const ACCOUNT_CONSENT = {
  version: 'account-2026-12-07',
  text: 'Save my Homes and Estimates to my Lanai account so I can see them on any device. I can delete them, or my whole '
    + 'account, at any time.',
};
const SHARE_CONSENT = {
  version: 'share_with_guide-2026-12-07',
  text: 'Show the Estimate I share to the Guide whose email I enter, read-only, until I revoke it. Lanai shares nothing '
    + 'else about me.',
};
const DELETION_DONE = 'Your saved Homes and shares are deleted. Your account itself is deleted within 30 days.';

function normalizeEmail(s) {
  const e = String(s ?? '').trim().toLowerCase();
  const [local, domain, extra] = e.split('@');
  const ok = e.length <= 254 && !/\s/.test(e) && extra === undefined && local && domain && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
  return ok ? e : null;
}

// What reproduces an Estimate (R2): its inputs, the engine version, the version of each rule it used, and its totals.
function estimateRow(input, result, rules) {
  const calc = typeof module !== 'undefined' ? require('./calc.js') : window.FLCalc;
  return {
    input,
    engine_version: calc.ENGINE_VERSION,
    rule_versions: Object.fromEntries(calc.rulesInUse(rules, input).map((r) => [r.id, r.effective || r.fetchedOn || null])),
    totals: { monthly: result.monthly, cashToClose: result.cashToClose, buyerClosing: result.buyerClosing, loan: result.loan, down: result.down },
  };
}

async function saveHome(sb, label, row) {
  const home = await sb.from('lanai_homes').insert({ label }).select('id').single();
  if (home.error) return { ok: false, error: home.error };
  const est = await sb.from('lanai_estimates').insert({ ...row, home_id: home.data.id });
  if (est.error) { await sb.from('lanai_homes').delete().eq('id', home.data.id); return { ok: false, error: est.error }; }
  return { ok: true, homeId: home.data.id };
}

const listHomes = (sb, userId) => sb.from('lanai_homes')
  .select('id, label, created_at, lanai_estimates(id, input, totals, created_at, lanai_shares(id, guide_email, revoked_at))')
  .eq('user_id', userId).order('created_at', { ascending: false });

// Estimates other people shared with this Guide; RLS returns only active shares whose owner still consents.
const listShared = (sb, userId) => sb.from('lanai_estimates')
  .select('id, input, totals, created_at').neq('user_id', userId).order('created_at', { ascending: false });

async function share(sb, estimateId, email) {
  const guide = normalizeEmail(email);
  if (!guide) return { ok: false, reason: 'bad-email' };
  const { error } = await sb.from('lanai_shares').insert({ estimate_id: estimateId, guide_email: guide });
  return error ? { ok: false, error } : { ok: true };
}

async function revoke(sb, shareId) {
  const { error } = await sb.from('lanai_shares').update({ revoked_at: new Date().toISOString() }).eq('id', shareId);
  return error ? { ok: false, error } : { ok: true };
}

async function requestDeletion(sb) {
  const { error } = await sb.rpc('lanai_request_deletion');
  return error ? { ok: false, error } : { ok: true };
}

// Magic link (R1). PKCE: the link lands back on redirectTo with ?code=, like the OAuth providers.
async function signInWithEmail(sb, email, redirectTo) {
  const e = normalizeEmail(email);
  if (!e) return { ok: false, reason: 'bad-email' };
  const { error } = await sb.auth.signInWithOtp({ email: e, options: { emailRedirectTo: redirectTo } });
  return error ? { ok: false, error } : { ok: true };
}

const api = { CONSENT_DEFAULT_TICKED, ACCOUNT_CONSENT, SHARE_CONSENT, DELETION_DONE, normalizeEmail, estimateRow, saveHome, listHomes, listShared, share, revoke, requestDeletion, signInWithEmail };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.FLAccount = api;
}
