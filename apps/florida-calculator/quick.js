// Quick answers (intent 27): the six one-tap Steps, mapped to the engine inputs the Advanced form sets.
// The law lives in the engine and rules/*.json; this file only says which input each answer sets. What the answers
// leave unset keeps the Advanced form's default and is shown as "our assumption".
(() => {
  // The Advanced form's defaults (index.html value attributes). test/quick.test.ts keeps the two in step.
  const DEFAULTS = {
    price: 500000, down: 20, downIsPercent: true, rate: 7, term: 30, pmiRate: 0.5, county: 'miami-dade',
    singleFamily: true, homestead: true, exemptions: {}, hoa: 800, insurance: 150, flood: 0, cushion: 0, otherFees: 6000,
  };
  const KNOWN = ['miami-dade', 'broward', 'palm-beach'];
  const pct = (down) => ({ down, downIsPercent: true });
  // Exemption Step: each box is one engine exemption; the details (income limit, percent) stay in Advanced.
  const EX = {
    senior: 'senior', // 65+ under the income limit, s.196.075(2)(a)
    vet: 'vet10', // veteran, 10%+ service-connected disability, s.196.24 (the smallest veteran exemption)
    disabled: 'disabled', // totally and permanently disabled, s.196.202
    widow: 'widow', // widow or widower, s.196.202
    responder: 'firstResponder', // first responder disabled in the line of duty, s.196.102
    none: null,
  };
  // MAP[step][answer] is the inputs that answer sets: an object, or a function of all the answers.
  const MAP = {
    q1: { 300000: { price: 300000 }, 400000: { price: 400000 }, 500000: { price: 500000 }, 750000: { price: 750000 }, 1000000: { price: 1000000 }, typed: (a) => (Number(a.q1price) > 0 ? { price: Number(a.q1price) } : {}) },
    q2: { yes: { homestead: true }, no: { homestead: false } },
    // ponytail: four county rates in calc.js; Hillsborough, Orange and the rest use "other" (an assumed rate) until
    // rules/florida-counties.json has every county's millage.
    q3: { 'miami-dade': { county: 'miami-dade' }, broward: { county: 'broward' }, 'palm-beach': { county: 'palm-beach' }, hillsborough: { county: 'other' }, orange: { county: 'other' }, other: (a) => ({ county: KNOWN.includes(a.q3c) ? a.q3c : 'other' }) },
    q4: { 3.5: pct(3.5), 5: pct(5), 10: pct(10), 20: pct(20), unsure: {} },
    // A house has no HOA fee; a condo or townhouse keeps the assumed fee.
    q5: { house: { hoa: 0 }, condo: {} },
    q6: Object.fromEntries(Object.entries(EX).map(([k, ex]) => [k, ex ? { exemptions: { [ex]: true } } : {}])),
  };
  // The question each Step asks applies only when its test passes: exemptions are for a main home.
  const applies = (step, a) => step !== 'q6' || a.q2 === 'yes';

  // answers: { q1: '300000', q1price, q2: 'yes', q3, q3c, q4, q5, q6: ['senior', …] }. Unknown answers are ignored.
  function fromAnswers(a) {
    const out = {};
    for (const step of Object.keys(MAP)) {
      if (a[step] == null || !applies(step, a)) continue;
      for (const v of [].concat(a[step])) {
        const m = MAP[step][v];
        const set = typeof m === 'function' ? m(a) : m || {};
        Object.assign(out, set, set.exemptions ? { exemptions: { ...out.exemptions, ...set.exemptions } } : {});
      }
      // An answered exemption Step sets every box it shows: unchecked means no.
      if (step === 'q6') out.exemptions = Object.fromEntries(Object.values(EX).filter(Boolean).map((k) => [k, !!out.exemptions?.[k]]));
    }
    return out;
  }
  const toInput = (a, base = DEFAULTS) => { const p = fromAnswers(a); return { ...base, ...p, exemptions: { ...base.exemptions, ...p.exemptions } }; };
  // The Advanced fields a buyer would want to check, by what the answers left as our assumption.
  const NAMES = { price: 'price', homestead: 'main home', county: 'county', down: 'down payment', hoa: 'HOA fee', rate: 'interest rate', insurance: 'insurance', otherFees: 'lender fees' };
  function assumed(a) {
    const p = fromAnswers(a);
    const out = Object.keys(NAMES).filter((k) => !(k in p)).map((k) => NAMES[k]);
    if (p.county === 'other') out.push('tax rate');
    return out;
  }

  const api = { DEFAULTS, MAP, applies, fromAnswers, toInput, assumed };
  if (typeof module !== 'undefined') module.exports = api;
  else window.FLQuick = api;
})();
