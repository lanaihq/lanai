#!/usr/bin/env node
// Validates the eval case files. Exit 1 on a malformed case.
import { readdirSync, readFileSync } from 'node:fs';

let bad = 0;
for (const f of readdirSync(new URL('.', import.meta.url)).filter((n) => n.endsWith('.eval.json'))) {
  const c = JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
  const ok = c.id && c.prompt && Array.isArray(c.mustInclude) && c.mustInclude.length > 0;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${f}`);
  if (!ok) bad += 1;
}
process.exit(bad ? 1 : 0);
