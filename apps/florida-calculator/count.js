// Anonymous step counts (intent 10, spec R1–R2). No cookies, no storage, never an answer: only the events and
// properties named here. The id is random per page load and lives in memory. Off until the deploy sets
// LANAI_COUNT=1, which waits on the Privacy Notice sign-off (spec R9). Loads before app.js so first_total is timed.
(() => {
  if ((window.LANAI_ENV || {}).LANAI_COUNT !== '1' || !navigator.sendBeacon) return;
  // Public, write-only project key.
  const TOKEN = 'phc_uZrdP7jT6t4cetx3MFpPErPS2EH9BgMVdPn9BqTLDfZc';
  const id = crypto.randomUUID();
  const send = (event, properties) => navigator.sendBeacon('/ingest/i/v0/e/', JSON.stringify({ api_key: TOKEN, event, distinct_id: id, properties: { ...properties, $process_person_profile: false } }));
  const form = document.getElementById('f');
  // The exemption checkboxes apply to few buyers, so they do not count toward own_share.
  const fields = [...form.querySelectorAll('[data-step] input:not([id^="ex-"]), [data-step] select')];
  const opened = new Set(), answered = new Set(), touched = new Set();
  const stepOf = (e) => e.target.closest('[data-step]')?.dataset.step;
  form.addEventListener('focusin', (e) => {
    const step = stepOf(e);
    if (step && !opened.has(step)) { opened.add(step); send('step_open', { step }); }
  });
  form.addEventListener('change', (e) => {
    const step = stepOf(e);
    if (!step || !e.isTrusted) return;
    if (fields.includes(e.target)) touched.add(e.target);
    if (!answered.has(step)) { answered.add(step); send('step_answered', { step }); }
  });
  // app.js calls this after the first total renders.
  window.lanaiFirstTotal = () => { window.lanaiFirstTotal = null; send('first_total', { ms: Math.round(performance.now()) }); };
  addEventListener('pagehide', () => { send('estimate_done', { own_share: Math.round((touched.size / fields.length) * 100) / 100 }); }, { once: true });
})();
