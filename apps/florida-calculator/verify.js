// Re-pulls every rule's official page and checks that the quoted phrase is still there.
// Run: node verify.js — exits non-zero if any page changed or is unreachable.
// The fetcher is injectable so test.js can prove a wrong value fails without the network.

const norm = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;|[‘’]/g, "'")
    .replace(/&ldquo;|&rdquo;|&quot;|[“”]/g, '"')
    .replace(/&amp;/g, '&') // last, so '&amp;quot;' stays literal
    .replace(/[  ]/g, ' ')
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
