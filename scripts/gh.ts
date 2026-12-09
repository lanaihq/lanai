// The only file that writes anywhere: issues, comments and PR branches, all through `gh` and git with GITHUB_TOKEN.
// Edits are limited to a rule's `status`, the `asOf` stamp and watch-hashes.json (see lib.editRuleText).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { calc, editRuleText, HASH_FILE, RULES_DIR } from './lib.ts';

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...opts });
const gh = (...args) => run('gh', args);

export function listOpen() {
  const issues = JSON.parse(gh('issue', 'list', '--state', 'all', '--limit', '1000', '--json', 'number,labels,state'))
    .map((i) => ({ number: i.number, state: i.state.toLowerCase(), labels: i.labels.map((l) => l.name) }));
  const prs = JSON.parse(gh('pr', 'list', '--state', 'open', '--limit', '200', '--json', 'headRefName')).map((p) => ({ head: p.headRefName }));
  return { issues, prs };
}

// Spec 26 guard: nothing confidential reaches a public issue, comment, PR or log line. Throws, never redacts.
const SECRET_SHAPES = [/postgres(ql)?:\/\//i, /eyJ[A-Za-z0-9_-]{10,}\./, /[\w.+-]@[\w-]+\.\w/, /sb_secret_/, /service_role/];
const PUBLIC_URL_VARS = /^(GITHUB|RUNNER|ACTIONS)_.*_URL$/; // run links point at github.com by design
export function assertPublic(text, env = process.env) {
  if (SECRET_SHAPES.some((re) => re.test(text))) throw new Error('assertPublic: text is not public (secret-shaped value)');
  for (const [name, value] of Object.entries(env)) {
    if (!/_(URL|KEY|TOKEN)$/.test(name) || PUBLIC_URL_VARS.test(name) || !value || value.length < 8) continue;
    if (text.includes(value)) throw new Error(`assertPublic: text is not public (contains the value of ${name})`);
  }
  return text;
}

// Every scheduled check files under `post-submit` too, so the FAST-CI scout finds it (FAST-CI.md, post-submit).
function applyIssue(a) {
  assertPublic(`${a.title}\n${a.body}\n${a.comment}`); // ponytail: an absent comment checks the word "undefined", harmless
  if (a.op === 'comment') {
    gh('label', 'create', a.version, '--force', '--description', 'law-sync');
    gh('issue', 'comment', String(a.number), '--body', a.comment);
    gh('issue', 'edit', String(a.number), '--add-label', a.version, ...a.removeLabels.flatMap((l) => ['--remove-label', l]));
    return;
  }
  const labels = [...a.labels, 'post-submit'];
  for (const l of labels) gh('label', 'create', l, '--force', '--description', 'law-sync');
  gh('issue', 'create', '--title', a.title, '--body', a.body, ...labels.flatMap((l) => ['--label', l]));
}

function applyPr(a) {
  assertPublic(`${a.title}\n${a.body}`);
  run('git', ['config', 'user.name', 'github-actions[bot]']);
  run('git', ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  run('git', ['checkout', '-B', a.branch]);
  for (const f of calc.RULE_FILES.map((n) => `${RULES_DIR}/${n}.json`)) {
    let text = fs.readFileSync(f, 'utf8');
    const before = text;
    for (const e of a.edits.filter((x) => x.type !== 'watch-hashes')) text = editRuleText(text, e);
    if (text !== before) fs.writeFileSync(f, text);
  }
  const hashes = a.edits.find((e) => e.type === 'watch-hashes');
  if (hashes) fs.writeFileSync(HASH_FILE, `${JSON.stringify(hashes.hashes, null, 2)}\n`);
  run('git', ['add', '-A', RULES_DIR]);
  if (!run('git', ['status', '--porcelain', RULES_DIR]).trim()) return void run('git', ['checkout', '-']); // nothing to change
  run('git', ['commit', '-m', a.title]);
  run('git', ['push', '--force', 'origin', a.branch]);
  if (a.op === 'open') gh('pr', 'create', '--base', 'main', '--head', a.branch, '--title', a.title, '--body', a.body);
  run('git', ['checkout', '-']);
}

export function apply(actions) {
  for (const a of actions) {
    if (a.op === 'skip') continue;
    if (a.kind === 'issue') applyIssue(a);
    else applyPr(a);
  }
}
