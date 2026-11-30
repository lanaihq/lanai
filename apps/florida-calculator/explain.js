// Every number answers six questions: what, why, how, who, change, when.
// Pure data in, strings out. The page renders explainReport() through toHtml() and computes nothing itself.
// Rule-backed lines take their six answers from the rule's `explain` templates (rules/*.json);
// lines with no rule behind them (what you typed in, sums) use BUILTIN below.
(function (root) {
  const calc = typeof module !== 'undefined' ? require('./calc.js') : root.FLCalc;

  const SIX = ['what', 'why', 'how', 'who', 'change', 'when'];
  const QUESTIONS = {
    what: 'What is it?', why: 'Why do you pay it?', how: 'How is it computed?',
    who: 'Who gets the money?', change: 'Can you change it?', when: 'When does it change?',
  };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const round2 = (v) => Math.round(v * 100) / 100;
  const money = (v) => `${v < 0 ? '-' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const num = (v, digits = 4) => String(+v.toFixed(digits));
  const pct = (fraction, digits = 2) => `${num(fraction * 100, digits)}%`;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const fmtDate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return `${MONTHS[m - 1]} ${d}, ${y}`;
  };
  const addMonths = (iso, k) => {
    const [y, m, d] = iso.split('-').map(Number);
    const t = y * 12 + (m - 1) + k;
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-${String(Math.min(d, 28)).padStart(2, '0')}`;
  };

  // Fill {name} placeholders. A placeholder with no value is a bug in the template or the line: throw, never print a hole.
  function fill(template, vars) {
    const out = template.replace(/\{(\w+)\}/g, (_, k) => {
      if (!(k in vars) || vars[k] === undefined || vars[k] === null) throw new Error(`unfilled placeholder {${k}} in "${template}"`);
      return String(vars[k]);
    });
    if (/[{}]/.test(out)) throw new Error(`stray brace in "${out}"`);
    return out;
  }

  // Dated changes that touch these rules after `today`: a rule taking effect, a sunset, a scheduled step.
  function changeEvents(ids, R, today) {
    const events = [];
    for (const id of new Set(ids)) {
      const r = R[id];
      if (!r || !['law', 'adopted-not-yet-effective'].includes(r.status)) continue;
      if (r.effective && r.effective > today) events.push({ date: r.effective, text: `${r.title} takes effect`, ruleId: id });
      if (r.sunset && r.sunset > today) events.push({ date: r.sunset, text: `${r.title} ends`, ruleId: id });
      const steps = r.value && r.value.nonSchoolByTaxYear;
      if (steps) for (const [y, v] of Object.entries(steps)) {
        if (`${y}-01-01` > today) events.push({ date: `${y}-01-01`, text: `the non-school homestead exemption reaches ${money(v)}`, ruleId: id });
      }
    }
    return events.sort((a, b) => a.date.localeCompare(b.date) || a.text.localeCompare(b.text));
  }

  function nextText(events) {
    if (!events.length) return 'No change scheduled.';
    const date = events[0].date;
    return `Next change on ${fmtDate(date)}: ${events.filter((e) => e.date === date).map((e) => e.text).join('; ')}.`;
  }

  // Lines with no rule behind the math. Same six keys, same placeholders.
  const BUILTIN = {
    principalInterest: {
      what: 'The part of your payment that repays the loan and pays the lender its interest.',
      why: 'You borrowed the money, and the loan contract says how it is repaid. This is a contract term, not a tax.',
      how: '{detail}',
      who: 'Your lender. Interest is its pay; principal reduces what you still owe.',
      change: 'Yes. A lower rate, a longer term or a bigger down payment lowers it. Compare offers from several lenders.',
      when: 'Fixed for the life of a fixed-rate loan. An adjustable-rate loan resets on its own schedule.',
    },
    propertyTax: {
      what: 'One twelfth of the yearly property tax bill, which most lenders collect with your payment.',
      why: 'Florida counties tax real property every year, and an escrow account spreads the bill over twelve months.',
      how: '{detail}',
      who: 'The county tax collector, who splits it between the county, the school board, the city and special districts.',
      change: 'Yes, through exemptions (see the lines below) and by appealing the assessed value. Exemption applications are due March 1 of the tax year.',
      when: '{next}',
    },
    annualTax: {
      what: 'The property tax bill for the first full year after you buy, after exemptions.',
      why: 'Florida counties tax real property every year; the bill arrives in November.',
      how: '{detail}',
      who: 'The county tax collector, for the county, the school board, the city and special districts.',
      change: 'Yes: exemptions lower it, and the November discount trims what you pay. Apply by March 1 of the tax year.',
      when: '{next}',
    },
    insurance: {
      what: 'Homeowner or condo-unit insurance against fire, wind and other covered damage.',
      why: 'Lenders require hazard coverage on a financed home. The law does not set the price.',
      how: '{detail}',
      who: 'Your insurance company.',
      change: 'Yes. Compare quotes, raise the deductible, and ask for wind-mitigation credits.',
      when: 'Renews every year, and the price can change at each renewal.',
    },
    flood: {
      what: 'Flood insurance, which standard homeowner policies exclude.',
      why: 'A lender requires it when the home is in a mapped high-risk flood zone. Outside one it is your choice.',
      how: '{detail}',
      who: 'The National Flood Insurance Program or a private flood insurer.',
      change: 'Yes. Compare the federal program with private quotes, and check the parcel on the FEMA flood map.',
      when: 'Renews every year; rates follow the insurer\'s rating each renewal.',
    },
    hoa: {
      what: 'The recurring fee your condo or homeowners association charges all owners.',
      why: 'Buying into an association binds you to its declaration, which sets the fee. The law does not set the amount.',
      how: '{detail}',
      who: 'The association, which pays for upkeep, insurance, reserves and management.',
      change: 'Only through the association: owners vote on budgets. Read the budget and reserve study before you buy.',
      when: 'The board resets it with each yearly budget and can add special assessments.',
    },
    cushion: {
      what: 'Money you set aside each month for a possible special assessment from your association.',
      why: 'Your own choice. Florida condo owners have faced large assessments for repairs and reserves.',
      how: '{detail}',
      who: 'Nobody: it stays yours until an assessment arrives.',
      change: 'Yes, set it to any amount you like.',
      when: 'No change scheduled; it only moves when you change it.',
    },
    pmi: {
      what: 'Private mortgage insurance, which protects the lender when you put down less than 20%.',
      why: 'Conventional lenders require it above 80% loan-to-value, under the lender\'s and the agencies\' rules.',
      how: '{detail}',
      who: 'A private mortgage insurer, paid through your lender.',
      change: 'Yes. A bigger down payment avoids it, and lenders quote different PMI rates.',
      when: 'On a conventional loan for a primary home, it ends on its own when your balance reaches 78% of the original value, about {pmiEnd} ({pmiMonths} months after closing) if you pay on schedule. Other loans and second homes can differ, and this rule is not yet verified against the official text.',
    },
    pmiNone: {
      what: 'Private mortgage insurance, which protects the lender when you put down less than 20%.',
      why: 'Conventional lenders require it only above 80% loan-to-value.',
      how: '{detail}',
      who: 'Nobody: no PMI applies at this down payment.',
      change: 'Not needed. It would apply if the down payment fell below 20%.',
      when: 'No change scheduled; there is no PMI to end.',
    },
    monthlyTotal: {
      what: 'Everything you pay each month for the home, added up.',
      why: 'It is the sum of the lines above, so you can compare it with your budget.',
      how: '{detail}',
      who: 'The lender, the tax collector, insurers and the association, each for its own line.',
      change: 'Yes, through every line above.',
      when: '{next}',
    },
    down: {
      what: 'The part of the price you pay in cash instead of borrowing.',
      why: 'Lenders require a minimum down payment by loan and occupancy type. Above that it is your choice.',
      how: '{detail}',
      who: 'The seller, through the closing agent.',
      change: 'Yes. A larger down payment lowers the loan, the taxes on the note and any PMI.',
      when: 'Fixed at closing.',
    },
    otherFees: {
      what: 'Everything else due at closing: lender fees, appraisal, recording and prepaid items.',
      why: 'Each service is charged by whoever provides it. The law does not set one figure.',
      how: '{detail}',
      who: 'The lender, appraiser, county recorder and the closing agent.',
      change: 'Partly. Compare lender fees, and ask the lender for a Loan Estimate to shop with.',
      when: 'Fixed at closing.',
    },
    cashToClose: {
      what: 'The total cash you bring to the closing table.',
      why: 'It is the down payment plus the closing costs you owe as the buyer.',
      how: '{detail}',
      who: 'The closing agent, who pays the seller, the state, the county, the lender and the title insurer.',
      change: 'Yes, through the down payment and each closing line above.',
      when: '{next}',
    },
  };

  // Ownership timeline of PMI: months until the balance reaches 78% of the original value, on schedule.
  function pmiMonths(loan, annualRatePct, years, price) {
    const n = years * 12;
    const r = annualRatePct / 100 / 12;
    const pay = calc.monthlyPI(loan, annualRatePct / 100, years);
    let balance = loan;
    for (let k = 1; k <= n; k += 1) {
      balance = r === 0 ? balance - pay : balance * (1 + r) - pay;
      if (balance <= price * 0.78) return k;
    }
    return n;
  }

  function tierParts(amount, tiers) {
    const parts = [];
    let floor = 0;
    for (const [cap, perThousand] of tiers) {
      if (amount <= floor) break;
      const top = cap ?? Infinity;
      const slice = Math.min(amount, top) - floor;
      parts.push(`${money(slice)} × ${money(perThousand)} per $1,000 = ${money(round2((slice / 1000) * perThousand))}`);
      floor = top;
    }
    return parts;
  }

  // The state an exemption left behind, as the sentence "how" prints.
  function exemptionDetail(e, ctx) {
    const n = e.next;
    const schoolTaxable = n.full ? 0 : Math.max(ctx.assessed - n.schoolEx, 0);
    const nonSchoolTaxable = n.full || n.nonSchoolZero ? 0 : Math.max(ctx.assessed - n.nonSchoolEx, 0);
    let text = `Taxable value for the school levy (${num(ctx.school)} mills): ${money(ctx.assessed)} - ${money(n.schoolEx)} = ${money(schoolTaxable)}. `
      + `For the other levies (${num(ctx.nonSchoolMills)} mills): ${money(ctx.assessed)} - ${money(n.nonSchoolEx)} = ${money(nonSchoolTaxable)}.`;
    if (n.full) text += ' This exemption removes the whole bill.';
    if (n.discount) text += ` Then the tax is cut by ${pct(n.discount, 0)}.`;
    if (n.deployed) text += ` Then the tax is cut by ${pct(n.deployed)} (days deployed ÷ 365).`;
    return `${text} Tax goes from ${money(e.before)} to ${money(e.after)}, saving ${money(e.savings)}.`;
  }

  function buildLines(input, result, trace, county) {
    const m = result.monthly;
    const t = result.propertyTax;
    const c = result.closing;
    const loan = result.loan;
    const rate = input.rate;
    const term = input.term;
    const pmiRate = input.pmiRate ?? 0.5;
    const singleFamily = input.singleFamily ?? true;
    const lines = [];
    const add = (section, key, label, amount, extra) => lines.push({ section, key, label, amount, ruleId: null, related: [], vars: {}, ...extra });

    // Monthly
    const n = term * 12;
    const r = rate / 100 / 12;
    add('monthly', 'principalInterest', 'Principal & interest', m.principalInterest, {
      template: BUILTIN.principalInterest,
      vars: {
        detail: loan
          ? `Monthly rate r = ${num(rate, 4)}% ÷ 12 = ${num(r * 100, 6)}%, over n = ${term} × 12 = ${n} payments. ${money(loan)} × r ÷ (1 - (1 + r)^-n) = ${money(m.principalInterest)}.`
          : `There is no loan to repay, so the payment is ${money(m.principalInterest)}.`,
      },
    });
    add('monthly', 'propertyTax', 'Property tax', m.propertyTax, {
      ruleId: 'trim',
      template: BUILTIN.propertyTax,
      related: ['homestead-base', 'const-2026-homestead'],
      vars: { detail: `${money(t.annual)} of tax for ${t.taxYear} ÷ 12 months = ${money(m.propertyTax)}.` },
    });
    add('monthly', 'insurance', 'Home insurance', m.insurance, {
      template: BUILTIN.insurance,
      vars: { detail: `You entered ${money(m.insurance)} a month (${money(round2(m.insurance * 12))} a year). Nothing is calculated.` },
    });
    add('monthly', 'hoa', 'HOA / condo fee', m.hoa, {
      template: BUILTIN.hoa,
      vars: { detail: `You entered ${money(m.hoa)} a month (${money(round2(m.hoa * 12))} a year). Nothing is calculated.` },
    });
    add('monthly', 'flood', 'Flood insurance', m.flood, {
      template: BUILTIN.flood,
      vars: { detail: `You entered ${money(m.flood)} a month (${money(round2(m.flood * 12))} a year). Nothing is calculated.` },
    });
    add('monthly', 'specialAssessmentCushion', 'Special-assessment cushion', m.specialAssessmentCushion, {
      template: BUILTIN.cushion,
      vars: { detail: `You entered ${money(m.specialAssessmentCushion)} a month to set aside. Nothing is calculated.` },
    });
    const pmiStart = result.closingDate;
    if (result.ltv > 0.8) {
      const months = pmiMonths(loan, rate, term, input.price);
      add('monthly', 'pmi', 'PMI', m.pmi, {
        ruleId: 'pmi-automatic-termination',
        template: BUILTIN.pmi,
        vars: {
          detail: `${money(loan)} × ${num(pmiRate)}% a year ÷ 12 months = ${money(m.pmi)}. Your loan is ${pct(result.ltv, 1)} of the price, above 80%, so PMI applies.`,
          pmiEnd: fmtDate(addMonths(pmiStart, months)),
          pmiMonths: months,
        },
        pmiEvent: { date: addMonths(pmiStart, months), text: `PMI may end (conventional loan, primary home, payments current; unverified rule): the balance reaches 78% of the original value, about ${months} months after closing` },
      });
    } else {
      add('monthly', 'pmi', 'PMI (none at 20%+ down)', m.pmi, {
        ruleId: 'pmi-automatic-termination',
        template: BUILTIN.pmiNone,
        vars: { detail: `Your loan is ${pct(result.ltv, 1)} of the price, at or below 80%, so there is no PMI: ${money(m.pmi)}.` },
      });
    }
    add('monthly', 'monthlyTotal', 'Monthly total', m.total, {
      template: BUILTIN.monthlyTotal,
      vars: { detail: `Principal and interest ${money(m.principalInterest)} + property tax ${money(m.propertyTax)} + insurance ${money(m.insurance)} + HOA ${money(m.hoa)} + flood ${money(m.flood)} + cushion ${money(m.specialAssessmentCushion)} + PMI ${money(m.pmi)} = ${money(m.total)}.` },
      related: ['homestead-base', 'const-2026-homestead'],
    });

    // Property tax
    const nonSchoolMills = round2((t.millage - t.school) * 10000) / 10000;
    const schoolPart = round2((t.assessed * t.school) / 1000);
    const ctx = { assessed: t.assessed, school: t.school, nonSchoolMills };
    add('ptax', 'grossTax', `Gross tax, ${t.taxYear} (${num(t.millage)} mills on ${money(t.assessed)})`, t.gross, {
      ruleId: 'trim',
      vars: {
        assessed: money(t.assessed), millage: num(t.millage), school: num(t.school), nonSchoolMills: num(nonSchoolMills),
        taxYear: t.taxYear, schoolPart: money(schoolPart), nonSchoolPart: money(round2(t.gross - schoolPart)),
      },
    });
    const exemptionVars = {
      taxYear: t.taxYear, fileBy: `March 1, ${t.taxYear}`, assessed: money(t.assessed), millage: num(t.millage), school: num(t.school),
    };
    for (const e of trace.exemptions || []) {
      add('ptax', `exemption-${e.id}`, `Less: ${e.id}`, -e.savings, {
        ruleId: e.id,
        related: e.id === 'homestead-base' ? ['const-2026-homestead', 'dor-indexed-2026'] : e.id === 'const-2026-homestead' ? ['homestead-base'] : [],
        vars: { ...exemptionVars, detail: exemptionDetail(e, ctx) },
        labelFromRule: true,
      });
    }
    add('ptax', 'annualTax', `Tax for ${t.taxYear}`, t.annual, {
      ruleId: 'trim',
      template: BUILTIN.annualTax,
      related: ['homestead-base', 'const-2026-homestead'],
      vars: {
        detail: t.lines.length
          ? `${money(t.gross)} gross - ${money(round2(t.gross - t.annual))} of exemptions = ${money(t.annual)}.`
          : `No exemption applies, so the tax is the gross ${money(t.gross)}.`,
      },
    });
    add('ptax', 'novemberTax', 'If paid in November (4% discount)', t.paidInNovember, {
      ruleId: 'bill-discount',
      vars: { annual: money(t.annual), pct: '4%', taxYear: t.taxYear },
    });

    // Closing
    add('closing', 'down', 'Down payment', result.down, {
      template: BUILTIN.down,
      vars: {
        detail: input.downIsPercent
          ? `${money(input.price)} × ${num(input.down)}% = ${money(result.down)}.`
          : `You entered ${money(result.down)}, which is ${pct(input.price ? result.down / input.price : 0, 1)} of the ${money(input.price)} price.`,
      },
    });
    add('closing', 'noteDocStamps', 'Doc stamps on the note', c.noteDocStamps, {
      ruleId: 'note-doc-stamps',
      vars: { units: Math.round(c.noteDocStamps / 0.35).toLocaleString('en-US'), loan: money(loan), per100: money(0.35) },
    });
    add('closing', 'intangibleTax', 'Intangible tax on the mortgage', c.intangibleTax, {
      ruleId: 'intangible-tax',
      vars: { loan: money(loan), rateText: '0.2%', mills: '2 mills' },
    });
    add('closing', 'lenderTitle', "Lender's title policy", c.lenderTitle, {
      ruleId: 'title-rates',
      vars: {
        policy: "lender's", covers: 'the lender against defects in the title',
        detail: loan ? `Flat premium for a lender's policy issued together with the owner's policy: ${money(c.lenderTitle)}.` : `No loan, so no lender's policy: ${money(c.lenderTitle)}.`,
      },
    });
    add('closing', 'ownerTitle', "Owner's title policy (county custom)", c.ownerTitle, {
      ruleId: 'title-rates',
      vars: { policy: "owner's", covers: 'you, the owner, against defects in the title', ownerPolicyCounty: county.name },
      ownerSide: 'buyer',
    });
    add('closing', 'otherFees', 'Other closing fees', c.otherFees, {
      template: BUILTIN.otherFees,
      vars: { detail: `You entered ${money(c.otherFees)}. Nothing is calculated.` },
    });
    add('closing', 'cashToClose', 'Cash to close', result.cashToClose, {
      template: BUILTIN.cashToClose,
      vars: { detail: `Down payment ${money(result.down)} + buyer closing costs ${money(result.buyerClosing)} = ${money(result.cashToClose)}.` },
      related: ['const-2026-homestead'],
    });

    // Seller
    const sellerDeed = result.sellerCustomary.deedDocStamps;
    const units = Math.ceil(input.price / 100);
    if (input.county === 'miami-dade') {
      add('seller', 'deedDocStamps', 'Doc stamps on the deed', sellerDeed, {
        ruleId: 'miami-dade-deed',
        related: ['miami-dade-surtax', 'miami-dade-surtax-sfr'],
        deed: { units, singleFamily },
      });
    } else {
      add('seller', 'deedDocStamps', 'Doc stamps on the deed', sellerDeed, {
        ruleId: 'deed-doc-stamps',
        vars: { units: units.toLocaleString('en-US'), price: money(input.price), per100: money(0.7) },
      });
    }
    add('seller', 'sellerOwnerTitle', "Owner's title policy", result.sellerCustomary.ownerTitle, {
      ruleId: 'title-rates',
      vars: { policy: "owner's", covers: 'the buyer against defects in the title', ownerPolicyCounty: county.name },
      ownerSide: 'seller',
    });
    return lines;
  }

  // Per-rule values are read from the rules themselves, so a changed rate changes the explanation too.
  function enrich(line, R, input, result, county) {
    const out = { ...line, vars: { ...line.vars } };
    const rule = R[line.ruleId];
    if (line.key === 'noteDocStamps') out.vars.per100 = money(rule.value.per100);
    if (line.key === 'intangibleTax') {
      out.vars.rateText = pct(rule.value.rate);
      out.vars.mills = `${num(rule.value.rate * 1000)} mills`;
    }
    if (line.key === 'deedDocStamps' && input.county !== 'miami-dade') out.vars.per100 = money(rule.value.per100);
    if (line.key === 'deedDocStamps' && input.county === 'miami-dade') {
      const surtax = R['miami-dade-surtax'];
      const units = Math.ceil(input.price / 100);
      const per100 = rule.value.per100;
      const deedPart = round2(units * per100);
      const applies = !line.deed.singleFamily && calc.active(surtax, result.closingDate);
      out.vars.units = units.toLocaleString('en-US');
      out.vars.per100 = money(per100);
      out.vars.surtaxRate = money(surtax.value.per100);
      out.vars.deedPart = money(deedPart);
      out.vars.surtaxText = applies
        ? ` Plus the surtax: ${units.toLocaleString('en-US')} × ${money(surtax.value.per100)} = ${money(round2(units * surtax.value.per100))}.`
        : ` The ${money(surtax.value.per100)} surtax does not apply: a condo, co-op or single-family deed is exempt.`;
    }
    if (line.key === 'lenderTitle' && rule) out.vars.detail = result.loan
      ? `Flat premium for a lender's policy issued together with the owner's policy: ${money(rule.value.simultaneousLender)}.`
      : out.vars.detail;
    if (line.ownerSide) {
      const premium = calc.titlePremium(input.price, rule.value.tiers);
      const parts = tierParts(input.price, rule.value.tiers).join('; ');
      const buyerPays = county.buyerPaysOwnerTitle;
      const payer = line.ownerSide === 'buyer' ? buyerPays : !buyerPays;
      const full = `Promulgated premium by price tier: ${parts}. Premium ${money(round2(premium))}.`;
      out.vars.detail = payer
        ? `${full} In ${county.name} custom is that the ${line.ownerSide} pays it: ${money(line.amount)}.`
        : `In ${county.name} custom is that the ${line.ownerSide === 'buyer' ? 'seller' : 'buyer'} pays the owner's policy, so this line is ${money(0)} for the ${line.ownerSide}. (The premium would be ${money(round2(premium))}.)`;
    }
    return out;
  }

  function explainWith(line, R, today) {
    const rule = line.ruleId ? R[line.ruleId] : null;
    if (line.ruleId && !rule) throw new Error(`line ${line.key}: unknown rule ${line.ruleId}`);
    const template = line.template || (rule && rule.explain);
    if (!template) throw new Error(`line ${line.key}: no template`);
    for (const k of SIX) if (typeof template[k] !== 'string' || !template[k].trim()) throw new Error(`line ${line.key}: ${rule && !line.template ? `${rule.id}.` : ''}explain.${k} is missing`);
    const events = changeEvents([line.ruleId, ...(line.related || [])].filter(Boolean), R, today);
    const vars = { amount: money(Math.abs(line.amount)), next: nextText(events), ...line.vars };
    const answers = {};
    for (const k of SIX) answers[k] = fill(template[k], vars);
    const label = line.labelFromRule && rule ? `Less: ${rule.title}` : line.label;
    return {
      ...line,
      label,
      answers,
      source: rule ? { citation: rule.citation, url: rule.url, title: rule.title } : null,
      events,
    };
  }

  function explainLine(line, rules, today) {
    return explainWith(line, calc.indexRules(rules), today);
  }

  function explainReport(input, rules, today) {
    const R = calc.indexRules(rules);
    const trace = {};
    const result = calc.calculate(input, rules, trace);
    const county = calc.COUNTIES[input.county] || calc.COUNTIES.other;
    const raw = buildLines(input, result, trace, county).map((l) => enrich(l, R, input, result, county));
    const lines = raw.map((l) => explainWith(l, R, today));

    const m = result.monthly;
    const interest = m.principalInterest && input.rate ? round2((result.loan * input.rate) / 100 / 12) : 0;
    const candidates = [
      ['principal', 'Principal (builds equity)', round2(m.principalInterest - interest), true],
      ['interest', 'Interest', interest, false],
      ['tax', 'Property tax', m.propertyTax, false],
      ['insurance', 'Insurance (home + flood)', round2(m.insurance + m.flood), false],
      ['pmi', 'PMI', m.pmi, false],
      ['hoa', 'HOA / condo fee', m.hoa, false],
      ['reserves', 'Special-assessment cushion', m.specialAssessmentCushion, false],
    ].filter(([, , amount]) => amount !== 0);
    const total = m.total;
    const parts = candidates.map(([key, label, amount, buildsEquity]) => ({
      key, amount, buildsEquity, share: total ? (amount / total) * 100 : 0, label: `${label}: ${money(amount)}`,
    }));
    const notLoan = total ? ((total - m.principalInterest) / total) * 100 : 0;
    const bar = {
      parts,
      total,
      headline: `${Math.round(notLoan)}% of your payment is not your loan: tax, insurance, HOA, PMI and reserves add ${money(round2(total - m.principalInterest))} a month.`,
    };

    const ids = lines.flatMap((l) => [l.ruleId, ...(l.related || [])]).filter(Boolean);
    const seen = new Set();
    const timeline = [];
    const push = (e) => {
      const k = `${e.date}|${e.text}`;
      if (!seen.has(k)) { seen.add(k); timeline.push({ date: e.date, text: e.text, ruleId: e.ruleId || null }); }
    };
    changeEvents(ids, R, today).forEach(push);
    for (const l of raw) if (l.pmiEvent && l.pmiEvent.date > today) push(l.pmiEvent);
    timeline.sort((a, b) => a.date.localeCompare(b.date) || a.text.localeCompare(b.text));

    const titles = { monthly: 'Monthly payment', ptax: 'Property tax, first full year', closing: 'Cash to close (buyer)', seller: 'Customarily paid by the seller' };
    const sections = Object.entries(titles).map(([id, title]) => ({ id, title, lines: lines.filter((l) => l.section === id) }));
    return { result, lines, sections, bar, timeline, today };
  }

  // Markup only. Native <details> keeps it keyboard and screen-reader friendly; the bar always has its numbers as text.
  function toHtml(report) {
    const line = (l) => `<li><details data-key="${esc(l.key)}"><summary><span>${esc(l.label)}</span><span class="amt">${esc(money(l.amount))}</span></summary><dl>`
      + SIX.map((k) => `<dt>${QUESTIONS[k]}</dt><dd>${esc(l.answers[k])}${k === 'why' && l.source ? ` <a href="${esc(l.source.url)}" rel="noopener">${esc(l.source.citation)}</a>` : ''}</dd>`).join('')
      + '</dl></details></li>';
    const bar = report.bar;
    const segs = bar.parts.map((p) => `<span class="seg ${p.buildsEquity ? 'equity' : 'cost'}" style="width:${p.share.toFixed(2)}%"></span>`).join('');
    const legend = bar.parts.map((p) => `<li><span class="key ${p.buildsEquity ? 'equity' : 'cost'}"></span>${esc(p.label)} (${p.share.toFixed(1)}%)</li>`).join('');
    return `<h2>Where your monthly dollar goes</h2><p class="headline">${esc(bar.headline)}</p>`
      + `<div class="bar" role="img" aria-label="${esc(bar.parts.map((p) => `${p.label}, ${p.share.toFixed(1)} percent`).join('; '))}">${segs}</div>`
      + `<ul class="legend">${legend}</ul>`
      + report.sections.map((s) => `<h2>${esc(s.title)}</h2><ul class="lines">${s.lines.map(line).join('')}</ul>`).join('')
      + '<h2>What changes over time</h2>'
      + (report.timeline.length
        ? `<ol class="timeline">${report.timeline.map((e) => `<li><time datetime="${esc(e.date)}">${esc(fmtDate(e.date))}</time> ${esc(e.text)}</li>`).join('')}</ol>`
        : '<p class="interlace-muted">No scheduled change touches this home.</p>');
  }

  const api = { explainLine, explainReport, toHtml, fill, esc, money, fmtDate, changeEvents, SIX, QUESTIONS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.FLExplain = api;
})(typeof window !== 'undefined' ? window : globalThis);
