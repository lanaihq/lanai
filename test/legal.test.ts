// Terms and Privacy pages: rendered from legal/*.md, linked from every page, and consistent with the code.
import os from 'node:os';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
let L;
const load = async () => (L ||= await import('../scripts/render-legal.ts'));
let C;
const check = async () => (C ||= await import('../scripts/check-legal.ts'));

test('markdown converter: the subset the legal files use', async () => {
  const { renderMarkdown } = await load();
  const html = renderMarkdown([
    '# Title', '', 'A **bold** <b>x</b> [link](https://e.com/a?b=1&c=2) and [Terms](terms.md).', '',
    '## Sub', '', '- one', '  continued', '- two', '', '| A | B |', '| --- | --- |', '| 1 | 2 |', '',
    'Placeholder [legal@lanai.homes] stays.',
  ].join('\n'));
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/, 'raw HTML is escaped');
  assert.match(html, /<a href="https:\/\/e\.com\/a\?b=1&amp;c=2">link<\/a>/);
  assert.match(html, /<a href="\/terms">Terms<\/a>/, 'sibling .md links point at the page routes');
  assert.match(html, /<li>one continued<\/li>/);
  assert.match(html, /<table>[\s\S]*<th>A<\/th>[\s\S]*<td>2<\/td>/);
  assert.match(html, /<mark class="ph">\[legal@lanai\.homes\]<\/mark>/);
});

test('metadata is read from the "Version" line', async () => {
  const { parseMeta } = await load();
  assert.deepEqual(parseMeta('# T\n\nVersion 0.1 (DRAFT, 2026-11-29). Needs sign-off.'), { version: '0.1', draft: true, date: '2026-11-29' });
  assert.deepEqual(parseMeta('# T\n\nVersion 1.0 (2027-03-01).'), { version: '1.0', draft: false, date: '2027-03-01' });
  assert.throws(() => parseMeta('# T\n\nno version'));
});

test('committed pages are up to date with the Markdown', async () => {
  const { pages } = await load();
  for (const p of pages()) {
    assert.ok(fs.existsSync(p.out), `${p.out} exists`);
    assert.equal(fs.readFileSync(p.out, 'utf8'), p.html, `${p.route} is stale: run npm run build:legal`);
  }
});

test('pages show version, date and the draft banner while the version is 0.x', async () => {
  const { pages } = await load();
  for (const p of pages()) {
    assert.match(p.html, new RegExp(`data-version="${p.meta.version.replace('.', '\\.')}"`));
    assert.ok(p.html.includes(p.meta.date));
    assert.equal(/DRAFT — needs attorney sign-off/.test(p.html), L.isDraft(p.meta), 'banner iff draft (0.x or marked DRAFT)');
  }
});

test('check:legal passes on the repo', async () => {
  const { runChecks } = await check();
  assert.deepEqual(runChecks(ROOT), []);
});

function tree(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'legal-'));
  for (const f of ['legal/terms.md', 'legal/privacy.md', 'apps/florida-calculator/gate.js', 'apps/florida-calculator/index.html']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  return load().then(({ build }) => { build(dir); mutate(dir); return dir; });
}
const edit = (dir, f, fn) => { const p = path.join(dir, f); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };

test('check:legal fails on a stale page, a missing footer, a provider mismatch and a missing banner', async () => {
  const { runChecks } = await check();
  const cases: [string, RegExp, (d: any) => any][] = [
    ['stale', /stale/i, (d) => edit(d, 'legal/terms.md', (t) => t.replace('Version 0.1', 'Version 0.2'))],
    ['footer', /footer/i, (d) => edit(d, 'apps/florida-calculator/index.html', (t) => t.replace(/<footer[\s\S]*<\/footer>/, ''))],
    ['provider', /provider/i, (d) => edit(d, 'apps/florida-calculator/gate.js', (t) => t.replace("label: 'LinkedIn'", "label: 'Okta'"))],
    ['excluded provider named', /excluded provider Apple/i, (d) => edit(d, 'legal/terms.md', (t) => t.replace('(Google,', '(Apple, Google,'))],
    ['privacy provider list', /Privacy Notice: provider list/i, (d) => edit(d, 'legal/privacy.md', (t) => t.replace('Google, Facebook, Microsoft or LinkedIn, the', 'Google, Facebook, Microsoft, GitHub or LinkedIn, the'))],
    ['banner left on after 1.0', /no legal document is a draft/i, (d) => { edit(d, 'legal/terms.md', (t) => t.replace('Version 0.1 (DRAFT, 2026-11-29)', 'Version 1.0 (2027-01-01)')); edit(d, 'legal/privacy.md', (t) => t.replace('Version 0.1 (DRAFT, 2026-11-29)', 'Version 1.0 (2027-01-01)')); load().then(({ build }) => build(d)); }],
    ['text consent', /email-only/i, (d) => edit(d, 'legal/privacy.md', (t) => t.replace('or your account page', '"STOP" to any text, or your account page'))],
    ['banner', /banner/i, (d) => edit(d, 'apps/florida-calculator/index.html', (t) => t.replace(/DRAFT — needs attorney sign-off/g, 'x'))],
  ];
  for (const [name, re, mutate] of cases) {
    const errs = runChecks(await tree(mutate));
    assert.ok(errs.some((e) => re.test(e)), `${name}: ${JSON.stringify(errs)}`);
  }
  assert.deepEqual(runChecks(await tree(() => {})), [], 'an untouched copy is clean once the calculator page carries footer and banner');
});

test('converter refuses Markdown outside the pinned subset and unsafe links', async () => {
  const { renderMarkdown } = await load();
  for (const bad of ['#### h4', '1. one', '> quote', '- a\n  - nested', '[x](javascript:alert(1))']) {
    assert.throws(() => renderMarkdown(bad), undefined, bad);
  }
});
