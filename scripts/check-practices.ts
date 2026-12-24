#!/usr/bin/env node
// Asserts the repo practices of intent 01 (R1-R5) exist and parse. Stdlib only.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { validate } = createRequire(import.meta.url)("../apps/florida-calculator/test/schema-validate.js");
const RULES = "apps/florida-calculator/rules";

export const CONTEXT_BUDGET_LINES = 200;

const read = (p) => readFileSync(p, "utf8");

// Config text with comments removed, so a comment cannot satisfy a check.
const code = (p) =>
  read(p)
    .replace(/^\s*\/\*[\s\S]*?\*\//gm, "")
    .split("\n")
    .map((l) =>
      /\.(m?js|ts)$/.test(p)
        ? l.replace(/^\s*\/\/.*$/, "")
        : l.replace(/(^|\s)#.*$/, ""),
    )
    .join("\n");

// Lines Claude Code loads at session start: CLAUDE.md plus every `@path` it imports (one level).
export function loadedLines(claudeMd) {
  let n = read(claudeMd).split("\n").length;
  for (const [, p] of read(claudeMd).matchAll(/^@(\S+)\s*$/gm))
    n += existsSync(p) ? read(p).split("\n").length : 0;
  return n;
}

const json = (p) => JSON.parse(read(p));

const exists = (errors, p) => {
  if (!existsSync(p)) errors.push(`missing ${p}`);
  return existsSync(p);
};

const guarded = (errors, label, fn) => {
  try {
    fn();
  } catch (e) {
    errors.push(`${label}: ${e.message}`);
  }
};

function checkContext(errors) {
  if (!existsSync("CLAUDE.md")) return;
  if (!/^@AGENTS\.md\s*$/m.test(read("CLAUDE.md")))
    errors.push("CLAUDE.md must import @AGENTS.md");
  const n = loadedLines("CLAUDE.md");
  // One language: the agent is pointed at GLOSSARY.md (DDD, the domain-modeling skill).
  if (!existsSync("GLOSSARY.md") || !read("CLAUDE.md").includes("GLOSSARY.md"))
    errors.push("GLOSSARY.md must exist and CLAUDE.md must point to it");
  if (n > CONTEXT_BUDGET_LINES)
    errors.push(
      `CLAUDE.md plus imports is ${n} lines, budget ${CONTEXT_BUDGET_LINES}`,
    );
}

function checkMeta(errors) {
  if (existsSync(".claude/settings.json"))
    guarded(errors, ".claude/settings.json", () => {
      if (
        json(".claude/settings.json").enabledPlugins?.[
          "typescript-lsp@claude-plugins-official"
        ] !== true
      )
        throw new Error("typescript-lsp is not enabled");
    });
  if (existsSync(".nvmrc") && read(".nvmrc").trim() !== "24")
    errors.push(".nvmrc must be 24");
  if (
    existsSync(".github/CODEOWNERS") &&
    !/^\* +@ofri-peretz\s*$/m.test(read(".github/CODEOWNERS"))
  )
    errors.push("CODEOWNERS must start with `* @ofri-peretz`");
  if (
    existsSync(".sdlc/checklist.yaml") &&
    !/^items:/m.test(read(".sdlc/checklist.yaml"))
  )
    errors.push(".sdlc/checklist.yaml has no items");
  if (!existsSync(".sdlc/intents") || readdirSync(".sdlc/intents").length === 0)
    errors.push(".sdlc/intents is empty");
}

// Goals are measured or they are slogans: every key result row names a metric, baseline, target and date.
// Every roadmap row links an intent folder that holds its intent.md, so the roadmap cannot outrun the intents.
function checkGoals(errors) {
  if (exists(errors, ".sdlc/GOALS.md")) {
    // Row layout: | KRn | metric | baseline | target | date |
    const rows = read(".sdlc/GOALS.md")
      .split("\n")
      .filter((l) => /^\|\s*KR\d+/.test(l))
      .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
    if (!rows.length) errors.push(".sdlc/GOALS.md has no KR rows");
    for (const [kr, ...cells] of rows)
      if (cells.length < 4 || cells.slice(0, 4).some((c) => !c || /^-+$/.test(c)))
        errors.push(`.sdlc/GOALS.md ${kr} needs metric, baseline, target and date`);
  }
  if (!existsSync(".sdlc/ROADMAP.md")) return;
  for (const [, dir] of read(".sdlc/ROADMAP.md").matchAll(/\]\((intents\/[^)]+?)\/?\)/g))
    if (!existsSync(`.sdlc/${dir}/intent.md`))
      errors.push(`ROADMAP.md links ${dir} without an intent.md`);
}

// Every file that says **Needs professional sign-off** has a row in the register, so no open legal question
// lives only in the file that raised it. Lines restating the rule itself ("legal text is ...") do not count.
export const SIGN_OFFS = "docs/legal/sign-offs.md";
export function unregisteredSignOffs(files, register) {
  return files.filter(
    ({ path, text }) =>
      path !== SIGN_OFFS &&
      text
        .split("\n")
        .some((l) => l.includes("Needs professional sign-off") && !/legal text|carry/i.test(l)) &&
      !register.includes(`\`${path}\``),
  ).map((f) => f.path);
}
function checkSignOffs(errors) {
  const files = execFileSync("git", ["grep", "-l", "Needs professional sign-off"], { encoding: "utf8" })
    .split("\n")
    .filter((p) => p && !p.startsWith("scripts/check-practices"))
    .map((path) => ({ path, text: read(path) }));
  const register = existsSync(SIGN_OFFS) ? read(SIGN_OFFS) : "";
  for (const p of unregisteredSignOffs(files, register))
    errors.push(`${p} says Needs professional sign-off but has no row in ${SIGN_OFFS}`);
}

const WANT_DEV = {
  eslint: 9,
  oxlint: null,
  "eslint-plugin-browser-security": 3,
  "eslint-plugin-secure-coding": 6,
  "eslint-plugin-conventions": 7,
  "eslint-plugin-import-next": 4,
  "eslint-plugin-reliability": 5,
  "eslint-plugin-maintainability": 4,
  "eslint-plugin-operability": 5,
  "eslint-plugin-supabase-security": 2,
  "eslint-plugin-node-security": 6,
  "eslint-plugin-modernization": 4,
  "eslint-plugin-modularity": 3,
  // The same rules for oxlint (pre-commit), by the same IDs.
  "oxlint-plugin-browser-security": 3,
  "oxlint-plugin-secure-coding": 6,
  "oxlint-plugin-conventions": 7,
  "oxlint-plugin-import-next": 4,
  "oxlint-plugin-reliability": 5,
  "oxlint-plugin-maintainability": 4,
  "oxlint-plugin-operability": 5,
  "oxlint-plugin-supabase-security": 2,
  "oxlint-plugin-node-security": 6,
  "oxlint-plugin-modernization": 4,
  "oxlint-plugin-modularity": 3,
  // Changed-lines mutation testing of scripts/ (hook:mutation, pre-push).
  oxmutate: 2,
  // TypeScript toolchain for scripts/tests (tsx runs .ts; tsc typechecks; the parser lets eslint read .ts).
  tsx: 4,
  typescript: null,
  "@types/node": 24,
  "typescript-eslint": null,
};

function assertDevDependencies(dev) {
  for (const [n, major] of Object.entries(WANT_DEV)) {
    if (!dev[n]) throw new Error(`devDependency ${n} missing`);
    if (major != null && Number(dev[n].match(/\d+/)[0]) !== major)
      throw new Error(`${n} must be on major ${major}, is ${dev[n]}`);
  }
  const extra = Object.keys(dev).filter((n) => !(n in WANT_DEV));
  if (extra.length)
    throw new Error(`unexpected devDependencies: ${extra.join(", ")}`);
}

function checkPackage(errors) {
  if (!exists(errors, "package.json")) return;
  guarded(errors, "package.json", () => {
    const p = json("package.json");
    for (const s of ["test", "lint", "ci:local", "check:practices"])
      if (!p.scripts?.[s]) throw new Error(`no script ${s}`);
    // Every local check runs before push. Network checks run in CI only: check:live probes the deployed
    // domains, check:interlace compares against Interlace's main branch. check:vrt needs browsers and Linux
    // baselines, so it runs in its own CI job (vrt.yml), like the other two.
    const online = ["check:live", "check:interlace", "check:vrt"];
    // One browser target for every frontend check (VRT engines, lint compat): browserslist in package.json.
    if (!Array.isArray(p.browserslist) || !p.browserslist.length)
      throw new Error("package.json needs a browserslist array");
    const runs = (s) =>
      new RegExp(`npm run ${s}(?![\\w:-])`).test(p.scripts["ci:local"]);
    const missed = Object.keys(p.scripts).filter(
      (s) => s.startsWith("check:") && !online.includes(s) && !runs(s),
    );
    if (missed.length)
      throw new Error(`ci:local must run ${missed.join(", ")}`);
    // The test glob must reach every tracked test file: a .js suite once slipped out when the glob became .ts-only.
    const exts = new Set(
      execFileSync("git", ["ls-files", "*.test.*"], { encoding: "utf8" })
        .split("\n")
        .filter(Boolean)
        .map((f) => f.split(".").pop()),
    );
    const missedExt = [...exts].filter(
      (e) =>
        !new RegExp(`\\b${e}\\b`).test(
          p.scripts.test.split("*.test.")[1] ?? "",
        ),
    );
    if (missedExt.length)
      throw new Error(`test script skips *.test.${missedExt.join(", ")} files`);
    if (!p.private || p.type !== "module")
      throw new Error("must be private, type module");
    if (p.engines?.node !== ">=22.18")
      throw new Error("engines.node must be >=22.18");
    if (Object.keys(p.dependencies ?? {}).length)
      throw new Error("no runtime dependencies allowed");
    assertDevDependencies(p.devDependencies ?? {});
  });
}

function checkLint(errors) {
  exists(errors, "eslint.config.mjs");
  if (exists(errors, ".oxlintrc.json"))
    guarded(errors, ".oxlintrc.json", () => json(".oxlintrc.json"));
  if (!existsSync("eslint.config.mjs")) return;
  const cfg = code("eslint.config.mjs");
  const exported = cfg.slice(cfg.indexOf("export default"));
  for (const n of [
    "browser-security",
    "secure-coding",
    "conventions",
    "import-next",
    "reliability",
    "maintainability",
    "operability",
  ]) {
    if (!cfg.includes(`from 'eslint-plugin-${n}'`))
      errors.push(`eslint.config.mjs does not import eslint-plugin-${n}`);
    if (
      !exported.includes(
        n.includes("-") ? n.replace(/-(\w)/g, (_, c) => c.toUpperCase()) : n,
      )
    )
      errors.push(`eslint.config.mjs does not use ${n} in its exported config`);
  }
}

function checkHooks(errors) {
  if (exists(errors, "lefthook.yml")) {
    const y = code("lefthook.yml");
    if (!/ref: hookset@\d+\.\d+\.\d+/.test(y))
      errors.push("lefthook.yml must pin a hookset@<version> ref");
    for (const s of ["commit-msg", "pre-commit", "pre-push"])
      if (!y.includes(`presets/lefthook/${s}.yml`))
        errors.push(`lefthook.yml lacks the ${s} preset`);
  }
  exists(errors, "commitlint.config.mjs");
}

// Spec 17 step 5: the rules packages publish only from a rules-v* tag, after a human approves, with npm provenance.
export function publishProblems(yml) {
  const checks: [RegExp, string][] = [
    [/tags: \[["']?rules-v\*/, "publish.yml must run on a rules-v* tag"],
    [/environment: npm/, "publish.yml must wait for the npm environment's approval"],
    [/--provenance -w packages\/florida-rules$/m, "publish.yml must publish @lanai/florida-rules with --provenance"],
    [/--provenance -w packages\/florida-rules-mcp$/m, "publish.yml must publish @lanai/florida-rules-mcp with --provenance"],
  ];
  return checks
    .filter(([re]) => !re.test(yml))
    .map(([, m]) => m);
}

export function checkWorkflows(errors) {
  for (const f of [
    "ci",
    "lint",
    "codeql",
    "hooks",
    "claude-code-review",
    "control-bands",
    "vrt",
  ])
    exists(errors, `.github/workflows/${f}.yml`);
  const wf = (n) =>
    existsSync(`.github/workflows/${n}.yml`)
      ? code(`.github/workflows/${n}.yml`)
      : "";
  errors.push(...publishProblems(wf("publish")));
  if (!wf("ci").includes("npm run ci:local"))
    errors.push("ci.yml must run npm run ci:local");
  if (!/hookset-check\.yml@hookset@\d/.test(wf("hooks")))
    errors.push("hooks.yml must call burgee hookset-check.yml");
  const review = wf("claude-code-review");
  if (
    !/secrets\.(CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_API_KEY)/.test(review) ||
    !/steps\.token\.outputs\.present == 'true'/.test(review)
  )
    errors.push(
      "claude-code-review.yml must skip its review steps when the secret is unset",
    );
  if (
    !existsSync("evals") ||
    !readdirSync("evals").some((f) => f.endsWith(".eval.json"))
  )
    errors.push("evals/ has no *.eval.json case");
}

// Spec 26: every Data source cites its law, is public, and says how it is read.
export function sourceErrors(file, schema = json(`${RULES}/schema.json`)) {
  const errors = validate({ ...schema, $ref: "#/$defs/sourcesFile" }, file).map((e) => `sources.json ${e}`);
  for (const s of file.sources || [])
    if (!s.extract === !s.hash) errors.push(`sources.json ${s.id}: needs exactly one of extract or hash`);
  return errors;
}

// Scout holds the Claude token: no event an outsider can raise may start it, and it never sees the DB.
export function scoutErrors(text) {
  const errors = [];
  const on = text.match(/^on:(.*)\n((?:[ \t].*\n|\n)*)/m);
  if (!on || on[1].trim()) errors.push("scout.yml: `on:` must be a block of schedule and workflow_dispatch only");
  else
    for (const [, key] of on[2].matchAll(/^  ([\w-]+):/gm))
      if (key !== "schedule" && key !== "workflow_dispatch") errors.push(`scout.yml: trigger ${key} is not allowed`);
  if (text.includes("LANAI_REFRESH_DB_URL")) errors.push("scout.yml: must not reference LANAI_REFRESH_DB_URL");
  return errors;
}
const checkScout = (errors) => errors.push(...scoutErrors(read(".github/workflows/scout.yml")));
const checkSources = (errors) => errors.push(...sourceErrors(json(`${RULES}/sources.json`)));

export function check() {
  const errors = [];
  for (const f of [
    "CLAUDE.md",
    "AGENTS.md",
    "REVIEW.md",
    ".sdlc/checklist.yaml",
    ".claude/settings.json",
    ".nvmrc",
    ".github/CODEOWNERS",
    ".github/pull_request_template.md",
    // Planning skills (hookset init --claude): settle a plan, its terms and its decisions before code.
    ...["plan", "grilling", "grill-me", "grill-with-docs", "domain-modeling"].map(
      (s) => `.claude/skills/${s}/SKILL.md`,
    ),
  ])
    exists(errors, f);
  if (
    existsSync(".github/pull_request_template.md") &&
    !read(".github/pull_request_template.md").includes("hookset:pr-checklist v1")
  )
    errors.push("pull_request_template.md must carry the hookset PR checklist");
  for (const step of [
    checkContext,
    checkMeta,
    checkGoals,
    checkPackage,
    checkLint,
    checkHooks,
    checkWorkflows,
    checkSignOffs,
    checkSources,
    checkScout,
  ])
    step(errors);
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = check();
  if (errors.length) {
    console.error(errors.map((e) => `FAIL ${e}`).join("\n"));
    process.exit(1);
  }
  console.log("check:practices ok");
}
