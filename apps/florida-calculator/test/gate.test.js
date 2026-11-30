// Report gate: sign-in rules, teaser vs full view, consent record. Written before gate.js (intent 05, R1-R5).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const c = require('../calc.js');
const g = require('../gate.js');

const ROOT = path.join(__dirname, '..', '..', '..');
const LIST = fs.readFileSync(path.join(ROOT, 'auth', 'blocked-domains.txt'), 'utf8');
const BLOCKED = g.parseBlocked(LIST);

test('blocked list parses: lowercase, no comments, no duplicates', () => {
  assert.ok(BLOCKED.length >= 30);
  assert.equal(new Set(BLOCKED).size, BLOCKED.length);
  for (const d of BLOCKED) assert.match(d, /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/, d);
});

test('isBlocked refuses relay addresses, including subdomains and case', () => {
  for (const e of ['x@privaterelay.appleid.com', 'X@PrivateRelay.AppleID.com', 'a@duck.com', 'a@mozmail.com',
    'a.b@simplelogin.com', 'a@sub.simplelogin.com', 'a@mailinator.com']) assert.equal(g.isBlocked(e, BLOCKED), true, e);
});

test('isBlocked lets ordinary and look-alike domains through', () => {
  for (const e of ['a@gmail.com', 'a@outlook.com', 'a@company.co', 'a@notduck.com', 'a@xprivaterelay.appleid.com', 'a@duck.com.example.org'])
    assert.equal(g.isBlocked(e, BLOCKED), false, e);
});

test('isBlocked fails closed on malformed addresses', () => {
  for (const e of ['', null, undefined, 'nope', 'a@', '@duck.com', 'a@b@gmail.com', 'a b@gmail.com', 42])
    assert.equal(g.isBlocked(e, BLOCKED), true, String(e));
});

test('checkSignIn: verified ordinary email passes', () => {
  assert.deepEqual(g.checkSignIn({ email: 'a@gmail.com', emailVerified: true }, BLOCKED), { ok: true });
});

test('checkSignIn refuses relay, unverified and missing email, each with its own reason', () => {
  assert.deepEqual(g.checkSignIn({ email: 'a@privaterelay.appleid.com', emailVerified: true }, BLOCKED), { ok: false, reason: 'blocked-domain' });
  assert.deepEqual(g.checkSignIn({ email: 'a@gmail.com', emailVerified: false }, BLOCKED), { ok: false, reason: 'unverified-email' });
  assert.deepEqual(g.checkSignIn({ email: 'a@gmail.com' }, BLOCKED), { ok: false, reason: 'unverified-email' });
  assert.deepEqual(g.checkSignIn({ emailVerified: true }, BLOCKED), { ok: false, reason: 'missing-email' });
  assert.equal(g.checkSignIn({ email: 'a@gmail.com', emailVerified: 'true' }, BLOCKED).ok, false, 'only boolean true counts');
});

test('every reason has a message the visitor can act on', () => {
  for (const r of ['blocked-domain', 'unverified-email', 'missing-email', 'refused']) assert.match(g.REASONS[r], /another/i);
});

test('providers: Google, Facebook, Microsoft, LinkedIn only', () => {
  assert.deepEqual(g.PROVIDERS.map((p) => p.id), ['google', 'facebook', 'azure', 'linkedin_oidc']);
  assert.deepEqual(g.PROVIDERS.map((p) => p.label), ['Google', 'Facebook', 'Microsoft', 'LinkedIn']);
  assert.ok(!/apple|github|twitter|\bx\b/i.test(JSON.stringify(g.PROVIDERS)));
});

test('viewFor: no session is the teaser, a session with a user is the full report', () => {
  assert.equal(g.viewFor(null), 'teaser');
  assert.equal(g.viewFor(undefined), 'teaser');
  assert.equal(g.viewFor({}), 'teaser');
  assert.equal(g.viewFor({ user: null }), 'teaser');
  assert.equal(g.viewFor({ user: { id: 'u1' } }), 'full');
});

const RULES = { rules: [] };
test.before(async () => { Object.assign(RULES, await c.loadRules('2026-06-01')); });

const INPUT = {
  price: 500000, down: 20, downIsPercent: true, rate: 7, term: 30, pmiRate: 0.5, county: 'miami-dade', millage: 18.5,
  singleFamily: true, closingDate: '2026-06-01', homestead: true, exemptions: { widow: true }, hoa: 612, insurance: 410,
  flood: 133, cushion: 71, otherFees: 977,
};
const money = (x) => `$${x.toFixed(2)}`;
const titles = () => Object.fromEntries(RULES.rules.map((r) => [r.id, r.title]));

test('teaser holds the totals and three lines, and no value of any other line', () => {
  const r = c.calculate(INPUT, RULES.rules);
  const t = g.teaser(r, titles());
  assert.equal(t.monthlyTotal, r.monthly.total);
  assert.equal(t.cashToClose, r.cashToClose);
  assert.equal(t.topLines.length, 3);
  const free = new Set([t.monthlyTotal, t.cashToClose, ...t.topLines.map((l) => l.amount)]);
  const all = [...Object.entries(r.monthly).filter(([k]) => k !== 'total').map(([, v]) => v),
    ...Object.values(r.closing), r.down, r.propertyTax.annual, r.propertyTax.gross, r.propertyTax.paidInNovember,
    ...r.propertyTax.lines.map((l) => l.savings), ...Object.values(r.sellerCustomary)];
  const hidden = all.filter((v) => v > 0 && !free.has(v));
  assert.ok(hidden.length >= 5, 'the fixture must have hidden lines to check');
  const json = JSON.stringify(t);
  for (const v of hidden) assert.ok(!json.includes(String(v)), `leaked ${v}`);
  assert.ok(t.hiddenLines.length >= 5 && t.hiddenLines.every((l) => typeof l === 'string'), 'hidden lines are names only');
});

test('teaser top lines are the biggest monthly lines, descending', () => {
  const r = c.calculate(INPUT, RULES.rules);
  const t = g.teaser(r, titles());
  const sorted = Object.entries(r.monthly).filter(([k]) => k !== 'total').sort((a, b) => b[1] - a[1]).slice(0, 3);
  assert.deepEqual(t.topLines.map((l) => l.amount), sorted.map(([, v]) => v));
});

test('teaser headline and explanation come from the real inputs', () => {
  const r = c.calculate(INPUT, RULES.rules);
  const t = g.teaser(r, titles());
  const pct = Math.round((1 - r.monthly.principalInterest / r.monthly.total) * 100);
  assert.match(t.headline, new RegExp(`${pct}%`));
  assert.match(t.headline, /not your loan/);
  assert.ok(t.explanation.length > 20);
});

test('teaserHtml escapes names and carries no links, hooks or hidden values', () => {
  const r = c.calculate(INPUT, RULES.rules);
  const t = g.teaser(r, titles());
  const html = g.teaserHtml(t, money);
  assert.ok(html.includes(money(t.monthlyTotal)) && html.includes(money(t.cashToClose)));
  assert.ok(!/data-line|href=/.test(html));
  const evil = g.teaserHtml({ ...t, hiddenLines: ['<img src=x>'] }, money);
  assert.ok(!evil.includes('<img'));
});

test('consent defaults to unticked and is its own thing, apart from accepting the Terms', () => {
  assert.equal(g.CONSENT_DEFAULT_TICKED, false);
  assert.ok(g.CONSENT.version && g.CONSENT.text.length > 80);
  assert.match(g.CONSENT.text, /not a condition|not required/i, 'says consent is not a condition of the report');
  assert.ok(!/automated call|text message at/i.test(g.CONSENT.text.replace(/This does not cover[^.]*\./, '')), 'covers email only until a phone number is collected');
  assert.ok(!/(automated|text message at)/i.test(g.CONSENT.text), 'email only until a phone number is collected');
  assert.match(g.TERMS_NOTICE, /Terms/);
  assert.notEqual(g.TERMS_NOTICE, g.CONSENT.text);
  assert.ok(!/call|text message|email/i.test(g.TERMS_NOTICE), 'signing in is not contact consent');
});

test('consentPayload refuses an unticked box and sends the version only (the database holds the text)', () => {
  assert.equal(g.consentPayload(false), null);
  assert.equal(g.consentPayload(undefined), null);
  assert.equal(g.consentPayload('true'), null, 'only boolean true counts');
  assert.deepEqual(g.consentPayload(true), { p_version: g.CONSENT.version, p_granted: true });
});

test('withdrawPayload is an append-only granted=false record', () => {
  assert.deepEqual(g.withdrawPayload(), { p_version: g.CONSENT.version, p_granted: false });
});

test('gateConfig reads env vars and degrades to null when they are unset', () => {
  assert.equal(g.gateConfig(undefined), null);
  assert.equal(g.gateConfig({}), null);
  assert.equal(g.gateConfig({ SUPABASE_URL: 'https://x.supabase.co' }), null);
  assert.equal(g.gateConfig({ SUPABASE_URL: 'http://evil.example', SUPABASE_ANON_KEY: 'k' }), null, 'https only');
  assert.deepEqual(g.gateConfig({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k' }),
    { url: 'https://x.supabase.co', anonKey: 'k', providers: g.PROVIDERS.map((p) => p.id) });
  assert.deepEqual(g.gateConfig({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k', LANAI_PROVIDERS: 'google, apple ,azure' }).providers,
    ['google', 'azure'], 'only known providers, Apple dropped');
});

// Accepted Terms version (intent 08, part A): the Privacy Notice promises we record it. The gate records it on the first
// sign-in and again whenever legal/terms.md changes version.
test('TERMS.version is the version in legal/terms.md', () => {
  const md = fs.readFileSync(path.join(ROOT, 'legal', 'terms.md'), 'utf8');
  assert.equal(g.TERMS.version, /^Version (\S+) \(/m.exec(md)[1]);
});

test('termsPayload: nothing to send when the latest accepted version is current, else the version only', () => {
  assert.deepEqual(g.termsPayload(null), { p_version: g.TERMS.version }, 'first sign-in');
  assert.deepEqual(g.termsPayload(undefined), { p_version: g.TERMS.version });
  assert.deepEqual(g.termsPayload('0.0-old'), { p_version: g.TERMS.version }, 'version changed');
  assert.equal(g.termsPayload(g.TERMS.version), null, 'already recorded');
});
