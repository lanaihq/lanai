#!/usr/bin/env node
// @lanai/florida-rules-mcp (intent 17, R3, R4): the Florida rules package behind three MCP tools over stdio.
// Every tool result is JSON text in which each number sits next to its Citation and verifiedOn date.
'use strict';
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const rules = require('@lanai/florida-rules');
const { loadRules } = require('@lanai/florida-rules/calc.js');
const { version } = require('./package.json');

const fields = Object.keys(rules.inputSchema.properties).join(', ');
const inputs = z
  .record(z.string(), z.unknown())
  .describe(`The buyer's inputs. Required: ${rules.inputSchema.required.join(', ')}. All fields: ${fields}.`);
const reply = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });

// The Law versions that take effect or sunset on or after `since`, with the date each was last verified.
async function changesSince(since) {
  const { rules: all } = await loadRules(since);
  const changes = all
    .filter((r) => (r.effective && r.effective >= since) || (r.sunset && r.sunset >= since))
    .map((r) => ({ id: r.id, title: r.title, citation: r.citation, url: r.url, effective: r.effective, sunset: r.sunset, status: r.status, verifiedOn: r.fetchedOn }));
  return { since, note: rules.NOTE, changes };
}

const server = new McpServer({ name: 'florida-rules', version });
server.registerTool(
  'florida_home_cost_estimate',
  { description: 'What a Florida home really costs: every monthly, closing and seller Cost line, each with the law behind it.', inputSchema: { inputs } },
  async (a) => reply(await rules.estimate(a.inputs)),
);
server.registerTool(
  'florida_law_for_cost_line',
  {
    description: 'The plain answers and the Citation for one Cost line of an estimate, such as deedDocStamps or annualTax.',
    inputSchema: { costLine: z.string(), inputs },
  },
  async (a) => reply(await rules.explain(a.costLine, a.inputs)),
);
server.registerTool(
  'florida_law_changes_since',
  {
    description: 'Florida laws behind home costs that took effect, or will take effect or sunset, on or after a date.',
    inputSchema: { since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('YYYY-MM-DD') },
  },
  async (a) => reply(await changesSince(a.since)),
);

if (require.main === module) server.connect(new StdioServerTransport());
module.exports = { server, changesSince };
