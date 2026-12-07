// Regenerates test/golden.json from the OLD engine. Run only to document or rebuild the baseline:
//   node test/make-golden.js <path-to-old-repo> [sha]   (default sha bad5472)
// The old repo is read through git (calc.js and rules/florida.json at that commit), never the working tree.
// golden.test.js must stay green against the committed file; do not edit golden.json by hand.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repo = process.argv[2];
if (!repo) { console.error('usage: node test/make-golden.js <old-repo> [sha]'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
const sha = git('rev-parse', process.argv[3] || 'bad5472').trim();

const mod = { exports: {} };
vm.runInNewContext(git('show', sha + ':calc.js'), { module: mod, exports: mod.exports, console });
const oldRules = JSON.parse(git('show', sha + ':rules/florida.json'));

const scenarios = [
  {
    "name": "Miami-Dade condo, homestead, Amendment 3 year",
    "input": {
      "price": 650000,
      "down": 20,
      "downIsPercent": true,
      "rate": 6.75,
      "term": 30,
      "county": "miami-dade",
      "singleFamily": true,
      "homestead": true,
      "residentSince": "2020-01-01",
      "closingDate": "2026-12-15",
      "hoa": 850,
      "insurance": 400,
      "flood": 120,
      "cushion": 100,
      "otherFees": 2500,
      "exemptions": {
        "senior": false
      }
    }
  },
  {
    "name": "Broward single-family, new resident, 10% down with PMI",
    "input": {
      "price": 720000,
      "down": 10,
      "downIsPercent": true,
      "rate": 7,
      "term": 30,
      "county": "broward",
      "singleFamily": true,
      "homestead": true,
      "residentSince": "2027-02-01",
      "closingDate": "2027-06-01",
      "hoa": 0,
      "insurance": 600,
      "flood": 0,
      "cushion": 0,
      "otherFees": 1800,
      "exemptions": {
        "widow": true
      }
    }
  },
  {
    "name": "Orange County investment, no homestead (county other, millage override)",
    "input": {
      "price": 410000,
      "down": 25,
      "downIsPercent": true,
      "rate": 7.5,
      "term": 30,
      "county": "other",
      "millage": 17.2,
      "singleFamily": true,
      "homestead": false,
      "closingDate": "2026-09-01",
      "hoa": 60,
      "insurance": 350,
      "flood": 0,
      "cushion": 0,
      "otherFees": 0
    }
  }
];

const out = {
  generatedFrom: 'ofri-peretz/florida-mortgage-calculator @ ' + sha,
  scenarios: scenarios.map((s) => ({ ...s, expected: JSON.parse(JSON.stringify(mod.exports.calculate(s.input, oldRules))) })),
};
fs.writeFileSync(path.join(__dirname, 'golden.json'), JSON.stringify(out, null, 2) + '\n');
