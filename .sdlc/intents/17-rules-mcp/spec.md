# Spec — Rules package and MCP server

**Status:** approved by Ofri in chat on 2026-12-07 ("We need to merge them all, one by one"); built 2026-12-07 (steps 1–5), not published: the first `rules-v0.1.0` tag waits for the `npm` environment and its `NPM_TOKEN`. Intent: [intent.md](intent.md). Serves KR5
in [../../GOALS.md](../../GOALS.md). Rules: [ADR 0002](../../../docs/adr/0002-hosted-api.md). Builds on intent 13's Law
inventory. Terms: Estimate, Cost line, Citation, Law inventory, Rule, Law version, Effective date, Verified date,
Change alert ([GLOSSARY.md](../../../GLOSSARY.md)).

## Requirements

- **R1 One package.** `packages/florida-rules` publishes the engine (`calc.js`, `explain.js`), `rules/*.json`,
  `rules/inventory.json` and `rules/schema.json` unchanged from `apps/florida-calculator`, with zero runtime
  dependencies. The calculator imports the same files, so the package and the site never diverge.
- **R2 API surface.** `estimate(inputs, {date})` returns the Cost lines, totals and a `sources` map of Citations;
  `rules({date})` returns the Law versions in force; `explain(costLine)` returns the plain explanation with its
  Citation. Inputs are validated by a JSON Schema exported with the package.
- **R3 MCP server.** `packages/florida-rules-mcp` runs over stdio with the official MCP SDK (dev and runtime dependency
  of that package only) and exposes three tools: `florida_home_cost_estimate`, `florida_law_for_cost_line` and
  `florida_law_changes_since` (Change alerts from the inventory). Every tool result carries each number's Citation,
  `verifiedOn` and the "verify with your closing agent" note.
- **R4 Citations are not optional.** A tool result with a number and no Citation fails the package's tests.
- **R5 Versioned by law date.** The package version's minor bumps on any rule change; the patch on code-only fixes.
  `rules({date})` answers for any closing date that the inventory covers.
- **R6 License.** The packages ship under the repo's source-available [LICENSE](../../../LICENSE): free for
  individuals and for evaluation, business use under a signed agreement. The license and its business-use clause
  are **Needs professional sign-off** (register row 10).
- **R7 Usage signal without tracking.** No telemetry in the package or the server. KR5 counts paid agreements and API
  keys (intent 18), and npm downloads as context.

## Design

An npm workspace: `packages/florida-rules` holds the files by path reference (the calculator's `package.json` points
to it), and `packages/florida-rules-mcp` wraps it in about 120 lines. `scripts/check-mcp.ts` packs both with
`npm pack --dry-run`, starts the server, calls each tool with the golden inputs through an MCP client, and fails when a
result differs from `calculate()` on the same inputs or lacks a Citation.

Rejected: a hosted MCP only (breaks "packages, never services", ADR 0002). Rejected: copying rules into the package at
publish time (two sources that drift).

## Steps

Each step's command fails before the step and passes after it.

1. **Check first.** `scripts/check-mcp.ts`, `"check:mcp"`, `test/mcp.test.ts` with a stub tool result missing its
   Citation. Proof: `npm run check:mcp` fails (no packages).
2. **Rules package.** `packages/florida-rules/{package.json,index.js,README.md}`, workspace entry in the root
   `package.json`; the calculator imports from it (R1, R2, R5). Proof: `npm test && npm run check:site`.
3. **MCP server.** `packages/florida-rules-mcp/{package.json,server.js,README.md}` (R3, R4). Proof:
   `npm run check:mcp`.
4. **License and README.** Both READMEs state R6 and link the register row; `check:practices` keeps the marker
   registered. Proof: `npm run check:practices`.
5. **Publish.** `.github/workflows/publish.yml` publishes both packages with npm provenance on a `rules-v*` tag,
   manual approval required. Proof: `npm publish --dry-run -w packages/florida-rules`.

## Checks

**Check:** `npm test && npm run check:mcp`

Red on today's code: there is no `packages/` and no `check:mcp`.

## Needs a human

- npm publish: Ofri owns the npm scope and approves the first `rules-v*` release (publishing is public).
- An IP attorney signs the license's business-use clause (register row 10).

## Open decisions

- **Package name.** Default: `@lanai/florida-rules` and `@lanai/florida-rules-mcp` if the `@lanai` scope is free;
  else `lanai-florida-rules`. Ofri picks before step 5.
- **Business-use terms.** Default: the LICENSE as on main, case-by-case agreements until intent 18 prices the API.
- **Remote MCP transport.** Default: stdio only; the hosted HTTP endpoint is intent 18.

## Out of scope

The hosted API, keys and billing (intent 18); other states; new rules (intents 13 and 14 add them).
