#!/usr/bin/env node
// Renders legal/terms.md and legal/privacy.md to static pages: apps/florida-calculator/{terms,privacy}/index.html.
// Stdlib only. Handles the subset the two files use: headings, paragraphs, bullet lists, tables, **bold**, [links].
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const APP = 'apps/florida-calculator';
export const DOCS = [
  { route: '/terms', md: 'legal/terms.md', title: 'Terms of Use' },
  { route: '/privacy', md: 'legal/privacy.md', title: 'Privacy Notice' },
];

// Shared by every page. check-legal.mjs requires these exact strings (whitespace-normalised) on each page.
export const FOOTER = '<footer><p>Estimates, not advice: every figure is an estimate for your own planning, not financial, tax or legal advice.</p>'
  + '<p><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p></footer>';
export const BANNER = '<aside class="draft-banner" role="note"><strong>DRAFT — needs attorney sign-off.</strong> The Terms and Privacy Notice are drafts until a Florida attorney reviews them.</aside>';
export const STYLE = `<style>
  :root { color-scheme: light dark; --fg: #1a1a1a; --bg: #fafafa; --muted: #666; --line: #ddd; --accent: #0b6e6e; --warn: #8a5a00; }
  @media (prefers-color-scheme: dark) { :root { --fg: #eee; --bg: #121212; --muted: #aaa; --line: #333; --accent: #4fc3c3; --warn: #e0b050; } }
  body { margin: 0; font: 16px/1.5 system-ui, sans-serif; color: var(--fg); background: var(--bg); }
  main, footer { max-width: 760px; margin: 0 auto; padding: 1rem; }
  .draft-banner { border-left: 4px solid var(--warn); padding: .5rem .75rem; margin: 0; color: var(--warn); position: sticky; top: 0; background: var(--bg); }
  footer { border-top: 1px solid var(--line); color: var(--muted); font-size: .9rem; }
  a { color: var(--accent); }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: .3rem .5rem; border-bottom: 1px solid var(--line); vertical-align: top; }
  mark.ph { background: none; color: var(--warn); font-weight: 600; }
  .meta { color: var(--muted); }
</style>`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function route(href) {
  const hit = DOCS.find((d) => path.basename(d.md) === href);
  return hit ? hit.route : href;
}

function inline(text) {
  // Order matters: pull links out first so [placeholders] and ** inside them are not re-processed.
  const links = [];
  if (text.includes('\u0000')) throw new Error('NUL in Markdown');
  let s = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    if (!/^(https?:\/\/|mailto:|\/|[\w.-]+\.md$)/.test(href)) throw new Error(`unsupported link target: ${href}`);
    links.push(`<a href="${esc(route(href))}">${esc(label)}</a>`);
    return `\u0000${links.length - 1}\u0000`;
  });
  s = esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]/g, '<mark class="ph">[$1]</mark>');
  // oxlint-disable-next-line no-control-regex -- NUL is the link placeholder delimiter set above
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => links[Number(i)]);
}

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^(#{4,}|\s+[-*] |\d+[.)] |>|\* |```)/.test(line) || /^#{1,3}(?![# ])/.test(line)) throw new Error(`unsupported Markdown (outside the pinned subset): ${line}`);
    const h = /^(#{1,3}) (.*)$/.exec(line);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (line.startsWith('|') && /^\|[\s:|-]+\|$/.test(lines[i + 1] || '')) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(cells(lines[i++]));
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>`
        + rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table>');
      continue;
    }
    if (line.startsWith('- ')) {
      const items = [];
      while (i < lines.length && lines[i].startsWith('- ')) {
        let item = lines[i++].slice(2);
        while (i < lines.length && /^ {2,}\S/.test(lines[i])) {
          if (/^\s+([-*]|\d+[.)]) /.test(lines[i])) throw new Error(`unsupported nested list: ${lines[i]}`);
          item += ' ' + lines[i++].trim();
        }
        items.push(item);
      }
      out.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
      continue;
    }
    let para = line.trim();
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#|- |\|)/.test(lines[i])) para += ' ' + lines[i++].trim();
    out.push(`<p>${inline(para)}</p>`);
  }
  return out.join('\n');
}

export function parseMeta(md) {
  const m = /^Version (\S+) \((?:(DRAFT),\s*)?(\d{4}-\d{2}-\d{2})\)/m.exec(md);
  if (!m) throw new Error('no "Version X (DRAFT, YYYY-MM-DD)" line');
  return { version: m[1], draft: Boolean(m[2]), date: m[3] };
}

// A draft banner is required while a document is marked DRAFT or its version is 0.x.
export const isDraft = (meta) => meta.draft || meta.version.startsWith('0.');

export function pages(root = ROOT) {
  return DOCS.map((d) => {
    const md = fs.readFileSync(path.join(root, d.md), 'utf8');
    const meta = parseMeta(md);
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lanai ${d.title}</title>
<!-- Generated from ${d.md} by scripts/render-legal.mjs. Do not edit; run npm run build:legal. -->
${STYLE}
</head>
<body>
${isDraft(meta) ? BANNER + '\n' : ''}<main>
<p class="meta" data-version="${esc(meta.version)}" data-date="${meta.date}">Version ${esc(meta.version)}${meta.draft ? ' (DRAFT)' : ''} · ${meta.date}</p>
${renderMarkdown(md)}
</main>
${FOOTER}
</body>
</html>
`;
    return { ...d, meta, html, out: path.join(root, APP, d.route, 'index.html') };
  });
}

export function build(root = ROOT) {
  for (const p of pages(root)) {
    fs.mkdirSync(path.dirname(p.out), { recursive: true });
    fs.writeFileSync(p.out, p.html);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build();
  console.log('rendered', DOCS.map((d) => d.route).join(', '));
}
