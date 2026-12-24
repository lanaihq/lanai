// @lanai/florida-rules (intent 17, R1, R2, R5): the calculator's own engine and rule files, by path reference, behind
// three calls. Every number comes back with the Citation of the law behind it and the date that law was last verified.
'use strict';
const calc = require('./calc.js');
const ex = require('./explain.js');
const { validate } = require('./schema-validate.js');
const inputSchema = require('./input-schema.json');

const NOTE = 'Estimate only: verify with your closing agent before you rely on any number.';
// Lines no law sets: the buyer's own inputs, the loan's amortization and the sums.
const BASIS = {
  principalInterest: 'Standard amortization of your loan amount at your rate and term',
  monthlyTotal: 'Sum of the monthly lines above',
  cashToClose: 'Down payment plus the buyer closing lines above',
};
const today = () => new Date().toISOString().slice(0, 10);

function check(inputs) {
  const errors = validate(inputSchema, inputs);
  if (errors.length) throw new TypeError(`invalid inputs: ${errors.join('; ')}`);
}

function cite(line, rules, asOf) {
  const rule = line.ruleId && rules.find((r) => r.id === line.ruleId);
  return rule
    ? { citation: rule.citation, url: rule.url, verifiedOn: rule.fetchedOn }
    : { citation: BASIS[line.key] || 'Your input', url: null, verifiedOn: asOf };
}

async function report(inputs, date) {
  check(inputs);
  const input = { ...inputs, closingDate: date || inputs.closingDate || today() };
  const { asOf, rules } = await calc.loadRules(input.closingDate);
  return { input, asOf, rules, report: ex.explainReport(input, rules, today()) };
}

// estimate(inputs, {date}): every Cost line with its amount and Citation, plus a sources map.
async function estimate(inputs, { date } = {}) {
  const { input, asOf, rules, report: r } = await report(inputs, date);
  const lines = r.lines.map((l) => ({ key: l.key, section: l.section, label: l.label, amount: l.amount, ...cite(l, rules, asOf) }));
  const sources = Object.fromEntries(lines.map((l) => [l.key, { citation: l.citation, url: l.url, verifiedOn: l.verifiedOn }]));
  return { closingDate: input.closingDate, asOf, note: NOTE, lines, sources };
}

// rules({date}): the Law versions in force on that date.
async function rules({ date } = {}) {
  return (await calc.loadRules(date || today())).rules.filter((r) => r.current);
}

// explain(costLine, inputs, {date}): the plain answers for one Cost line, with its Citation.
async function explain(costLine, inputs, { date } = {}) {
  const { asOf, rules: all, report: r } = await report(inputs, date);
  const line = r.lines.find((l) => l.key === costLine);
  if (!line) throw new RangeError(`unknown cost line ${costLine}; one of ${r.lines.map((l) => l.key).join(', ')}`);
  return { key: line.key, label: line.label, amount: line.amount, answers: line.answers, ...cite(line, all, asOf), note: NOTE };
}

module.exports = { estimate, rules, explain, inputSchema, NOTE };
