// Weekly: re-read each published number in rules/sources.json and compare it with rules/refresh-state.json.
//   changed value  -> one `data-refresh` issue (spec 26); the Scout turns it into a PR that updates the state file.
//   same issue open, newer value -> a comment on it, not a second issue.
//   unreachable 3 runs in a row -> a line on the quarterly manual-check issue.
// plan(sources, today, fetched) is pure. fetched = { pages: {url: html | {error}}, state, misses, openIssues, runUrl, rules }.
// CLI: node scripts/refresh.ts [--dry-run | --baseline]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { norm, dedupe, fields, quarterOf, runUrl, RULES_DIR } from './lib.ts';
import { main } from './cli.ts';
import { contentHash, planManual } from './watch.ts';

export const SOURCES_FILE = `${RULES_DIR}/sources.json`;
export const STATE_FILE = `${RULES_DIR}/refresh-state.json`;
const MISS_LIMIT = 3;

const sha = (s) => createHash('sha256').update(s).digest('hex');

// What a page says now: the regex capture (value + its sha), or the whole-page hash when extract is `hash`.
export function read(source, page) {
  if (typeof page !== 'string') return null;
  if (source.extract === 'hash') return { sha256: contentHash(page), value: null };
  const m = norm(page).match(new RegExp(source.extract, 'i'));
  if (!m) return null;
  const value = m[1].trim();
  return { sha256: sha(value), value };
}

const show = (s) => (s.value == null ? `sha ${s.sha256.slice(0, 12)}` : s.value);

export function plan(sources, today, fetched: any = {}) {
  const state = fetched.state || {};
  const misses = fetched.misses || {};
  const actions = [];
  const unreachable = [];
  for (const src of sources.filter((s) => s.public === true)) { // v1 is public-only: a private value needs a keyed hash
    const now = read(src, fetched.pages?.[src.url]);
    if (!now) {
      unreachable.push(src.id);
      continue;
    }
    const before = state[src.id];
    if (!before || before.sha256 === now.sha256) continue; // baseline (see --baseline) or unchanged
    const version = `sha:${now.sha256.slice(0, 12)}`;
    const five = { url: src.url, citation: src.citation, change: `${show(before)} → ${show(now)}`, rules: src.rules, checkedOn: today, runUrl: fetched.runUrl };
    actions.push({
      kind: 'issue',
      labels: ['data-refresh', `source:${src.id}`, ...src.rules.map((r) => `rule:${r}`), version],
      match: ['data-refresh', `source:${src.id}`],
      version,
      replaces: 'sha:',
      title: `Data refresh: ${src.id} changed`,
      // Allowlist: only these public fields reach the issue. Never spread `src` or a store row into text.
      body: `${fields(five)}\n\nThe Scout opens a PR that records the new value in \`${STATE_FILE}\`. A PR that changes a rule waits for a person.`,
      comment: `The source changed again.\n\n${fields(five)}`,
    });
  }
  const q = quarterOf(today);
  // Stryker disable next-line NumericLiteral: equivalent, an unrecorded source is 1 or 2 misses either way, under MISS_LIMIT
  for (const id of unreachable.filter((i) => (misses[i] || 0) + 1 >= MISS_LIMIT)) {
    const src = sources.find((s) => s.id === id);
    const line = `- [ ] Data source \`${id}\` could not be read ${MISS_LIMIT} runs in a row (${today}): ${src.url}`;
    // Stryker disable next-line ArrayDeclaration: equivalent, planManual of a non-rule string returns [] like planManual([])
    const base = planManual(fetched.rules || [], today)[0];
    actions.push({
      kind: 'issue',
      labels: ['manual-check', `manual-check:${q}`, `unreachable:${id}`],
      match: [`manual-check:${q}`],
      version: `unreachable:${id}`,
      title: `Quarterly manual check ${q}`,
      // ponytail: when no quarterly issue is open yet, this one carries planManual's list too, so --manual skips cleanly.
      body: base ? `${base.body}\n${line}` : line,
      comment: line,
    });
  }
  return Object.assign(dedupe(actions, fetched), { unreachable });
}

// Stryker disable next-line StringLiteral: equivalent, JSON.parse reads a Buffer as UTF-8 too
const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);

async function live({ today, rules, openIssues, openPrs, args }) {
  const { fetchText } = await import('./verify.ts');
  const { sources } = readJson(SOURCES_FILE, { sources: [] });
  const pages = {};
  // Stryker disable next-line ArrowFunction: equivalent, read() treats null and undefined alike as unreachable
  for (const url of new Set<string>(sources.map((s) => s.url))) pages[url] = await fetchText(url).catch(() => null);
  const state = readJson(STATE_FILE, {});
  if (args.includes('--baseline')) {
    for (const s of sources) {
      const now = read(s, pages[s.url]);
      if (now && !state[s.id]) state[s.id] = { ...now, checkedOn: today };
    }
    fs.writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
    return [];
  }
  const missFile = process.env.REFRESH_MISSES;
  const misses = missFile ? readJson(missFile, {}) : {};
  const actions = plan(sources, today, { pages, state, misses, openIssues, openPrs, runUrl: runUrl(), rules });
  if (missFile) {
    const next = Object.fromEntries(actions.unreachable.map((id) => [id, (misses[id] || 0) + 1]));
    fs.writeFileSync(missFile, JSON.stringify(next));
  }
  if (process.env.GITHUB_STEP_SUMMARY && actions.unreachable.length) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Unreachable data sources: ${actions.unreachable.join(', ')}\n`);
  }
  // Rows for lanai.source_snapshots; refresh.yml inserts them with psql. Public values only (sources.json is public-only).
  if (process.env.REFRESH_SNAPSHOTS) {
    const rows = sources.map((s) => ({ s, now: read(s, pages[s.url]) })).filter((x) => x.now)
      .map(({ s, now }) => ({ source_id: s.id, fetched_on: today, sha256: now.sha256, value: now.value, run_url: runUrl() ?? null }));
    fs.writeFileSync(process.env.REFRESH_SNAPSHOTS, JSON.stringify(rows));
  }
  return actions;
}

await main(import.meta.url, {
  fixture: 'refresh.json',
  plan: (_rules, today, fx) => plan(fx.sources, today, fx),
  live,
});
