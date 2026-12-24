// Weekly: hash each rule's `watch` page and compare with rules/watch-hashes.json.
//   changed page -> an issue (`law-watch`, `rule:<id>` for every rule citing it) + a PR that records the new hash.
//   first sight  -> a PR that records the baseline, no issue.
// Quarterly (--manual): one issue listing every rule with no machine-checkable phrase, for a person to check by hand.
// Hashing flags every edit to a page, even a typo fix; see design.md section 3 for the noise ceiling.
// plan(rules, today, fetched) is pure. fetched = { pages: {url: html | {error}}, hashes: {url: {sha256}}, openIssues, openPrs }.
// CLI: node scripts/watch.ts [--dry-run | --manual]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { norm, dedupe, quarterOf, HASH_FILE, fields, runUrl } from './lib.ts';
import { main } from './cli.ts';

export const contentHash = (html) =>
  createHash('sha256').update(norm(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' '))).digest('hex');

const urlKey = (url) => `watch:${createHash('sha1').update(url).digest('hex').slice(0, 10)}`;

// What the fetch step hands to plan(): page text (or an error) by URL, and last run's hashes.
type Fetched = { pages?: Record<string, string | { error: string }>; hashes?: Record<string, { sha256: string; checkedOn: string }>; openIssues?: any[]; openPrs?: any[]; runUrl?: string };

export function plan(rules, today, fetched: Fetched = {}) {
  const old = fetched.hashes || {};
  const byUrl = new Map();
  for (const r of rules) if (r.watch && r.status !== 'failed') byUrl.set(r.watch, [...(byUrl.get(r.watch) || []), r]);
  const next = { ...old };
  const issues = [];
  for (const [url, cited] of byUrl) {
    const page = fetched.pages?.[url];
    if (typeof page !== 'string') continue; // blocked or unreachable pages stay manual (quarterly issue)
    const sha256 = contentHash(page);
    const before = old[url]?.sha256;
    if (before === sha256) continue;
    next[url] = { sha256, checkedOn: today };
    if (!before) continue; // baseline
    const labels = ['law-watch', 'data-refresh', urlKey(url), ...cited.map((r) => `rule:${r.id}`)];
    issues.push({
      kind: 'issue',
      url,
      labels,
      match: ['law-watch', 'data-refresh', urlKey(url)],
      title: `Law watch: page changed ${url}`,
      body: `${fields({ url, citation: cited.map((r) => r.citation).join('; '), change: `page hash ${before.slice(0, 12)} → ${sha256.slice(0, 12)}`, rules: cited.map((r) => r.id), checkedOn: today, runUrl: fetched.runUrl })}\n\n`
        + 'Read what changed. If a rule is affected, update it in a PR; this job never edits a rule. '
        + 'Merging the hash PR acknowledges the change.',
    });
  }
  const actions = [...issues];
  if (JSON.stringify(next) !== JSON.stringify(old)) {
    actions.push({
      kind: 'pr',
      branch: 'watch/hashes',
      refresh: true,
      title: 'watch: record page hashes',
      body: `Updates rules/watch-hashes.json as of ${today}. Changes no rule.`,
      edits: [{ type: 'watch-hashes', hashes: Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b))) }],
    });
  }
  return dedupe(actions, fetched);
}

// Rules a script cannot check: law or market practice with no `verify` phrase.
export function planManual(rules, today, fetched: Fetched = {}) {
  const q = quarterOf(today);
  const manual = rules.filter((r) => !r.verify && ['law', 'adopted-not-yet-effective', 'market-practice'].includes(r.status));
  if (!manual.length) return [];
  return dedupe([{
    kind: 'issue',
    labels: ['manual-check', `manual-check:${q}`],
    match: [`manual-check:${q}`],
    matchClosed: true,
    title: `Quarterly manual check ${q}`,
    body: `${manual.length} rule(s) have no machine-checkable phrase. Open each source and confirm it still says the same (as of ${today}).\n\n`
      + manual.map((r) => `- [ ] \`${r.id}\` (${r.citation}): ${r.url}`).join('\n'),
  }], fetched);
}

async function fetchAll(rules) {
  const { fetchText } = await import('./verify.ts');
  const pages: Record<string, string | { error: string }> = {};
  for (const url of new Set<string>(rules.filter((r) => r.watch).map((r) => r.watch))) {
    try { pages[url] = await fetchText(url); } catch (err) { pages[url] = { error: (err as Error).message }; }
  }
  return pages;
}

await main(import.meta.url, {
  fixture: 'watch.json',
  plan: (rules, today, fx) => [...plan(rules, today, fx), ...planManual(rules, today, fx)],
  live: async ({ today, rules, openIssues, openPrs, args }) => {
    if (args.includes('--manual')) return planManual(rules, today, { openIssues, openPrs });
    const hashes = fs.existsSync(HASH_FILE) ? JSON.parse(fs.readFileSync(HASH_FILE, 'utf8')) : {};
    return plan(rules, today, { pages: await fetchAll(rules), hashes, openIssues, openPrs, runUrl: runUrl() });
  },
});
