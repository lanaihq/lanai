// npm pack does not follow symlinks, and this package's engine and rule files are symlinks to the calculator's own
// (R1: one copy in git, so the package and the site never diverge). prepack swaps each link for a copy of its target;
// postpack puts the links back. Not published.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const LINKS = { 'calc.js': '../../apps/florida-calculator/calc.js', 'explain.js': '../../apps/florida-calculator/explain.js', 'quick.js': '../../apps/florida-calculator/quick.js', rules: '../../apps/florida-calculator/rules', 'schema-validate.js': '../../apps/florida-calculator/test/schema-validate.js', LICENSE: '../../LICENSE' };

for (const [name, target] of Object.entries(LINKS)) {
  const at = path.join(__dirname, name);
  fs.rmSync(at, { recursive: true, force: true });
  if (process.argv[2] === 'copy') fs.cpSync(path.join(__dirname, target), at, { recursive: true });
  else fs.symlinkSync(target, at);
}
