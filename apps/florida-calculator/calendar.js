// Rules taking effect or sunsetting soon. Run: node calendar.js [YYYY-MM-DD] [days]
// Reports only; it never edits a rule (design.md section 3). Lists rules whose `effective` or `sunset`
// date falls between yesterday and `days` ahead of `today` (default 30). Failed rules are skipped.

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function upcoming(rules, today, days = 30) {
  const from = addDays(today, -1);
  const to = addDays(today, days);
  const events = [];
  for (const r of rules) {
    if (r.status === 'failed') continue;
    for (const [kind, date] of [['effective', r.effective], ['sunset', r.sunset]]) {
      if (date && date >= from && date <= to) events.push({ id: r.id, kind, date, status: r.status, usedInMath: r.usedInMath });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

module.exports = { upcoming, addDays };

if (require.main === module) {
  const today = process.argv[2] || new Date().toISOString().slice(0, 10);
  require('./calc.js').loadRules(today).then(({ rules }) => {
    const events = upcoming(rules, today, Number(process.argv[3]) || 30);
    for (const e of events) console.log(`${e.date}  ${e.kind.padEnd(9)} ${e.id} [${e.status}]${e.usedInMath ? '' : ' (not in math)'}`);
    console.log(`${events.length} rule date(s) near ${today}`);
  });
}
