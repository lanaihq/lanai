// Shared CLI wrapper. A script calls main(import.meta.url, {...}); it runs only when that file is the entry point.
// --dry-run : plan against a fixture, print JSON, exit 1 if the planned actions differ from the fixture's `expect`.
// (default) : plan against live pages, then apply the actions with `gh` (needs GH_TOKEN; see gh.ts).
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { summary, loadRules } from './lib.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function main(metaUrl, job) {
  if (path.resolve(process.argv[1] || '') !== fileURLToPath(metaUrl)) return;
  const args = process.argv.slice(2);
  const today = process.env.LAW_SYNC_TODAY || new Date().toISOString().slice(0, 10);
  if (args.includes('--dry-run')) {
    const name = job.fixture;
    const fx = JSON.parse(fs.readFileSync(path.join(root, 'test', 'fixtures', name), 'utf8'));
    const actions = job.plan(fx.rules, fx.today, fx);
    const out = JSON.stringify(actions, null, 2);
    console.log(out);
    if (fx.canary && out.includes(fx.canary)) {
      console.error(`dry-run for ${name} leaked the canary ${fx.canary}`);
      process.exit(1);
    }
    const got = actions.map(summary);
    if (fx.expect && JSON.stringify(got) !== JSON.stringify(fx.expect)) {
      console.error(`dry-run mismatch for ${name}\n  expected ${JSON.stringify(fx.expect)}\n  got      ${JSON.stringify(got)}`);
      process.exit(1);
    }
    return;
  }
  const { listOpen, apply, assertPublic } = await import('./gh.ts');
  const { issues, prs } = listOpen();
  const rules = await loadRules(today);
  const actions = await job.live({ today, rules, openIssues: issues, openPrs: prs, args });
  apply(actions);
  console.log(assertPublic(`${actions.length} action(s): ${actions.map(summary).join(', ') || 'none'}`));
}
