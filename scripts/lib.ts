// Shared pure helpers for the law-sync jobs. Nothing here touches the network or the disk.
// Every job only REPORTS: an action is an issue or a pull request for a person to merge (design.md section 3).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const calc = require('../apps/florida-calculator/calc.js');
export const { norm } = require('../apps/florida-calculator/verify.js');

export const RULES_DIR = 'apps/florida-calculator/rules';
export const HASH_FILE = `${RULES_DIR}/watch-hashes.json`;

const DAY = 86400000;
const ms = (d) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d, n) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((ms(to) - ms(from)) / DAY);
export const quarterOf = (d) => `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;

// Marks each issue action 'create', or 'skip' when an open issue already carries every `match` label (no daily
// repeat comments). `matchClosed` also lets a closed issue suppress it: a person closed it on purpose. PR actions get 'open'; if a PR from the same branch is already open they get 'skip', or 'update' (force-push the branch) when `refresh` is set.
export function dedupe(actions, { openIssues = [], openPrs = [] } = {}) {
  return actions.map((a) => {
    if (a.kind === 'pr') return { ...a, op: openPrs.some((p) => p.head === a.branch) ? (a.refresh ? 'update' : 'skip') : 'open' };
    const hit = openIssues.find((i) => (i.state !== 'closed' || a.matchClosed) && a.match.every((l) => i.labels.includes(l)));
    return hit ? { ...a, op: 'skip', number: hit.number } : { ...a, op: 'create' };
  });
}

// One line per action, used by the --dry-run fixtures to assert what a run would do.
export const summary = (a) => (a.kind === 'pr' ? `pr:${a.op}:${a.branch}` : `issue:${a.op}:${a.match.join('+')}`);

// Edit one rule file's text without reformatting it. Only `status` and the top-level `asOf` can change here:
// no value, formula or date in the math is ever touched by a job.
export function editRuleText(text, edit) {
  if (edit.type === 'as-of') return text.replace(/("asOf":\s*")[^"]*(")/, `$1${edit.date}$2`);
  if (edit.type === 'rule-status') {
    const at = text.indexOf(`"id": "${edit.id}"`);
    if (at < 0) return text;
    const next = text.indexOf('"id":', at + 1);
    const end = next < 0 ? text.length : next; // stay inside this rule's object
    const body = text.slice(at, end);
    if (!/"status":\s*"[^"]*"/.test(body)) throw new Error(`rule ${edit.id} has no status to edit`);
    return text.slice(0, at) + body.replace(/("status":\s*")[^"]*(")/, `$1${edit.status}$2`) + text.slice(end);
  }
  throw new Error(`unknown edit type ${edit.type}`);
}

export const loadRules = (today) => calc.loadRules(today).then((d) => d.rules);
