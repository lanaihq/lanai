#!/usr/bin/env node
// check:site (intent 08). Static checks on apps/site: structure and accessibility basics, internal links resolve,
// the calculator link, one primary CTA and ENGAGEMENT.md (ENG-2, ENG-8), no scripts or third-party loads (no trackers), pricing marked (hypothesis).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CALCULATOR = 'https://calculator.florida.lanai.homes';
const SITE = 'apps/site';
// The brand lines live in docs/messaging.md; the page must say them as written.
export const line = (md, label) => {
  const v = new RegExp(`^- \\*\\*${label}:\\*\\* \`([^\`]+)\``, 'm').exec(md)?.[1];
  if (!v) throw new Error(`docs/messaging.md is missing the line: - **${label}:** \`…\``);
  return v;
};
const MD = fs.readFileSync(path.join(ROOT, 'docs/messaging.md'), 'utf8');
export const MESSAGING = { tagline: line(MD, 'Tagline'), headline: line(MD, 'Headline'), market: line(MD, 'Market') };

const count = (html, re) => (html.match(re) || []).length;
// Repeat until nothing changes, so a removal cannot join the halves of a new comment or tag.
const noComments = (html) => { let prev; do { prev = html; html = html.replace(/<!--[\s\S]*?(?:-->|$)/g, ''); } while (html !== prev); return html; };
const strip = (html) => { let prev; do { prev = html; html = html.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/<style[\s\S]*?<\/style>/gi, ''); } while (html !== prev); return html; };
const untag = (text) => { let prev; do { prev = text; text = text.replace(/<[^>]*>/g, ''); } while (text !== prev); return text; };

// R8 (spec 10): the first question, pinned. A plain GET form to the calculator, so the page stays script-free;
// Step 1 of intent 27: a tapped price goes as q1, a typed one as price; the label has text; no step attribute (step
// counts from min, so min="1" step="1000" would make 500000 invalid). Change the form here and in index.html together.
export const ASK = `<form method="get" action="${CALCULATOR}/" class="ask">\n  <fieldset class="step" data-step="q1">\n    <legend>What is the home's price?</legend>\n    <button name="q1" value="300000">$300k</button>\n    <button name="q1" value="400000">$400k</button>\n    <button name="q1" value="500000">$500k</button>\n    <button name="q1" value="750000">$750k</button>\n    <button name="q1" value="1000000">$1M</button>\n    <label>Type a price <input type="number" name="price" min="1" inputmode="numeric" placeholder="500000"></label>\n    <button type="submit" class="cta" data-cta="primary">See what it costs</button>\n  </fieldset>\n</form>`;

// html: the page source. exists(urlPath): does the site serve that internal path. Returns a list of problems.
export function problems(html, exists, vercel, engagement) {
  const bad = [];
  const doc = strip(html);
  if (!/^<!doctype html>/i.test(html.trim())) bad.push('missing <!doctype html>');
  if (!/<html[^>]*\slang="[a-z]{2}/i.test(doc)) bad.push('<html> needs a lang attribute');
  if (!/<meta[^>]*name="viewport"/i.test(doc)) bad.push('missing viewport meta');
  if (!/<title>[^<\s][^<]*<\/title>/i.test(doc)) bad.push('missing <title>');
  if (!/<meta[^>]*name="description"[^>]*content="[^"]{20,}/i.test(doc)) bad.push('missing meta description');
  if (count(doc, /<h1[\s>]/gi) !== 1) bad.push(`need exactly one <h1>, found ${count(doc, /<h1[\s>]/gi)}`);
  if (count(doc, /<main[\s>]/gi) !== 1) bad.push('need exactly one <main>');
  if (count(doc, /<footer[\s>]/gi) !== 1) bad.push('need exactly one <footer>');
  const levels = [...doc.matchAll(/<h([1-6])[\s>]/gi)].map((m) => Number(m[1]));
  levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) bad.push(`heading level jumps from h${levels[i - 1]} to h${l}`); });
  for (const m of doc.matchAll(/<img\b[^>]*>/gi)) if (!/\salt="/.test(m[0])) bad.push(`<img> without alt: ${m[0].slice(0, 60)}`);

  // No trackers: no scripts, frames, third-party stylesheets, images, fonts or beacons.
  if (/<script\b/i.test(doc)) bad.push('page must not load or run scripts (no trackers)');
  if (/<(iframe|embed|object)\b/i.test(doc)) bad.push('page must not embed frames or objects');
  if (/<link\b(?![^>]*\brel="(?:canonical|icon)")[^>]*\bhref="(?:https?:)?\/\//i.test(doc) || /<(img|source|video|audio)\b[^>]*\b(?:src|srcset)="(?:https?:)?\/\//i.test(doc)) bad.push('page loads a third-party resource');
  if (/@import|url\(\s*["']?https?:/i.test(noComments(html))) bad.push('stylesheet loads a third-party resource');
  if (/<meta[^>]*http-equiv="refresh"/i.test(doc)) bad.push('meta refresh is not allowed');

  // Links: named, internal ones resolve, the calculator CTA is present.
  const links = [...doc.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ attrs: m[1], text: untag(m[2]).trim(), href: /\shref="([^"]*)"/.exec(m[1])?.[1] }));
  for (const l of links) {
    if (!l.href) { bad.push('link without href'); continue; }
    if (!l.text) bad.push(`link with no text: ${l.href}`);
    if (l.href.startsWith('/') && !exists(l.href.split(/[?#]/)[0])) bad.push(`internal link does not resolve: ${l.href}`);
    if (/^(?:https?:)?\/\/(?!(?:calculator\.florida\.lanai\.homes(?:[/?#]|$)|github\.com\/))/.test(l.href)) bad.push(`unexpected external link: ${l.href}`);
    if (l.href.startsWith('http:')) bad.push(`link is not https: ${l.href}`);
  }
  if (!links.some((l) => l.href === CALCULATOR || l.href === `${CALCULATOR}/`)) bad.push(`missing the link to ${CALCULATOR}`);
  const main = doc.slice(doc.indexOf('<main'), doc.indexOf('</main>'));
  // ENG-2 (interlace ENGAGEMENT_PHILOSOPHY.md): one primary CTA per view. Here it is the R8 form's button (pinned in ASK),
  // so the page leads with the price question and every other action is secondary.
  if (count(doc, /data-cta="primary"/g) !== 1) bad.push(`need exactly one data-cta="primary", found ${count(doc, /data-cta="primary"/g)}`);
  if (!main.includes(ASK)) bad.push('<main> must ask the first question with the pinned R8 form (spec 10)');
  for (const p of ['/terms', '/privacy']) if (!links.some((l) => l.href === p && /<footer[\s>][\s\S]*<\/footer>/i.test(doc) && doc.slice(doc.indexOf('<footer')).includes(`href="${p}"`))) bad.push(`footer must link to ${p}`);
  if (!/Estimates, not advice/.test(doc.slice(doc.indexOf('<footer')))) bad.push('footer is missing the "Estimates, not advice" disclaimer');

  // Consistent copy: title, headline and description say the lines in docs/messaging.md.
  const title = /<title>([^<]*)<\/title>/i.exec(doc)?.[1].trim();
  const h1 = untag(/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(doc)?.[1] ?? '').trim();
  const desc = /<meta[^>]*name="description"[^>]*content="([^"]*)"/i.exec(doc)?.[1] ?? '';
  if (title !== MESSAGING.tagline) bad.push(`<title> must be the tagline in docs/messaging.md: "${MESSAGING.tagline}"`);
  if (h1 !== MESSAGING.headline) bad.push(`<h1> must be the headline in docs/messaging.md: "${MESSAGING.headline}"`);
  if (!desc.includes(MESSAGING.market)) bad.push(`meta description must name the market: "${MESSAGING.market}"`);
  const promise = MESSAGING.tagline.split(' — ')[1];
  if (!desc.includes(promise)) bad.push(`meta description must say the tagline's promise: "${promise}"`);

  // Honest copy: no invented numbers, testimonials or unmarked pricing.
  const text = doc.replace(/<[^>]*>/g, ' ');
  if (/\b(testimonial|trusted by|as seen|\d[\d,]{2,}\+?\s*(users|customers|homeowners|buyers|downloads))\b/i.test(text)) bad.push('looks like an invented stat or testimonial');
  // ponytail: a pinned ASK price label ($300k…) is a choice, not pricing; the same label elsewhere is exempt too.
  for (const m of text.matchAll(/\$\s?\d[^\n]{0,80}/g)) if (!/\(hypothesis\)/i.test(m[0]) && !ASK.includes(`>${m[0].trim()}<`)) bad.push(`price without "(hypothesis)": ${m[0].slice(0, 40)}`);
  bad.push(...headerProblems(vercel));
  // ENG-2, ENG-8: the app declares its activation event and primary CTA in apps/site/ENGAGEMENT.md.
  if (!engagement) bad.push('apps/site/ENGAGEMENT.md is missing');
  else for (const label of ['Activation event', 'Primary CTA']) if (!new RegExp(`^- \\*\\*${label}:\\*\\* \\S`, 'm').test(engagement)) bad.push(`ENGAGEMENT.md must declare - **${label}:** …`);
  return bad;
}

// The site CSP must let the R8 form submit to the calculator.
function headerProblems(vercel) {
  const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
  // ponytail: pinned as the last directive, like the R8 form; a look-alike host or a dropped origin both fail.
  return csp.endsWith(`; form-action 'self' ${CALCULATOR}`) ? [] : [`the CSP must end with form-action 'self' ${CALCULATOR}`];
}

export function load(root = ROOT) {
  const site = path.join(root, SITE);
  const read = (f) => fs.readFileSync(path.join(site, f), 'utf8');
  const html = read('index.html');
  const exists = (p) => { const f = path.join(site, p); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))); };
  const vercel = JSON.parse(read('vercel.json'));
  const engagement = fs.existsSync(path.join(site, 'ENGAGEMENT.md')) ? read('ENGAGEMENT.md') : '';
  return { html, exists, vercel, engagement };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { html, exists, vercel, engagement } = load();
  const bad = problems(html, exists, vercel, engagement);
  if (bad.length) { console.error('check:site failed\n- ' + bad.join('\n- ')); process.exit(1); }
  console.log('check:site ok');
}
