// Re-pulls every rule's official page and checks that the quoted phrase is still there.
// Run: node verify.js — exits non-zero if any page changed or is unreachable.
// The fetcher is injectable so test.js can prove a wrong value fails without the network.

const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"' };
// One pass, so a decoded '&' never starts a second entity (CodeQL js/double-escaping).
const entity = (m, e) => {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
  const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n <= 0x10ffff ? String.fromCodePoint(n) : m;
};

const norm = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, entity)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .toLowerCase();

const httpGet = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'lanai-florida-calculator verify.js' }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};

async function verify(rules, get = httpGet) {
  const pages = new Map(); // ponytail: one fetch per URL; several rules share a statute page
  const failures = [];
  for (const rule of rules) {
    if (!rule.verify) continue;
    const { url, phrase } = rule.verify;
    try {
      if (!pages.has(url)) pages.set(url, norm(await get(url)));
      if (!pages.get(url).includes(norm(phrase))) failures.push({ id: rule.id, url, reason: `phrase not found: "${phrase}"` });
    } catch (err) {
      pages.set(url, '');
      failures.push({ id: rule.id, url, reason: err.message });
    }
  }
  return failures;
}

module.exports = { verify, norm };

if (require.main === module) {
  require('./calc.js').loadRules().then(async ({ rules }) => {
    const failures = await verify(rules);
    const checked = rules.filter((r) => r.verify).length;
    for (const f of failures) console.error(`FAIL ${f.id}: ${f.reason}\n     ${f.url}`);
    console.log(`${checked - failures.length}/${checked} rules match their official source`);
    process.exit(failures.length ? 1 : 0);
  });
}
