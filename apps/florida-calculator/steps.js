// Quick Steps (intent 27): one Step at a time, then the Teaser; Back is the browser's, through history.pushState.
// Without JS all six Steps show stacked and submitting puts the answers in the URL, which this reads on the next
// load. Loads before app.js so it still sees ?price= from lanai.homes; acts on DOMContentLoaded, after app.js.
(() => {
  const $ = (id) => document.getElementById(id);
  const q = $('q'), main = q.closest('main');
  const STEPS = [...q.querySelectorAll('fieldset[data-step]')];
  const ids = STEPS.map((s) => s.dataset.step);
  const params = new URLSearchParams(location.search);
  let at;

  function answers() {
    const d = new FormData(q), a = Object.fromEntries(d);
    for (const k of Object.keys(a)) if (a[k] === '') delete a[k];
    if (a.q6) a.q6 = d.getAll('q6');
    if (!a.q1 && a.q1price) a.q1 = 'typed';
    return a;
  }
  const after = (id, a) => ids.slice(ids.indexOf(id) + 1).find((s) => FLQuick.applies(s, a)) || 'teaser';
  const start = (a) => ids.find((s) => FLQuick.applies(s, a) && a[s] == null) || 'teaser';

  // Write what the answers set into the Advanced form, then let app.js render the totals.
  const field = (id, v) => { const el = $(id); if (el.type === 'checkbox') el.checked = v; else el.value = v === true ? '1' : v === false ? '0' : v; };
  function apply(a) {
    const p = FLQuick.fromAnswers(a);
    for (const [k, v] of Object.entries(p)) if (k !== 'exemptions') field(k, v);
    for (const [k, v] of Object.entries(p.exemptions || {})) field(`ex-${k}`, v);
    const left = FLQuick.assumed(a);
    $('t-quick').textContent = left.length ? `Our assumption: ${left.join(', ')}. Fine-tune to make them yours.` : 'Every Quick answer is yours.';
    if ('county' in p) $('county').dispatchEvent(new Event('change'));
    $('f').dispatchEvent(new Event('change'));
  }

  function show(s) {
    at = s;
    main.dataset.phase = s.startsWith('q') ? 'steps' : s;
    for (const f of STEPS) f.hidden = f.dataset.step !== s;
    STEPS.find((f) => f.dataset.step === s)?.querySelector('input')?.focus();
  }
  const go = (s) => { history.pushState({ s }, ''); show(s); if (!s.startsWith('q')) scrollTo(0, 0); };

  q.addEventListener('change', (e) => {
    const a = answers(), id = e.target.closest('[data-step]').dataset.step;
    apply(a);
    if (e.target.name === 'q3' && e.target.value === 'other') q.elements.q3c.focus();
    else if (e.target.type === 'radio' || e.target.name === 'q3c') go(after(id, a));
  });
  q.addEventListener('submit', (e) => { e.preventDefault(); go(after(at, answers())); });
  $('teaser').addEventListener('click', (e) => {
    const to = e.target.dataset.go;
    if (to === 'advanced') { go('advanced'); $('f').scrollIntoView(); } else if (to) $(to).scrollIntoView({ behavior: 'smooth' });
  });
  // The biggest-unanswered button (app.js) opens a section of the Advanced form: show it first (capture runs first).
  document.addEventListener('click', (e) => { if (e.target.id === 't-next' && at !== 'advanced') go('advanced'); }, true);
  addEventListener('popstate', (e) => show(e.state?.s || start(answers())));

  addEventListener('DOMContentLoaded', () => {
    for (const k of ['q1', 'q1price', 'q2', 'q3', 'q3c', 'q4', 'q5']) if (params.has(k)) q.elements[k].value = params.get(k);
    if (params.has('q6')) for (const c of q.querySelectorAll('[name="q6"]')) c.checked = params.getAll('q6').includes(c.value);
    // lanai.homes: Enter in its typed price also sends the first price button (q1), so a typed price wins.
    if (params.get('price')) { q.elements.q1price.value = params.get('price'); for (const r of q.elements.q1) r.checked = false; }
    if (ids.some((s) => params.has(s))) history.replaceState(null, '', location.pathname);
    $('teaser').hidden = false;
    const a = answers(), s = start(a);
    apply(a);
    history.replaceState({ s }, '');
    show(s);
  });
})();
