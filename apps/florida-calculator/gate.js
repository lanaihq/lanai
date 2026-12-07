// Report gate: pure logic for the teaser, the sign-in rules and the consent record. No DOM, no network.
// The page (index.html) wires it to Supabase Auth; auth/hook.sql enforces the same address rules server-side.

// Block scope: calc.js and explain.js are classic scripts that declare their own top-level names (api, esc, ...).
{
const PROVIDERS = [
  { id: 'google', label: 'Google' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'azure', label: 'Microsoft' },
  { id: 'linkedin_oidc', label: 'LinkedIn' },
];

const REASONS = {
  'blocked-domain': 'That email address is a relay or throwaway address. Please sign in with another account that uses your real email.',
  'unverified-email': 'The provider has not verified that email address. Please sign in with another account, or verify it with the provider first.',
  refused: 'We could not accept that account. Please sign in with another account that uses your real email address, not a relay or throwaway one.',
  'missing-email': 'The provider did not share an email address. Please sign in with another account.',
};

// Signing in means accepting the Terms and the Privacy Notice, nothing more (s. 501.059 F.S., TCPA).
const TERMS_NOTICE = 'By signing in you accept the Terms of Use and the Privacy Notice.';

// The Terms version the sign-in accepts. Must equal the "Version" line of legal/terms.md and a row of lanai_terms_versions in the
// migrations; `npm run check:auth` compares all three. Bump it when the Terms change; each user's next sign-in records the new version.
const TERMS = { version: '0.1' };

// Contact consent: a separate box, unticked, stored verbatim with its version. Change the text, bump the version.
const CONSENT_DEFAULT_TICKED = false;
const CONSENT = {
  version: '2026-11-30.2',
  text: 'I agree that Lanai may email me about my scenarios and related home-buying services. Consent is not required '
    + 'to see my report or to buy anything, and it is not a condition of using Lanai. I can withdraw it at any time. '
    + 'This does not cover calls or text messages; Lanai will ask separately, with my number, before using those.',
};

// Lowercase one-per-line list; '#' starts a comment.
function parseBlocked(text) {
  const out = [];
  for (const raw of String(text).split('\n')) {
    const line = raw.replace(/#.*/, '').trim().toLowerCase();
    if (line && !out.includes(line)) out.push(line);
  }
  return out;
}

// True when the address is malformed (fail closed) or its domain, or a parent domain, is listed.
function isBlocked(email, blocked) {
  if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+$/.test(email)) return true;
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(domain)) return true;
  return blocked.some((d) => domain === d || domain.endsWith(`.${d}`));
}

// Mirrors auth/hook.sql: email present, provider says verified (boolean true only), domain not listed.
function checkSignIn({ email, emailVerified } = {}, blocked) {
  if (!email) return { ok: false, reason: 'missing-email' };
  if (emailVerified !== true) return { ok: false, reason: 'unverified-email' };
  if (isBlocked(email, blocked)) return { ok: false, reason: 'blocked-domain' };
  return { ok: true };
}

// ponytail: this is a UX gate, not a security boundary. The engine is public JS, so a developer can compute the full
// report without a session. Upgrade path: render `explain` and the full lines in a Supabase edge function that checks
// the session, once the counts show it matters.
function viewFor(session) {
  return session && session.user ? 'full' : 'teaser';
}

const MONTHLY_NAMES = {
  principalInterest: 'Principal & interest', propertyTax: 'Property tax', insurance: 'Home insurance', hoa: 'HOA / condo fee',
  flood: 'Flood insurance', specialAssessmentCushion: 'Special-assessment cushion', pmi: 'PMI',
};
const CLOSING_NAMES = {
  noteDocStamps: 'Doc stamps on the note', intangibleTax: 'Intangible tax on the mortgage', lenderTitle: "Lender's title policy",
  ownerTitle: "Owner's title policy", otherFees: 'Other closing fees',
};

// What anyone may see: totals, one headline, the three biggest monthly lines, and the NAMES of every other line.
// titles maps a rule id to its title (for the property-tax savings lines). Hidden lines carry no value.
function teaser(r, titles = {}) {
  const monthly = Object.entries(MONTHLY_NAMES).map(([k, name]) => ({ name, amount: r.monthly[k] || 0 }));
  const ranked = monthly.filter((l) => l.amount > 0).sort((a, b) => b.amount - a.amount);
  const topLines = ranked.slice(0, 3);
  const shown = new Set(topLines.map((l) => l.name));
  const hiddenLines = [
    ...monthly.filter((l) => !shown.has(l.name)).map((l) => l.name),
    'Property tax, first full year',
    ...(r.propertyTax.lines || []).map((l) => `Less: ${titles[l.id] || 'exemption'}`),
    'Down payment',
    ...Object.entries(CLOSING_NAMES).filter(([k]) => r.closing[k] > 0).map(([, name]) => name),
    'Doc stamps on the deed (seller)',
  ];
  const total = r.monthly.total;
  const pct = total > 0 ? Math.round((1 - r.monthly.principalInterest / total) * 100) : 0;
  return {
    monthlyTotal: total,
    cashToClose: r.cashToClose,
    headline: `${pct}% of your monthly payment is not your loan.`,
    explanation: `Principal and interest is ${100 - pct}% of the total; the rest is property tax, insurance, fees and PMI, `
      + 'which change with the county, the rules in force on your closing date and what you enter.',
    topLines,
    hiddenLines,
  };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

function teaserHtml(t, money) {
  return `<table><tr class="total"><td>Monthly total</td><td>${esc(money(t.monthlyTotal))}</td></tr>`
    + `<tr class="total"><td>Cash to close</td><td>${esc(money(t.cashToClose))}</td></tr></table>`
    + `<p><strong>${esc(t.headline)}</strong> ${esc(t.explanation)}</p>`
    + `<h3>Three biggest monthly lines</h3><table>${t.topLines.map((l) => `<tr><td>${esc(l.name)}</td><td>${esc(money(l.amount))}</td></tr>`).join('')}</table>`
    + `<h3>Also in the full report</h3><ul class="locked">${t.hiddenLines.map((n) => `<li>${esc(n)} <span class="blur" aria-hidden="true">$0,000</span></li>`).join('')}</ul>`;
}

// Argument object for the lanai_record_consent() database function. Null unless the box is truly ticked.
// The database looks the text up by version (lanai_consent_texts) and fills in IP, user agent and time; the browser sends none of them.
function consentPayload(ticked) {
  if (ticked !== true) return null;
  return { p_version: CONSENT.version, p_granted: true };
}

// Argument object for lanai_record_terms_acceptance(), or null when the user's latest recorded version is already current.
function termsPayload(acceptedVersion) {
  return acceptedVersion === TERMS.version ? null : { p_version: TERMS.version };
}

// Withdrawal is a new, append-only row with granted = false, under the same version.
function withdrawPayload() {
  return { p_version: CONSENT.version, p_granted: false };
}

// env: { SUPABASE_URL, SUPABASE_ANON_KEY, LANAI_PROVIDERS? }. Null (gate stays teaser-only) unless both are set.
function gateConfig(env) {
  if (!env || !env.SUPABASE_ANON_KEY || !/^https:\/\/[^/\s]+/.test(env.SUPABASE_URL || '')) return null;
  const known = PROVIDERS.map((p) => p.id);
  const asked = env.LANAI_PROVIDERS ? String(env.LANAI_PROVIDERS).split(',').map((s) => s.trim()) : known;
  return { url: env.SUPABASE_URL, anonKey: env.SUPABASE_ANON_KEY, providers: known.filter((id) => asked.includes(id)) };
}

const api = { PROVIDERS, REASONS, TERMS_NOTICE, TERMS, termsPayload, CONSENT, CONSENT_DEFAULT_TICKED, parseBlocked, isBlocked, checkSignIn, viewFor, teaser, teaserHtml, consentPayload, withdrawPayload, gateConfig };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.FLGate = api;
}
