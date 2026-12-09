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

$('millage').value = COUNTIES[$('county').value].millage;

// Restore saved inputs (this device only). DEFAULTS is the page as we fill it: a value that differs is the user's answer.
const fields = [...$('f').elements].filter((el) => el.id);
const snapshot = () => Object.fromEntries(fields.map((el) => [el.id, el.type === 'checkbox' ? el.checked : el.value]));
const DEFAULTS = snapshot();
// A saved closing date already past is stale, not an answer: keep today's.
const restore = (saved) => {
  for (const el of fields) if (el.id in saved && !(el.id === 'closingDate' && saved[el.id] < DEFAULTS.closingDate)) el[el.type === 'checkbox' ? 'checked' : 'value'] = saved[el.id];
};
try { restore(JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* ponytail: bad saved state, start fresh */ }
// R8: the landing page asks the price first (?price=). It wins over a saved price: the user just typed it.
// Drop it from the address bar after reading, so a reload keeps the user's later edits.
// Other params (OAuth ?code=, ?error=) stay for the code below.
const askedPrice = Number(new URLSearchParams(location.search).get('price'));
if (askedPrice > 0 && askedPrice < 1e9) $('price').value = askedPrice;
const rest = new URLSearchParams(location.search);
if (rest.has('price')) { rest.delete('price'); history.replaceState(null, '', location.pathname + (rest.size ? '?' + rest : '') + location.hash); }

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
  flow(i, r);
  if (window.lanaiFirstTotal) window.lanaiFirstTotal();
}

// ---- Guided flow (spec 10, R4-R7): section state, live totals, accuracy meter, biggest unanswered section. ----
const STEPS = [...document.querySelectorAll('details[data-section]')];
const NAMES = { loan: 'price and loan', property: 'location', homestead: 'main home', monthly: 'monthly costs', closing: 'closing fees' };
const ASK = { loan: 'Add your price and rate', property: 'Add your ZIP code', homestead: 'Tell us if you will live there', monthly: 'Add your HOA fee', closing: 'Add your quoted closing fees' };
// What each section changes in the engine input, nudged 20% (homestead flips) to see how much it moves the total.
const NUDGE = {
  loan: (i) => ({ ...i, price: i.price * 1.2, rate: i.rate * 1.2 }),
  property: (i) => ({ ...i, millage: i.millage * 1.2 }),
  homestead: (i) => ({ ...i, homestead: !i.homestead }),
  monthly: (i) => ({ ...i, hoa: i.hoa * 1.2, insurance: i.insurance * 1.2 }),
  closing: (i) => ({ ...i, otherFees: i.otherFees * 1.2 }),
};
const isAnswer = (el) => String(el.type === 'checkbox' ? el.checked : el.value) !== String(DEFAULTS[el.id])
  && !(el.id === 'millage' && Number(el.value) === COUNTIES[$('county').value].millage);
const answered = (d) => [...d.querySelectorAll('input[id], select[id]')].some(isAnswer);

function flow(i, r) {
  $('t-monthly').textContent = money(r.monthly.total);
  $('t-cash').textContent = money(r.cashToClose);
  for (const l of document.querySelectorAll('#f label:not(.check)')) l.toggleAttribute('data-assumed', ![...l.querySelectorAll('input, select')].some(isAnswer));
  const open = STEPS.filter((d) => !answered(d));
  for (const d of STEPS) {
    const done = !open.includes(d);
    d.toggleAttribute('data-answered', done);
    d.querySelector('.state').textContent = done ? 'Your answers ✓' : 'Our assumptions';
  }
  $('t-meter').value = STEPS.length - open.length;
  $('t-meter-text').textContent = `${STEPS.length - open.length} of ${STEPS.length} sections are your answers`;
  $('t-assumed').textContent = open.length ? `Still our assumptions: ${open.map((d) => NAMES[d.dataset.section]).join(', ')}.` : 'Every section is your own answer.';
  // ponytail: one-year cost moved (monthly x12 + cash), reruns the engine once per open section; fine for 5 sections.
  const moved = (d) => {
    const n = calculate(NUDGE[d.dataset.section](i), RULES);
    return { d, mo: Math.abs(n.monthly.total - r.monthly.total), cash: Math.abs(n.cashToClose - r.cashToClose) };
  };
  const top = open.map(moved).filter((m) => m.mo >= 1 || m.cash >= 1).sort((a, b) => (b.mo * 12 + b.cash) - (a.mo * 12 + a.cash))[0];
  $('t-next').parentElement.hidden = !top;
  if (top) {
    $('t-next').dataset.section = top.d.dataset.section;
    $('t-next').textContent = `${ASK[top.d.dataset.section]}: ±${top.mo >= 1 ? `${money(top.mo)}/mo` : `${money(top.cash)} at closing`}`;
  }
}
const openStep = (d) => { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); d.querySelector('input, select')?.focus({ preventScroll: true }); };
$('t-next').addEventListener('click', (e) => openStep(STEPS.find((d) => d.dataset.section === e.target.dataset.section)));
for (const b of document.querySelectorAll('button.next')) {
  b.addEventListener('click', () => openStep(STEPS[STEPS.indexOf(b.closest('details')) + 1]));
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
  $('email-signin').hidden = !CFG;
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
// ---- Accounts (spec 15): saved Homes, sharing with a Guide, deletion. RLS enforces owner-only; this is just the view. ----
const A = window.FLAccount;
const PENDING = 'lanai-account-consent';
$('account-consent-text').textContent = A.ACCOUNT_CONSENT.text;
$('share-consent-text').textContent = A.SHARE_CONSENT.text;
$('account-consent').checked = A.CONSENT_DEFAULT_TICKED || localStorage.getItem(PENDING) === '1';
$('share-consent').checked = A.CONSENT_DEFAULT_TICKED;
const consentBox = { 'account-consent': A.ACCOUNT_CONSENT.version, 'share-consent': A.SHARE_CONSENT.version };
const fail = (id) => { $(id).textContent = 'Could not save. Please try again.'; };
for (const [id, version] of Object.entries(consentBox)) $(id).addEventListener('change', async () => {
  const on = $(id).checked;
  if (id === 'account-consent') localStorage.setItem(PENDING, on ? '1' : '0');
  if (!sb || !session) return; // recorded on sign-in
  const { error } = await sb.rpc('lanai_record_consent', { p_version: version, p_granted: on });
  if (error) { $(id).checked = !on; fail('save-msg'); }
  $('account-consent-hint').hidden = $('account-consent').checked;
});
async function loadConsents() {
  const { data } = await sb.from('lanai_consents').select('text_version, granted').in('text_version', Object.values(consentBox)).order('created_at', { ascending: false });
  for (const [id, version] of Object.entries(consentBox)) {
    const last = (data || []).find((r) => r.text_version === version);
    if (last) $(id).checked = last.granted;
    else if (id === 'account-consent' && freshSignIn && $(id).checked) await sb.rpc('lanai_record_consent', { p_version: version, p_granted: true });
  }
  $('account-consent-hint').hidden = $('account-consent').checked;
}
const estLine = (e) => `${money(e.totals.monthly)} a month, ${money(e.totals.cashToClose)} to close (${esc(e.created_at.slice(0, 10))})`;
async function loadHomes() {
  const [mine, shared] = await Promise.all([A.listHomes(sb, session.user.id), A.listShared(sb, session.user.id)]);
  setHtml('homes', (mine.data || []).map((h) => {
    const e = (h.lanai_estimates || [])[0];
    if (!e) return '';
    const shares = (e.lanai_shares || []).filter((x) => !x.revoked_at).map((x) => `<li>Shared with ${esc(x.guide_email)} <button type="button" data-revoke="${esc(x.id)}">Stop sharing</button></li>`).join('');
    return `<li><strong>${esc(h.label)}</strong>: ${estLine(e)} <button type="button" data-open="${esc(e.id)}">Open</button>
      <form data-share="${esc(e.id)}"><label>Share with a Guide's email <input type="email" required autocomplete="off"></label> <button type="submit">Share</button></form><ul>${shares}</ul></li>`;
  }).join('') || '<li>No saved Homes yet.</li>');
  setHtml('shared', (shared.data || []).map((e) => `<li>${estLine(e)} <button type="button" data-open="${esc(e.id)}">Open</button></li>`).join('') || '<li>Nothing shared with you.</li>');
  OPEN = new Map([...(mine.data || []).flatMap((h) => h.lanai_estimates || []), ...(shared.data || [])].map((e) => [e.id, e.input]));
}
let OPEN = new Map();
$('save-home').addEventListener('click', async () => {
  if (!$('account-consent').checked) { $('account-consent-hint').hidden = false; return; }
  const i = input();
  const label = $('home-label').value.trim() || `${money(i.price)} in ${COUNTIES[i.county].name}`;
  const r = await A.saveHome(sb, label.slice(0, 120), A.estimateRow(i, calculate(i, RULES), RULES));
  $('save-msg').textContent = r.ok ? `Saved: ${label}` : 'Could not save. Please try again.';
  if (r.ok) loadHomes();
});
$('account').addEventListener('click', async (e) => {
  const d = e.target.dataset || {};
  if (d.open && OPEN.has(d.open)) { const v = OPEN.get(d.open); for (const k of ['price', 'down', 'rate', 'term', 'county', 'millage', 'closingDate', 'hoa', 'insurance', 'flood']) if (v[k] !== undefined && $(k)) $(k).value = v[k]; render(); }
  if (d.revoke) { const r = await A.revoke(sb, d.revoke); if (!r.ok) fail('save-msg'); loadHomes(); }
});
$('account').addEventListener('submit', async (e) => {
  const id = e.target.dataset && e.target.dataset.share;
  if (!id) return;
  e.preventDefault();
  if (!$('share-consent').checked) { $('save-msg').textContent = 'Tick the box about sharing with a Guide first.'; return; }
  const r = await A.share(sb, id, e.target.querySelector('input').value);
  const msg = r.reason === 'bad-email' ? 'Check the email address.' : 'Could not share. Please try again.';
  $('save-msg').textContent = r.ok ? 'Shared. The Guide sees it after signing in with that email.' : msg;
  if (r.ok) loadHomes();
});
$('delete-account').addEventListener('click', async () => {
  if (!confirm('Delete your account? Your saved Homes and shares go now; this cannot be undone.')) return;
  const r = await A.requestDeletion(sb);
  $('delete-msg').textContent = r.ok ? A.DELETION_DONE : 'Could not delete. Please try again.';
  if (r.ok) sb.auth.signOut();
});
$('email-signin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await A.signInWithEmail(sb, $('signin-email').value, location.origin + location.pathname);
  const msg = r.reason === 'bad-email' ? 'Check the email address.' : 'Could not send the link. Please try again.';
  $('gate-msg').textContent = r.ok ? 'Check your email for the sign-in link.' : msg;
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
let accountFor = null;
async function onSession() {
  recordTerms();
  if (!session) accountFor = null;
  if (!sb || !session || !session.user || accountFor === session.user.id) return;
  accountFor = session.user.id;
  if (freshSignIn && window.lanaiSigninDone) window.lanaiSigninDone();
  try { await loadConsents(); await loadHomes(); } catch { accountFor = null; }
}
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
  sb.auth.onAuthStateChange((_event, s) => { session = s; renderGate(); render(); onSession(); });
  renderGate(); render(); onSession();
}
initAuth().catch(() => { $('gate-msg').textContent = 'Sign-in could not load. You can still see the free totals.'; });

}
