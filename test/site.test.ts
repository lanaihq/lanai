// lanai.homes landing page (intent 08, spec R3): one h1, a main, alt text, resolving links, the calculator CTA, no trackers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { problems, load, line, CALCULATOR, ROOT } from '../scripts/check-site.ts';

const { html, exists, vercel, engagement } = load();
const bad = (h, v = vercel, e = engagement) => problems(h, exists, v, e);

test('the committed page passes check:site', () => {
  assert.deepEqual(bad(html), []);
});

test('the page has one h1, a main, a footer with Terms and Privacy, and the calculator CTA', () => {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.equal((html.match(/<main[\s>]/g) || []).length, 1);
  assert.ok(html.includes(`href="${CALCULATOR}"`));
  // ENG-2 (interlace engagement doctrine): one primary CTA per view, and it is the R8 price question.
  assert.equal((html.match(/data-cta="primary"/g) || []).length, 1);
  assert.match(html, /<form[^>]*class="ask"[\s\S]*<button[^>]*data-cta="primary"[\s\S]*<\/form>/);
  assert.match(html, /<footer>[\s\S]*href="\/terms"[\s\S]*href="\/privacy"[\s\S]*<\/footer>/);
});

test('the R8 form submits the price to the calculator, and the CSP allows it', () => {
  assert.match(html, new RegExp(`<form method="get" action="${CALCULATOR}/?"`));
  const csp = (f) => ({ ...vercel, headers: vercel.headers.map((h) => ({ ...h, headers: h.headers.map((x) => (x.key === 'Content-Security-Policy' ? { ...x, value: f(x.value) } : x)) })) });
  assert.match(bad(html, csp((v) => v.replace(/form-action [^;]*/, "form-action 'self'"))).join(), /CSP must end with form-action/);
  assert.match(bad(html, csp((v) => v + '.evil.example')).join(), /CSP must end with form-action/);
  // The CSP is found by its key, not by being the first header.
  const first = { ...vercel, headers: vercel.headers.map((h) => ({ ...h, headers: [{ key: 'X-Before', value: 'x' }, ...h.headers] })) };
  assert.deepEqual(bad(html, first), []);
});

test('npm run check:site runs every check on the committed site', () => {
  // execFileSync waits for the child to exit, so nothing is left running.
  assert.match(execFileSync(process.execPath, ['--import', 'tsx', 'scripts/check-site.ts'], { encoding: 'utf8' }), /check:site ok/);
});

test('ENGAGEMENT.md must declare the activation event and the primary CTA (ENG-2, ENG-8)', () => {
  assert.match(engagement, /Primary CTA/, 'load() reads apps/site/ENGAGEMENT.md');
  assert.match(bad(html, vercel, '').join(), /ENGAGEMENT\.md is missing/);
  assert.match(bad(html, vercel, engagement.replace(/^- \*\*Activation event:\*\*.*$/m, '')).join(), /Activation event/);
  assert.match(bad(html, vercel, engagement.replace(/^- \*\*Primary CTA:\*\*.*$/m, '')).join(), /Primary CTA/);
});

test('the calculator link may end with a slash', () => {
  assert.deepEqual(bad(html.replaceAll(`href="${CALCULATOR}"`, `href="${CALCULATOR}/"`)), []);
});

test('load() reports a missing ENGAGEMENT.md as empty, so check:site names it', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lanai-site-'));
  try {
    fs.mkdirSync(path.join(root, 'apps/site'), { recursive: true });
    for (const f of ['index.html', 'vercel.json']) fs.copyFileSync(path.join(ROOT, 'apps/site', f), path.join(root, 'apps/site', f));
    assert.equal(load(root).engagement, '');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('/terms and /privacy resolve to the rendered legal pages', () => {
  assert.ok(exists('/terms') && exists('/privacy'));
  assert.ok(!exists('/missing'));
});

const cases = {
  'second h1': (h) => h.replace('</main>', '<h1>Again</h1></main>'),
  'no main': (h) => h.replace('<main>', '<div>').replace('</main>', '</div>'),
  'image without alt': (h) => h.replace('</main>', '<img src="/x.png"></main>'),
  'broken internal link': (h) => h.replace('href="/privacy"', 'href="/privacy-nope"'),
  'footer without Terms': (h) => h.replace('<a href="/terms">Terms</a> · ', ''),
  'disclaimer removed': (h) => h.replace('Estimates, not advice', 'Hello'),
  'tracker script': (h) => h.replace('</head>', '<script src="https://www.googletagmanager.com/gtag/js"></script></head>'),
  'inline script': (h) => h.replace('</body>', '<script>1</script></body>'),
  'third-party image': (h) => h.replace('</main>', '<img src="https://t.example/p.gif" alt=""></main>'),
  'third-party stylesheet': (h) => h.replace('</head>', '<link rel="stylesheet" href="https://fonts.example/f.css"></head>'),
  'stylesheet link with href first': (h) => h.replace('</head>', '<link href="https://fonts.example/f.css" rel="stylesheet"></head>'),
  'protocol-relative image': (h) => h.replace('</main>', '<img src="//t.example/p.gif" alt=""></main>'),
  'look-alike calculator host': (h) => h.replace('</main>', '<a href="https://calculator.florida.lanai.homes.evil.example">x</a></main>'),
  'primary CTA only in the footer': (h) => h.replace(' data-cta="primary"', '').replace('<p><a href="/terms">', '<p><a data-cta="primary" href="/terms">'),
  'unexpected external link': (h) => h.replace('</main>', '<a href="https://evil.example">x</a></main>'),
  'empty link text': (h) => h.replace('</main>', '<a href="/terms"></a></main>'),
  'heading jump': (h) => h.replace('</main>', '<h3>Jump</h3></main>'),
  'missing lang': (h) => h.replace('<html lang="en">', '<html>'),
  'invented stat': (h) => h.replace('</main>', '<p>Trusted by 10,000 homeowners.</p></main>'),
  'unmarked price': (h) => h.replace('</main>', '<p>Full report $19 per month.</p></main>'),
};
test('an unmarked price is named by its first 40 characters, even with a space after the $', () => {
  assert.deepEqual(bad(html.replace('</main>', '<p>Full report $ 19 per month, billed yearly, cancel any time you like.</p></main>')), ['price without "(hypothesis)": $ 19 per month, billed yearly, cancel an']);
});
test('a tag between words still reads as a space: "As<br>seen" is a testimonial', () => {
  assert.deepEqual(bad(html.replace('</main>', '<p>As<br>seen on TV.</p></main>')), ['looks like an invented stat or testimonial']);
});
for (const [name, mutate] of Object.entries(cases)) {
  test(`check:site fails when: ${name}`, () => {
    const mutated = mutate(html);
    assert.notEqual(mutated, html, 'mutation applied');
    assert.ok(bad(mutated).length > 0);
  });
}

// Each R8 break must trip the pinned-form check, not some other check.
const r8: Record<string, [(h: string) => string, RegExp]> = {
  'R8 form removed': [(h) => h.replace(/<form[\s\S]*?<\/form>/, ''), /pinned R8 form/],
  'R8 form only outside main': [(h) => { const f = /<form[\s\S]*?<\/form>/.exec(h)[0]; return h.replace(f, '').replace('</header>', f + '</header>'); }, /pinned R8 form/],
  'R8 form posts': [(h) => h.replace('<form method="get"', '<form method="post"'), /pinned R8 form/],
  'R8 form to elsewhere': [(h) => h.replace(/(<form[^>]*action=")[^"]*/, '$1https://example.com'), /pinned R8 form/],
  'R8 form sends more': [(h) => h.replace('</form>', '<input type="hidden" name="ref" value="x"></form>'), /pinned R8 form/],
  'R8 step rejects round prices': [(h) => h.replace('name="price" min="1"', 'name="price" min="1" step="1000"'), /pinned R8 form/],
  'R8 label empty': [(h) => h.replace('Type a price <input', '<input'), /pinned R8 form/],
  'price button dropped': [(h) => h.replace('<button name="q1" value="750000">$750k</button>', ''), /pinned R8 form/],
  'R8 input unlabelled': [(h) => h.replace(/<label\b[^>]*>([\s\S]*?)<\/label>/, (_m, inner) => inner.replace(/^[^<]*/, '')), /pinned R8 form/],
};
for (const [name, [mutate, re]] of Object.entries(r8)) {
  test(`check:site fails when: ${name}`, () => {
    const mutated = mutate(html);
    assert.notEqual(mutated, html, 'mutation applied');
    assert.match(bad(mutated).join('\n'), re);
  });
}

// Each drift from docs/messaging.md must trip its own check, not just any check.
const drift: Record<string, [(h: string) => string, RegExp]> = {
  'title drifts': [(h) => h.replace('<title>Lanai — what a home', '<title>Lanai — what a Florida home'), /<title> must be the tagline/],
  'headline drifts': [(h) => h.replace('<h1>What a home', '<h1>What a Florida home'), /<h1> must be the headline/],
  'description drops the market': [(h) => h.replace('Florida first."', '"'), /must name the market/],
  'calculator link removed': [(h) => h.replaceAll(`href="${CALCULATOR}"`, 'href="/terms"'), /missing the link to/],
  'no primary CTA': [(h) => h.replace(' data-cta="primary"', ''), /data-cta="primary", found 0/],
  'a second primary CTA': [(h) => h.replace(`<a href="${CALCULATOR}">`, `<a class="cta" data-cta="primary" href="${CALCULATOR}">`), /data-cta="primary", found 2/],
  'description drops the promise': [(h) => h.replace('what a home really costs each', 'what a Florida home costs each'), /tagline's promise/],
};
for (const [name, [mutate, re]] of Object.entries(drift)) {
  test(`check:site fails when: ${name}`, () => {
    const mutated = mutate(html);
    assert.notEqual(mutated, html, 'mutation applied');
    assert.match(bad(mutated).join('\n'), re);
  });
}

test('a missing or reworded messaging line throws instead of passing', () => {
  assert.equal(line('- **Tagline:** `x`', 'Tagline'), 'x');
  assert.throws(() => line('- **Slogan:** `x`', 'Tagline'), /missing the line/);
  assert.throws(() => line('Say **Tagline:** `x` here', 'Tagline'), /missing the line/);
});

test('a comment split by another comment is still stripped', () => {
  assert.deepEqual(bad(html.replace('</footer>', '<!<!-- -->-- <h1>hidden</h1> --></footer>')), []);
});

test('a comment rebuilt by removing a style block is still stripped', () => {
  assert.deepEqual(bad(html.replace('</footer>', '<!<style></style>-- <h1>hidden</h1> --></footer>')), []);
});

test('an unterminated comment runs to the end of the page', () => {
  assert.ok(!bad(`${html}<!-- <h1>hidden</h1>`).some((p) => p.includes('h1')));
});

test('a price marked (hypothesis) is allowed', () => {
  assert.deepEqual(bad(html.replace('</main>', '<p>Full report $19 per month (hypothesis).</p></main>')), []);
});
