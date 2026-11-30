#!/usr/bin/env node
// check:legal. Exits non-zero when the legal pages drift from their source or from the code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { ROOT, APP, FOOTER, BANNER, pages, isDraft } from './render-legal.mjs';

const norm = (s) => s.replace(/\s+/g, ' ').trim();
const read = (root, f) => fs.readFileSync(path.join(root, f), 'utf8');

function htmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'test' ? [] : htmlFiles(p);
    return e.name.endsWith('.html') ? [p] : [];
  });
}

export function runChecks(root = ROOT) {
  const errors = [];
  const rel = (p) => path.relative(root, p);
  const ps = pages(root);

  // 1. Pages exist and match the Markdown (version, date, body).
  for (const p of ps) {
    if (!fs.existsSync(p.out)) { errors.push(`${p.route}: page missing (${rel(p.out)}); run npm run build:legal`); continue; }
    const html = fs.readFileSync(p.out, 'utf8');
    const v = /data-version="([^"]*)" data-date="([^"]*)"/.exec(html);
    if (!v || v[1] !== p.meta.version || v[2] !== p.meta.date) errors.push(`${p.route}: version/date in the page differ from ${p.md} (stale)`);
    else if (html !== p.html) errors.push(`${p.route}: page is stale against ${p.md}; run npm run build:legal`);
  }

  // 2. Every page has the footer; 3. the draft banner is present exactly while a document is a draft.
  const draft = ps.some((p) => isDraft(p.meta));
  const all = htmlFiles(path.join(root, 'apps'));
  if (!all.length) errors.push('no pages found under apps/');
  for (const f of all) {
    const html = norm(fs.readFileSync(f, 'utf8'));
    if (!html.includes(norm(FOOTER))) errors.push(`${rel(f)}: footer with Terms, Privacy and the "Estimates, not advice" disclaimer is missing or changed`);
    const has = html.includes(norm(BANNER));
    if (draft && !has) errors.push(`${rel(f)}: DRAFT banner missing while a legal document is a draft (version 0.x)`);
    if (!draft && has) errors.push(`${rel(f)}: DRAFT banner still shown but no legal document is a draft`);
  }

  // 4. Providers named in the Terms and Privacy Notice equal the providers in code (PROVIDERS in apps/florida-calculator/gate.js).
  // Providers in code: PROVIDERS in apps/florida-calculator/gate.js (the sign-in step). Loaded fresh so edits show.
  const gatePath = path.join(root, APP, 'gate.js');
  const require = createRequire(import.meta.url);
  delete require.cache[gatePath];
  const gateMod = { exports: require(gatePath) };
  const prov = {
    enabled: gateMod.exports.PROVIDERS.map((p) => ({ name: p.label })),
    excluded: ['Apple', 'GitHub', 'X'].map((name) => ({ name })),
  };
  const mentions = (text, name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text);
  const terms = read(root, 'legal/terms.md');
  const privacy = read(root, 'legal/privacy.md');
  for (const [label, text] of [['Terms', terms], ['Privacy Notice', privacy]]) {
    for (const p of prov.enabled) if (!mentions(text, p.name)) errors.push(`${label}: sign-in provider ${p.name} is enabled in code but not named`);
  }
  for (const p of prov.excluded) {
    if (mentions(terms, p.name)) errors.push(`Terms: names excluded provider ${p.name}`);
    for (const sentence of privacy.split(/(?<=\.)\s+/)) {
      if (mentions(sentence, p.name) && !/do not offer|not offer/i.test(sentence)) errors.push(`Privacy Notice: names excluded provider ${p.name} outside a "we do not offer" sentence`);
    }
  }
  // The list in the Terms (section 5) must be exactly the enabled providers.
  const want = prov.enabled.map((p) => p.name);
  const lists = [
    ['Terms', /third-party account \(([^)]*)\)/.exec(terms)],
    ['Privacy Notice', /sign in with ([^,]+(?:, [^,]+)*? or \w+),/.exec(privacy)],
  ];
  for (const [label, m] of lists) {
    const named = m ? m[1].split(/,\s*|\s+or\s+/).map((s) => s.trim()).filter(Boolean) : [];
    if (named.length !== want.length || want.some((n) => !named.includes(n))) {
      errors.push(`${label}: provider list (${named.join(', ') || 'not found'}) differs from code (${want.join(', ')})`);
    }
  }
  for (const p of prov.excluded) {
    if (mentions(privacy, p.name) && !privacy.split(/(?<=\.)\s+/).some((x) => mentions(x, p.name) && /do not offer/i.test(x))) {
      errors.push(`Privacy Notice: excluded provider ${p.name} must be named only as "we do not offer"`);
    }
  }
  // Consent behaviour: email-only until a phone number is collected (CONSENT.text in gate.js); records outlive the account.
  if (/does not cover calls or text/i.test(gateMod.exports.CONSENT.text)) {
    if (/"STOP"|calls or\s+texts only if/i.test(terms + privacy)) errors.push('Terms/Privacy describe call or text consent, but consent in code is email-only');
  }
  if (!/outlive/i.test(privacy)) errors.push('Privacy Notice must say consent records outlive account deletion (consents table has no cascade)');
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errs = runChecks();
  if (errs.length) { console.error('check:legal failed\n- ' + errs.join('\n- ')); process.exit(1); }
  console.log('check:legal ok');
}
