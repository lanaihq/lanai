const { test } = require('node:test');
const assert = require('node:assert/strict');
const { upcoming, addDays } = require('../calendar.js');

test('upcoming lists effective and sunset dates within the window', () => {
  const rules = [
    { id: 'a', status: 'law', effective: '2026-12-15', sunset: null, usedInMath: true },
    { id: 'b', status: 'law', effective: null, sunset: '2026-12-01', usedInMath: true },
    { id: 'c', status: 'law', effective: '2027-03-01', sunset: null, usedInMath: true },
    { id: 'd', status: 'failed', effective: '2026-12-05', sunset: null, usedInMath: false },
    { id: 'e', status: 'law', effective: '2026-11-29', sunset: null, usedInMath: true },
  ];
  const got = upcoming(rules, '2026-11-30', 30).map((e) => `${e.id}:${e.kind}`);
  assert.deepEqual(got, ['e:effective', 'b:sunset', 'a:effective']);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
