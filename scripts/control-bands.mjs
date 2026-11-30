#!/usr/bin/env node
// Evaluates .sdlc/bands/control-bands.json against the repo. Exit 1 on a breach.
import { readFileSync } from 'node:fs';
import { loadedLines } from './check-practices.mjs';

const { bands } = JSON.parse(readFileSync('.sdlc/bands/control-bands.json', 'utf8'));
const observed = { 'context-lines': loadedLines('CLAUDE.md') };
let breached = 0;
for (const b of bands) {
  const v = observed[b.id];
  const ok = v != null && v <= b.max;
  console.log(`${ok ? 'ok    ' : 'BREACH'} ${b.id}: ${v} (max ${b.max})`);
  if (!ok) breached += 1;
}
process.exit(breached ? 1 : 0);
