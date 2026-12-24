// Nightly: does every rule's official page still contain its quoted phrase? Reports one `rule-drift` issue per rule.
// plan(rules, today, fetched) is pure. fetched = { pages: {url: html | {error}}, openIssues: [{number, labels}] }.
// CLI: node scripts/verify.ts [--dry-run]   (dry-run reads test/fixtures/verify.json, prints the plan, checks `expect`)
import { norm, dedupe, fields, runUrl } from './lib.ts';
import { main } from './cli.ts';

// What the fetch step hands to plan(): page text (or an error) by URL, and last run's hashes.
type Fetched = { pages?: Record<string, string | { error: string }>; hashes?: Record<string, { sha256: string; checkedOn: string }>; openIssues?: any[]; openPrs?: any[]; runUrl?: string };

export function plan(rules, today, fetched: Fetched = {}) {
  const pages = new Map();
  const page = (url) => {
    if (!pages.has(url)) {
      const p = fetched.pages?.[url];
      pages.set(url, p === undefined ? { error: 'page was not fetched' } : typeof p === 'string' ? { text: norm(p) } : p);
    }
    return pages.get(url);
  };
  const actions = [];
  for (const rule of rules) {
    if (!rule.verify) continue;
    const { url, phrase } = rule.verify;
    const p = page(url);
    const reason = p.error ? `could not fetch the page: ${p.error}` : p.text.includes(norm(phrase)) ? null : `quoted phrase not found: "${phrase}"`;
    if (!reason) continue;
    actions.push({
      kind: 'issue',
      rule: rule.id,
      labels: ['rule-drift', 'data-refresh', `rule:${rule.id}`],
      match: ['rule-drift', 'data-refresh', `rule:${rule.id}`],
      title: `Rule drift: ${rule.title}`,
      body: `${fields({ url, citation: rule.citation, change: `"${phrase}" → ${p.error ? `page unreachable (${p.error})` : 'not on the page'}`, rules: [rule.id], checkedOn: today, runUrl: fetched.runUrl })}\n\n`
        + 'Read the page, then update the rule (value, `fetchedOn`, quoted phrase) in a PR, or fix the phrase if only the wording moved. '
        + 'This job never edits a rule.',
    });
  }
  return dedupe(actions, fetched);
}

export async function fetchPages(rules, get = fetchText) {
  const pages: Record<string, string | { error: string }> = {};
  for (const url of new Set<string>(rules.filter((r) => r.verify).map((r) => r.verify.url))) {
    try { pages[url] = await get(url); } catch (err) { pages[url] = { error: (err as Error).message }; }
  }
  return pages;
}

export async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'lanai-law-sync' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

await main(import.meta.url, {
  fixture: 'verify.json',
  plan,
  live: async ({ today, rules, openIssues }) => plan(rules, today, { pages: await fetchPages(rules), openIssues, runUrl: runUrl() }),
});
