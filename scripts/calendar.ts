// Daily: rules about to take effect or sunset.
//   30 days ahead  -> an issue (`calendar`, `rule:<id>`), deduped by those labels.
//   on the day     -> a PR that stamps asOf and, for `adopted-not-yet-effective`, flips status to `law`.
// Never edits a value in the math. A person merges the PR after re-reading the source.
// plan(rules, today, fetched) is pure. fetched = { openIssues, openPrs }.
// CLI: node scripts/calendar.ts [--dry-run | --check]
//   --check exits 1 if an effective/sunset date has passed with no matching rules change (rule not re-reviewed
//   since, an adopted rule still not `law`, or an expired rule still used in the math).
import { dedupe, daysBetween } from './lib.ts';
import { main } from './cli.ts';

const WINDOW = 30;
const PR_STATUS = ['law', 'adopted-not-yet-effective'];
const dateEvents = (rules) =>
  rules.filter((r) => r.status !== 'failed').flatMap((r) =>
    [['effective', r.effective], ['sunset', r.sunset]].filter(([, d]) => d).map(([kind, date]) => ({ rule: r, kind, date })));

export function plan(rules, today, fetched = {}) {
  const actions = [];
  for (const { rule, kind, date } of dateEvents(rules)) {
    const ahead = daysBetween(today, date);
    const verb = kind === 'effective' ? 'takes effect' : 'sunsets';
    if (ahead >= 1 && ahead <= WINDOW) {
      actions.push({
        kind: 'issue',
        rule: rule.id,
        labels: ['calendar', `calendar:${kind}:${date}`, `rule:${rule.id}`],
        match: ['calendar', `calendar:${kind}:${date}`, `rule:${rule.id}`],
        matchClosed: true,
        title: `Upcoming: ${rule.title} ${verb} ${date}`,
        body: `\`${rule.id}\` ${verb} on ${date} (${ahead} day${ahead === 1 ? '' : 's'} from ${today}).\n\n- Status: ${rule.status}; used in the math: ${rule.usedInMath}\n- Source: ${rule.url}\n\n`
          + 'Re-read the source and confirm the value before the day. On the day this job opens a PR; it never edits a value.',
      });
    } else if (ahead === 0 && PR_STATUS.includes(rule.status) && (rule.status === 'adopted-not-yet-effective' || rule.fetchedOn < date)) {
      // on the day; not for not-law rules (nothing to confirm) nor rules already reviewed since the date
      const edits: Record<string, string>[] = [{ type: 'as-of', date: today }];
      if (kind === 'effective' && rule.status === 'adopted-not-yet-effective') edits.unshift({ type: 'rule-status', id: rule.id, status: 'law' });
      actions.push({
        kind: 'pr',
        rule: rule.id,
        branch: `calendar/${rule.id}-${kind}-${date}`,
        title: `calendar: ${rule.id} ${verb} ${date}`,
        body: `\`${rule.id}\` ${verb} on ${date}.\n\nThis PR only stamps \`asOf\`${edits.length > 1 ? ' and flips `status` to `law`' : ''}. No value in the math is changed.\n`
          + `Before merging, re-read ${rule.url}, confirm the rule reads the same on ${date}, and set its \`fetchedOn\` to that day: \`calendar.ts --check\` fails until you do.`,
        edits,
      });
    }
  }
  return dedupe(actions, fetched);
}

// Dates that passed with no matching change in the rules. A rule's `fetchedOn` must be on or after the date.
export function check(rules, today) {
  const problems = [];
  for (const { rule, kind, date } of dateEvents(rules)) {
    if (date > today) continue;
    if (rule.fetchedOn < date) problems.push(`${rule.id}: ${kind} ${date} passed, rule last reviewed ${rule.fetchedOn}`);
    else if (kind === 'effective' && rule.status === 'adopted-not-yet-effective') problems.push(`${rule.id}: effective ${date} passed but status is still ${rule.status}`);
    else if (kind === 'sunset' && rule.usedInMath) problems.push(`${rule.id}: sunset ${date} passed but the rule is still used in the math`);
  }
  return problems;
}

if (process.argv.includes('--check') && process.argv[1]?.endsWith('calendar.ts')) {
  const { loadRules } = await import('./lib.ts');
  const today = process.env.LAW_SYNC_TODAY || new Date().toISOString().slice(0, 10);
  const problems = check(await loadRules(today), today);
  for (const p of problems) console.error(`FAIL ${p}`);
  console.log(`calendar check: ${problems.length} problem(s) as of ${today}`);
  process.exit(problems.length ? 1 : 0);
}

await main(import.meta.url, {
  fixture: 'calendar.json',
  plan,
  live: async ({ today, rules, openIssues, openPrs }) => plan(rules, today, { openIssues, openPrs }),
});
