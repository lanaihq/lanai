{ // block scope: calc.js already declares COUNTIES globally
const { COUNTIES, countyForZip, calculate } = window.FLCalc;
const G = window.FLGate;
const $ = (id) => document.getElementById(id);
// Callers pass HTML built only from esc()-escaped values (here, explain.js, gate.js).
// eslint-disable-next-line browser-security/no-innerhtml
const setHtml = (id, html) => { $(id).innerHTML = html; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const money = (x) => x.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const STORE = 'fl-calc';
const EX = ['widow', 'blind', 'disabled', 'vet10', 'vetTotal', 'firstResponder', 'disabledIncome', 'senior', 'seniorLongTerm', 'vetCombatPct', 'deployedDays'];
let RULES = [];
let session = null;
let sb = null;

for (const [key, c] of Object.entries(COUNTIES)) $('county').add(new Option(c.name, key));
$('closingDate').value = new Date().toISOString().slice(0, 10);

// Restore saved inputs (this device only).
const fields = [...$('f').elements].filter((el) => el.id);
const snapshot = () => Object.fromEntries(fields.map((el) => [el.id, el.type === 'checkbox' ? el.checked : el.value]));
const restore = (saved) => { for (const el of fields) if (el.id in saved) el[el.type === 'checkbox' ? 'checked' : 'value'] = saved[el.id]; };
try { restore(JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* ponytail: bad saved state, start fresh */ }
if (!$('millage').value) $('millage').value = COUNTIES[$('county').value].millage;

$('county').addEventListener('change', () => { $('millage').value = COUNTIES[$('county').value].millage; });
$('zip').addEventListener('input', () => {
  const k = countyForZip($('zip').value);
  if (k && k !== $('county').value) { $('county').value = k; $('millage').value = COUNTIES[k].millage; }
});

function input() {
  const num = (id) => Number($(id).value) || 0;
  const exemptions = {};
  for (const k of EX) { const el = $(`ex-${k}`); exemptions[k] = el.type === 'checkbox' ? el.checked : Number(el.value) || 0; }
  return {
    price: num('price'), down: num('down'), downIsPercent: $('downIsPercent').value === '1',
    rate: num('rate'), term: num('term'), pmiRate: num('pmiRate'),
    county: $('county').value, millage: num('millage'), singleFamily: $('singleFamily').value === '1',
    closingDate: $('closingDate').value || undefined, residentSince: $('residentSince').value || undefined,
    homestead: $('homestead').value === '1', exemptions,
    hoa: num('hoa'), insurance: num('insurance'), flood: num('flood'), cushion: num('cushion'), otherFees: num('otherFees'),
  };
}

function render() {
  localStorage.setItem(STORE, JSON.stringify(snapshot()));
  if (!RULES.length) return;

  const i = input();
  const today = new Date().toISOString().slice(0, 10);
  const full = G.viewFor(session) === 'full';
  // Without a session the full report is never built: only the teaser is computed and rendered.
  const rep = full ? window.FLExplain.explainReport(i, RULES, today) : null;
  const r = rep ? rep.result : calculate(i, RULES);
  const t = r.propertyTax;
  $('print').hidden = !full;
  if (full) {
    const open = new Set([...document.querySelectorAll('#report details[open]')].map((d) => d.dataset.key));
    setHtml('report', window.FLExplain.toHtml(rep));
    for (const d of document.querySelectorAll('#report details')) if (open.has(d.dataset.key)) d.open = true;
  } else {
    setHtml('report', G.teaserHtml(G.teaser(r, Object.fromEntries(RULES.map((x) => [x.id, x.title]))), money));
  }
  setHtml('rulesUsed', window.FLCalc.rulesInUse(RULES, i).map(ruleItem).join(''));
  const notes = [`Loan ${money(r.loan)} (${(r.ltv * 100).toFixed(1)}% LTV). Closing ${r.closingDate}; property tax for ${t.taxYear}, assessed at the price (a sale resets the cap).`];
  if (t.notes.includes('new-resident'))
    notes.push('New-resident tier: not a Florida resident on Dec 31, 2026, so the 2026 amendment gives $50,000 off non-school levies for the first years instead of the full amount.');
  if (i.exemptions.senior || i.exemptions.seniorLongTerm)
    notes.push('Senior exemptions are local options; this assumes every non-school levy adopted them, so it is an upper bound.');
  $('notes').textContent = notes.join(' ');
  if (window.lanaiFirstTotal) window.lanaiFirstTotal();
}

function ruleItem(r) {
  const dates = [r.effective && `effective ${r.effective}`, r.sunset && `ends ${r.sunset}`].filter(Boolean).join(', ');
  return `<li><strong>${esc(r.title)}</strong> — <a href="${esc(r.url)}" rel="noopener">${esc(r.citation)}</a>`
    + `${dates ? ` <small>(${esc(dates)})</small>` : ''}${r.notes ? `<br><small>${esc(r.notes)}</small>` : ''}</li>`;
}

window.FLCalc.loadRules().then((data) => {
  RULES = data.rules;
  const excluded = (r) => ['failed', 'not-law'].includes(r.status);
  $('rulesAsOf').textContent = `Rules as of ${data.asOf}. Lines with a quoted phrase are re-checked against their official page by verify.js; the rest are checked by hand.`;
  setHtml('rulesRef', RULES.filter((r) => !r.usedInMath && !excluded(r)).map(ruleItem).join(''));
  setHtml('rulesExcluded', RULES.filter(excluded).map((r) => ruleItem({ ...r, title: `${r.title} [${r.status}]` })).join(''));
  render();
}).catch(() => { $('notes').textContent = 'Could not load the rules files. Serve this page over http (file:// cannot fetch).'; });

$('f').addEventListener('input', render);
$('f').addEventListener('change', render);
$('f').addEventListener('change', () => {
});
$('print').addEventListener('click', () => print());
render();

// ---- Sign-in gate. Config comes from config.js (generated from env vars at deploy); unset = teaser only. ----
const CFG = G.gateConfig(window.LANAI_ENV);
const SB_SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const SB_SRI = 'sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o';
$('terms-notice').textContent = G.TERMS_NOTICE;
$('consent-text').textContent = G.CONSENT.text;
$('consent').checked = G.CONSENT_DEFAULT_TICKED;

function renderGate() {
  const signedIn = G.viewFor(session) === 'full';
  $('signin').hidden = signedIn;
  $('account').hidden = !signedIn;
  if (signedIn) $('who').textContent = session.user.email || 'your account';
  $('gate-off').hidden = !!CFG;
  setHtml('providers', CFG
    ? G.PROVIDERS.filter((p) => CFG.providers.includes(p.id)).map((p) => `<button type="button" data-variant="primary" data-provider="${esc(p.id)}">Continue with ${esc(p.label)}</button>`).join('')
    : '');
}
$('providers').addEventListener('click', async (e) => {
  const id = e.target.dataset && e.target.dataset.provider;
  if (!id || !sb) return;
  $('gate-msg').textContent = '';
  const { error } = await sb.auth.signInWithOAuth({ provider: id, options: { redirectTo: location.origin + location.pathname } });
  if (error) $('gate-msg').textContent = 'Could not start sign-in. Please try again.';
});
$('signout').addEventListener('click', () => sb && sb.auth.signOut());
$('save-scenario').addEventListener('click', async () => {
  const name = `${money(Number($('price').value) || 0)} in ${COUNTIES[$('county').value].name}, ${$('closingDate').value}`;
  const { error } = await sb.from('lanai_scenarios').insert({ name, input: snapshot() });
  $('save-msg').textContent = error ? 'Could not save. Please try again.' : `Saved: ${name}`;
});
async function sendConsent(args) {
  const { error } = await sb.rpc('lanai_record_consent', args);
  $('consent-msg').textContent = error ? 'Could not save. Please try again.' : 'Saved.';
}
$('save-consent').addEventListener('click', () => {
  const args = G.consentPayload($('consent').checked);
  if (!args) { $('consent-msg').textContent = 'Tick the box to give consent.'; return; }
  sendConsent(args);
});
$('withdraw-consent').addEventListener('click', () => { $('consent').checked = false; sendConsent(G.withdrawPayload()); });

function showAuthError() {
  // Never echo URL text: a crafted link could show any message. The hook's reasons are fixed strings in gate.js.
  const q = new URLSearchParams(location.search.slice(1) + '&' + location.hash.slice(1));
  if (q.get('error') || q.get('error_description')) $('gate-msg').textContent = G.REASONS.refused;
}

// Signing in is accepting the Terms. Record the version only on a fresh sign-in (the OAuth redirect lands with ?code=),
// never for a session that merely persisted, so a changed version is recorded when the user signs in again, as the Terms
// say. The database ignores a repeat of the same version. Failure must not block the report; it retries on the next call.
const freshSignIn = /[?&]code=/.test(location.search);
let termsFor = null;
async function recordTerms() {
  if (!freshSignIn || !sb || !session || !session.user || termsFor === session.user.id) return;
  termsFor = session.user.id;
  try {
    const last = await sb.from('lanai_terms_acceptances').select('terms_version').order('accepted_at', { ascending: false }).limit(1);
    if (last.error) throw last.error;
    const args = G.termsPayload(last.data && last.data[0] ? last.data[0].terms_version : null);
    if (args) { const r = await sb.rpc('lanai_record_terms_acceptance', args); if (r.error) throw r.error; }
  } catch { termsFor = null; }
}

async function initAuth() {
  renderGate();
  if (!CFG) return;
  showAuthError();
  await new Promise((ok, fail) => {
    const el = document.createElement('script');
    el.src = SB_SRC; el.integrity = SB_SRI; el.crossOrigin = 'anonymous';
    el.onload = ok; el.onerror = fail;
    document.head.append(el);
  });
  sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { flowType: 'pkce' } });
  session = (await sb.auth.getSession()).data.session;
  sb.auth.onAuthStateChange((_event, s) => { session = s; renderGate(); render(); recordTerms(); });
  renderGate(); render(); recordTerms();
}
initAuth().catch(() => { $('gate-msg').textContent = 'Sign-in could not load. You can still see the free totals.'; });

}
