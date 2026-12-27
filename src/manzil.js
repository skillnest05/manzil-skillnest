/* Plans and moments, built on engine.js. Every rupee shown in the app and the deck comes from here. */
(function (root) {
  const E = typeof module !== 'undefined' ? require('./engine.js') : root.Manzil;
  const inr = x => { const s = String(Math.round(Math.abs(x))); const h = s.slice(0, -3), t = s.slice(-3); return (x < 0 ? '-' : '') + '₹' + (h ? h.replace(/\B(?=(\d\d)+$)/g, ',') + ',' : '') + t; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = m => MON[m % 12] + ' ' + (2027 + Math.floor(m / 12));       // month 0 = January 2027
  const AARAV = { name: 'Aarav', item: 'bike', price: 120000, infl: 0.05, months: 24, start: 40000, sip: 3000, income: 35000 };
  const mix = l => { const t = l.savings + l.debt + l.equity; return { savings: l.savings / t, debt: l.debt / t, equity: l.equity / t, total: t }; };

  // All-equity path from value v, for the "friend's tip" comparison
  function equityFrom(v, sip, from, to, rateOf, shock) {
    let P = v, I = 0; const log = [v];
    for (let m = from + 1; m <= to; m++) {
      I += P * rateOf(m) / 12; const j = shock ? shock(m) : 0; P *= 1 + j; I *= 1 + j; P += sip;
      if (m % 12 === 0) { P += I; I = 0; } log.push(P + I);
    }
    return { end: P + I, log };
  }

  function buildPlan(input) {
    const g = Object.assign({}, AARAV, input), T = g.months;
    const target = E.priceAt(g.price, g.infl, T), priceIn = m => E.priceAt(g.price, g.infl, m);
    const s = { start: g.start, months: T, equity: 0, cash: E.RULES.cashStart };
    const exact = E.solveSip(s, target), sip = E.roundUp(exact);
    const steady = E.simulate({ ...s, sip });
    const now = E.simulate({ ...s, sip: g.sip });
    const debtOnly = E.simulate({ start: g.start, sip: g.sip, months: T, cash: 0, glide: false }).end;
    const savingsOnly = E.simulate({ start: g.start, sip: g.sip, months: T, cash: 1, glide: false }).end;
    let wait = null; for (let m = T; m <= 72; m++) if (E.simulate({ ...s, sip: g.sip, months: m }).end >= priceIn(m)) { wait = m; break; }
    const lim = E.equityLimit({ left: T, corpus: g.start, repairPerMonth: 500, repairMonths: 6 });
    const st = { start: g.start, months: T, sip: g.sip, cash: E.RULES.cashStart, equity: lim.share };
    const at = r => E.simulate(st, { rate: a => a === 'equity' ? r : E.RATES[a] }).end;
    return { g, T, target, priceIn, sip, exact, steady, now, debtOnly, savingsOnly, wait, lim, stretch: { share: lim.share, lo: at(-.2), hi: at(.2) },
      affordable: sip <= g.income * 0.2, base: s };
  }

  const alloc = (savings, debt, equity) => ({ savings, debt, equity });
  const NINETY = alloc(.1, .9, 0), ALLEQ = alloc(0, 0, 1);

  function moments(p, path) {
    const { g, T, target, base, sip, steady } = p, it = g.item, L = steady.log, out = {};
    const fix = (from, tgt, o = {}, months = T, before = () => sip) => { let lo = 0, hi = tgt; for (let i = 0; i < 50; i++) { const x = (lo + hi) / 2; E.simulate({ ...base, months }, { ...o, sip: m => m >= from ? x : before(m) }).end >= tgt ? hi = x : lo = x; } return hi; };
    const firstMonth = (sipOf, price) => { for (let m = T; m <= T + 36; m++) if (E.simulate({ ...base, months: m }, { sip: sipOf }).end >= price(m)) return m; return null; };
    const at = m => mix(L[m]);

    // --- market dip, 6 months out
    { const m = Math.max(1, T - 6), now = at(m);
      if (path !== 'tip') out.dip = { m, title: 'Shares fell 15%', kind: 'hold', before: now, after: now,
        en: `Share prices fell 15%. Your ${it} money isn't in shares, so your plan hasn't changed. You have ${inr(now.total)} and you're on track for ${when(T)}. There's nothing to do.`,
        hi: `शेयर बाज़ार 15% गिरा है। आपका पैसा शेयरों में नहीं है, इसलिए प्लान पर कोई असर नहीं पड़ा। आपके पास ${inr(now.total)} हैं और आप समय पर हैं। अभी कुछ करने की ज़रूरत नहीं है।`,
        trace: [['AI', 'Spots the fall and finds which goals hold equity'], ['Rule', `Equity in this goal: 0%. Gap to target: none`], ['Rule', 'No gap, so hold'], ['AI', 'Writes a calm note, sent only if the user opens the app or asks']],
        result: `${inr(steady.end)} on the date, target ${inr(target)}` };
      else {
        const v = equityFrom(g.start, g.sip, 0, m, () => .10, k => k === m ? -.15 : 0).end, left = T - m;
        const lock = (s2, mo) => E.simulate({ start: v, months: mo, equity: 0, cash: .1 }, { sip: () => s2 }).end;
        const locked = lock(g.sip, left); let x = 0; { let lo = 0, hi = target; for (let i = 0; i < 50; i++) { const y = (lo + hi) / 2; lock(y, left) >= target ? hi = y : lo = y; } x = E.roundUp(hi); }
        let d = left; while (d < 48 && lock(g.sip, d) < p.priceIn(m + d)) d++;
        const fall = equityFrom(v, g.sip, m, T, () => 0, k => k === m + 1 ? -.15 : 0).end;
        out.dip = { m, title: 'Shares fell 15%', kind: 'move', before: alloc(0, 0, 1), after: NINETY, amount: v,
          en: `Your ${it} money is all in shares, and shares fell 15%. You have ${inr(v)} with ${left} months left. There isn't time to wait for a recovery, so we suggest moving it out of shares now. You'd reach the price in ${when(m + d)} at ${inr(g.sip)} a month.`,
          hi: `आपका सारा पैसा शेयरों में है और शेयर 15% गिरे हैं। आपके पास ${inr(v)} हैं और ${left} महीने बचे हैं। बाज़ार के संभलने का इंतज़ार करने का समय नहीं है, इसलिए हमारा सुझाव है कि पैसा अभी शेयरों से निकाल लें। ${inr(g.sip)} महीना डालते रहें तो ${when(m + d)} तक रकम पूरी हो जाएगी।`,
          gain: `Another fall in shares can’t touch this money`, give: `If shares bounce back quickly, you miss that rise`,
          options: [[`Move to 90% debt, 10% savings and buy in ${when(m + d)}`, `Same ${inr(g.sip)} a month`], [`Move it and keep ${when(T)}`, `Needs ${inr(x)} a month for ${left} months`]],
          trace: [['AI', 'Reads the fall and matches it to this goal'], ['Rule', `${left} months left, so the equity limit is 0%`], ['Rule', `Works out the new date and the top-up needed`], ['AI', 'Explains both options in the user’s language'], ['You', 'Approve, or keep things as they are']],
          result: `${inr(locked)} by ${when(T)}. If shares fell another 15% it would be ${inr(fall)}`, v, locked, need: x, delay: m + d, fall };
      } }

    // --- market rally, halfway
    { const m = Math.round(T / 2), now = at(m);
      const toEq = equityFrom(now.total, sip, m, T, () => -.2).end;
      if (path !== 'tip') out.rally = { m, title: 'Shares are up 25%', kind: 'hold', before: now, after: now,
        en: `Shares are up 25% this year. You don't need that rise: you have ${inr(now.total)} and you're on track. If you moved everything to shares now and they fell 20%, you'd finish about ${inr(Math.round((target - toEq) / 100) * 100)} short.`,
        hi: `इस साल शेयर 25% बढ़े हैं। आपको इसकी ज़रूरत नहीं है: आपके पास ${inr(now.total)} हैं और आप समय पर हैं। अगर अभी सब कुछ शेयरों में डालें और वे 20% गिरें, तो करीब ${inr(Math.round((target - toEq) / 100) * 100)} कम पड़ेंगे।`,
        trace: [['AI', 'Expects a “should I move to equity?” question'], ['Rule', 'Safe money already reaches the target'], ['Rule', 'So more risk buys nothing. Hold'], ['AI', 'Shows what a 20% fall would do to this goal']],
        result: `${inr(steady.end)} on the date, target ${inr(target)}`, toEq };
      else {
        const v = equityFrom(g.start, g.sip, 0, m, () => .25).end, left = T - m;
        const locked = E.simulate({ start: v, sip: g.sip, months: left, equity: 0, cash: .1 }).end;
        const dn = equityFrom(v, g.sip, m, T, () => -.2).end, up = equityFrom(v, g.sip, m, T, () => .1).end, ok = locked >= target;
        out.rally = { m, title: 'Shares are up 25%', kind: 'move', before: ALLEQ, after: NINETY, amount: v,
          en: ok ? `Shares rose 25%, and you now have ${inr(v)}. That's enough: at ${inr(g.sip)} a month, debt and savings alone should take you to ${inr(locked)} by ${when(T)}. Staying in shares could add a little or lose a lot, so we suggest locking it in.`
                 : `Shares rose 25%, and you now have ${inr(v)}. We suggest banking that gain while you have it. You'd still need a top-up to reach ${inr(target)}.`,
          hi: ok ? `शेयर 25% बढ़े और अब आपके पास ${inr(v)} हैं। इतना काफ़ी है: ${inr(g.sip)} महीना डालते रहें तो डेट और सेविंग्स से ही ${when(T)} तक करीब ${inr(locked)} हो सकते हैं। शेयरों में रहने से थोड़ा बढ़ सकता है या बहुत घट सकता है, इसलिए इसे अभी सुरक्षित करने का सुझाव है।`
                 : `शेयर 25% बढ़े और अब आपके पास ${inr(v)} हैं। हमारा सुझाव है कि यह बढ़त अभी सुरक्षित कर लें। ${inr(target)} तक पहुँचने के लिए थोड़ा और जोड़ना होगा।`,
          gain: `A 20% fall would have left you with ${inr(dn)}`, give: `If shares rise 10% more, you miss about ${inr(up - locked)}`,
          options: [['Lock it in: 90% debt, 10% savings', `Keep paying ${inr(g.sip)} a month`], ['Stay in shares', `Could end anywhere from ${inr(dn)} to ${inr(up)}`]],
          trace: [['AI', 'Reads the rally and matches it to this goal'], ['Rule', `Lock-in test: debt and savings now reach ${inr(locked)}, target ${inr(target)}`], ['Rule', ok ? 'Passed, so equity goes to 0%' : 'Not passed, so bank the gain and ask for a top-up'], ['AI', 'Explains what is gained and given up'], ['You', 'Approve, or stay in shares']],
          result: `${inr(locked)} locked in, against ${inr(dn)} after a 20% fall`, v, locked, dn, up };
      } }
    if (path === 'tip') return out;

    // --- the goal gets dearer
    { const m = Math.min(12, Math.round(T / 2)), t2 = E.priceAt(g.price * (1 + 2 * g.infl), g.infl, T - m), now = at(m);
      const gap = t2 - steady.end, ns = E.roundUp(fix(m + 1, t2)), d = firstMonth(() => sip, k => E.priceAt(g.price * (1 + 2 * g.infl), g.infl, k - m));
      out.price = { m, title: `Your ${it} costs more`, kind: 'pay', before: now, after: now,
        en: `Your ${it} went up ${Math.round(g.infl * 200)}% this year, not ${Math.round(g.infl * 100)}%. It should now cost about ${inr(t2)} in ${when(T)}, so you're heading for ${inr(gap)} short. Shares aren't the way to catch up with ${T - m} months left. These are:`,
        hi: `आपकी ${it === 'bike' ? 'बाइक' : 'चीज़'} इस साल ${Math.round(g.infl * 100)}% नहीं, ${Math.round(g.infl * 200)}% महँगी हुई। ${when(T)} तक दाम करीब ${inr(t2)} होगा, यानी ${inr(gap)} कम पड़ेंगे। ${T - m} महीने बचे हैं, इसलिए शेयरों से भरपाई करना ठीक नहीं। ये रास्ते हैं:`,
        gain: `You keep ${when(T)}`, give: `${inr(ns - sip)} more each month`,
        options: [[`Pay ${inr(ns)} a month from now`, `${inr(ns - sip)} more, still ${when(T)}`], [`Keep ${inr(sip)} and buy in ${when(d)}`, `${d - T} months later`], [`Add ${inr(E.roundUp(gap, 100))} once before ${when(T)}`, 'From a bonus, for example']],
        trace: [['AI', 'Tracks this model’s on-road price each month'], ['Rule', `Gap is ${(gap / t2 * 100).toFixed(1)}% of the target, above the 1% trigger`], ['Rule', 'New money goes in the same 90/10 mix. No equity to catch up'], ['AI', 'Explains the three choices'], ['You', 'Choose one, or do nothing']],
        result: `Back on track for ${inr(t2)}`, target: t2, gap, newSip: ns, delay: d };
    }

    // --- RBI cuts the repo rate by 0.5 points
    { const m = Math.max(1, Math.round(T / 4)), now = at(m);
      const e = E.simulate({ ...base, sip }, { rate: (a, k) => a === 'debt' ? (k > m ? .065 : .07) : E.RATES[a] }).end, ok = target - e <= E.RULES.driftTrigger * target;
      out.rate = { m, title: 'RBI cut rates by 0.5 points', kind: 'hold', before: now, after: now,
        en: `The RBI cut interest rates, so debt funds may now earn about 6.5% a year instead of 7%. That costs your plan about ${inr(steady.end - e)}. ${e >= target ? 'Your cushion covers it.' : 'That gap is too small to act on yet.'} There's nothing to do.`,
        hi: `RBI ने ब्याज दर घटाई है, इसलिए डेट फंड अब साल में करीब 7% की जगह 6.5% दे सकते हैं। इससे आपके प्लान में करीब ${inr(steady.end - e)} का फ़र्क पड़ेगा। ${e >= target ? 'आपके प्लान में रखी गुंजाइश इसे संभाल लेगी।' : 'यह फ़र्क अभी बहुत छोटा है।'} अभी कुछ करने की ज़रूरत नहीं है।`,
        trace: [['AI', 'Reads the RBI statement and extracts the change'], ['Rule', `Reruns the plan at 6.5%: ${inr(e)}`], ['Rule', ok ? 'Within the 1% trigger, so hold' : 'Above the 1% trigger, so ask'], ['AI', 'Explains it in two lines']],
        result: `${inr(e)} on the date, target ${inr(target)}`, end: e };
    }

    // --- two months without a job
    { const m = Math.min(12, Math.round(T / 2)), now = at(m), paused = k => k === m + 1 || k === m + 2;
      const e = E.simulate(base, { sip: k => paused(k) ? 0 : sip }).end;
      const ns = E.roundUp(fix(m + 3, target, {}, T, k => paused(k) ? 0 : sip)), d = firstMonth(k => paused(k) ? 0 : sip, k => p.priceIn(k));
      out.job = { m, title: 'No salary for two months', kind: 'pay', before: now, after: now,
        en: `Pause for two months. Your ${inr(now.total)} stays where it is and keeps earning, and your emergency fund is for rent and food, not this. When you're working again, pick one:`,
        hi: `दो महीने किस्त रोक दें। आपके ${inr(now.total)} वहीं रहेंगे और बढ़ते रहेंगे। इमरजेंसी फंड घर के खर्च के लिए है, इसके लिए नहीं। काम दोबारा शुरू होने पर एक रास्ता चुनें:`,
        gain: 'No penalty and nothing sold', give: `${inr(target - e)} to make up later`,
        options: [[`Pause, then keep ${inr(sip)} and buy in ${when(d)}`, `${d - T} months later, no extra cost each month`], [`Pause, then ${inr(ns)} a month`, `Still ${when(T)}`]],
        trace: [['AI', 'Notices the salary credit is missing, if the user has shared bank data, and asks'], ['Rule', 'Two missed payments. Never sell, never touch the emergency fund'], ['Rule', 'Works out the later date and the catch-up amount'], ['You', 'Approve the pause']],
        result: `${inr(e)} by ${when(T)} if nothing else changes`, gap: target - e, newSip: ns, delay: d };
    }

    // --- 20% raise
    { const m = Math.min(12, Math.round(T / 2)), extra = g.income * .2, add = Math.max(500, Math.round(extra / 7 / 500) * 500); let f = T;
      for (let k = m + 1; k <= T; k++) if (E.simulate({ ...base, months: k }, { sip: j => j > m ? sip + add : sip }).end >= p.priceIn(k)) { f = k; break; }
      const now = at(m);
      out.raise = { m, title: 'You got a 20% raise', kind: 'pay', before: now, after: now,
        en: `Congratulations. You're on track, so you don't have to change anything. If you'd like the ${it} sooner, ${inr(add)} more a month gets you there in ${when(f)}, ${T - f} months early. The other ${inr(extra - add)} is yours.`,
        hi: `बधाई हो। आप समय पर हैं, इसलिए कुछ बदलना ज़रूरी नहीं है। अगर जल्दी चाहिए, तो ${inr(add)} महीना और डालें और ${when(f)} तक, यानी ${T - f} महीने पहले, पहुँच जाएँ। बाकी ${inr(extra - add)} आपके हैं।`,
        gain: `${T - f} months sooner`, give: `${inr(add)} of a ${inr(extra)} raise`,
        options: [['Keep the plan as it is', `${inr(sip)} a month, ${when(T)}`], [`Pay ${inr(sip + add)} and finish in ${when(f)}`, 'Moves to savings start earlier too']],
        trace: [['AI', 'Sees a higher salary credit, or the user says so'], ['Rule', 'On track, so no top-up is requested'], ['Rule', 'Shows one optional faster date'], ['You', 'Decide']],
        result: `Finish in ${when(f)} instead of ${when(T)}`, newSip: sip + add, finish: f };
    }

    // --- GST cut on the item, the extra macro factor
    { const m = Math.max(1, Math.round(T * 3 / 8)), f = 1.18 / 1.28, tg = target * f, now = at(m); let k2 = T;
      for (let k = m + 1; k <= T; k++) if (E.simulate({ ...base, sip, months: k }).end >= p.priceIn(k) * f) { k2 = k; break; }
      const ls = E.roundUp(fix(m + 1, tg));
      out.gst = { m, title: `GST on your ${it} was cut`, kind: 'move', before: now, after: now, laterCash: true,
        en: `GST on your ${it} fell from 28% to 18%, so it should cost about 8% less. You can buy it in ${when(k2)}, ${T - k2} months early, or pay less each month. If you go early, we'd start moving money to savings in ${when(k2 - 3)} instead of ${when(T - 3)}.`,
        hi: `आपकी ${it === 'bike' ? 'बाइक' : 'चीज़'} पर GST 28% से घटकर 18% हो गया है, इसलिए दाम करीब 8% कम होना चाहिए। आप इसे ${when(k2)} में, यानी ${T - k2} महीने पहले, ले सकते हैं या हर महीने कम डाल सकते हैं।`,
        gain: `${T - k2} months sooner, at about ${inr(p.priceIn(k2) * f)}`, give: 'Nothing. The price fell',
        options: [[`Buy in ${when(k2)}`, `Keep ${inr(sip)} a month`], [`Pay ${inr(ls)} a month instead`, `Still ${when(T)}`]],
        trace: [['AI', 'Reads the GST notification and maps it to bike goals'], ['Rule', `Target falls to ${inr(tg)}`], ['Rule', 'The date moves up, so the move to savings starts earlier'], ['You', 'Pick a date']],
        result: `Ready in ${when(k2)} instead of ${when(T)}`, target: tg, finish: k2, newSip: ls };
    }

    // --- final stretch: scheduled move to savings
    { const m = Math.max(1, T - 3), pre = E.simulate({ ...base, sip, glide: false }).log[m], b = mix({ ...pre, equity: 0 }), a = at(m), amt = a.savings * a.total - pre.savings;
      out.glide = { m, title: 'Three months to go', kind: 'move', before: b, after: a, amount: amt,
        en: `You're three months from your ${it}. We suggest moving ${inr(amt)} from debt to savings now, and the rest over the next two months. Debt funds can dip for a few weeks. Savings can't.`,
        hi: `आप अपनी ${it === 'bike' ? 'बाइक' : 'चीज़'} से तीन महीने दूर हैं। हमारा सुझाव है कि ${inr(amt)} अभी डेट से सेविंग्स में ले आएँ और बाकी अगले दो महीनों में। डेट फंड कुछ हफ़्तों के लिए गिर सकते हैं, सेविंग्स नहीं।`,
        gain: 'The money is there on the day', give: `About ${inr(E.simulate({ ...base, sip, glide: false }).end - steady.end)} less in returns`,
        options: [[`Move ${inr(amt)} to savings`, 'Then the rest in two steps'], ['Leave it in debt', 'Slightly higher return, small risk of a dip']],
        trace: [['Rule', 'Three months left: savings share goes to one third, then two thirds, then all'], ['AI', 'Picks the time of day the user usually opens the app'], ['You', 'Approve each move']],
        result: `${inr(steady.end)} on the date, target ${inr(target)}` };
    }
    return out;
  }

  // Hindi labels for the approval screen. The main sentence (hi) is written beside the English one above.
  const HM = { Jan: 'जनवरी', Feb: 'फ़रवरी', Mar: 'मार्च', Apr: 'अप्रैल', May: 'मई', Jun: 'जून', Jul: 'जुलाई', Aug: 'अगस्त', Sep: 'सितंबर', Oct: 'अक्टूबर', Nov: 'नवंबर', Dec: 'दिसंबर' };
  const hiDates = t => String(t).replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, k => HM[k]);
  function hindi(x, id, p) {
    const d = m => hiDates(when(m)), T = p.T, sip = x.v ? p.g.sip : p.sip, bike = p.g.item === 'bike' ? 'बाइक' : 'चीज़';
    const H = {
      dip: x.v ? { title: 'शेयर 15% गिरे', options: [[`90% डेट, 10% सेविंग्स में लाएँ, ${d(x.delay)} में खरीदें`, `वही ${inr(sip)} महीना`], [`शेयरों से निकालें, ${d(T)} में ही खरीदें`, `${T - x.m} महीने तक ${inr(x.need)} महीना`]], gain: 'शेयर और गिरें तो भी इस पैसे पर असर नहीं', give: 'शेयर जल्दी चढ़े तो वह बढ़त नहीं मिलेगी' } : { title: 'शेयर 15% गिरे' },
      rally: x.v ? { title: 'शेयर 25% बढ़े', options: [['अभी सुरक्षित करें: 90% डेट, 10% सेविंग्स', `${inr(sip)} महीना डालते रहें`], ['शेयरों में ही रहें', `${inr(x.dn)} से ${inr(x.up)} के बीच कुछ भी हो सकता है`]], gain: `20% गिरावट में ${inr(x.dn)} ही बचते`, give: `शेयर 10% और बढ़े तो करीब ${inr(x.up - x.locked)} कम मिलेंगे` } : { title: 'शेयर 25% बढ़े' },
      price: { title: `${bike} महँगी हो गई`, options: x.newSip && [[`अब से ${inr(x.newSip)} महीना डालें`, `${inr(x.newSip - sip)} ज़्यादा, ${d(T)} में ही`], [`${inr(sip)} ही रखें, ${d(x.delay)} में खरीदें`, `${x.delay - T} महीने बाद`], [`एक बार ${inr(Math.ceil(x.gap / 100) * 100)} जोड़ें`, 'जैसे बोनस से']], gain: `${d(T)} में ही मिलेगी`, give: x.newSip && `हर महीने ${inr(x.newSip - sip)} ज़्यादा` },
      rate: { title: 'RBI ने दर 0.5 अंक घटाई' },
      job: { title: 'दो महीने वेतन नहीं', options: x.newSip && [[`रोकें, फिर ${inr(sip)} रखें, ${d(x.delay)} में खरीदें`, `${x.delay - T} महीने बाद`], [`रोकें, फिर ${inr(x.newSip)} महीना`, `${d(T)} में ही`]], gain: 'कोई जुर्माना नहीं, कुछ बेचना नहीं', give: x.gap && `${inr(x.gap)} बाद में पूरे करने होंगे` },
      raise: { title: 'वेतन 20% बढ़ा', options: x.newSip && [['प्लान वैसा ही रखें', `${inr(sip)} महीना, ${d(T)}`], [`${inr(x.newSip)} डालें, ${d(x.finish)} में पूरा करें`, `${T - x.finish} महीने पहले`]], gain: `${T - x.finish} महीने पहले`, give: x.newSip && `बढ़े वेतन में से ${inr(x.newSip - sip)}` },
      gst: { title: `${bike} पर GST घटा`, options: x.newSip && [[`${d(x.finish)} में खरीदें`, `${inr(sip)} महीना रखें`], [`${inr(x.newSip)} महीना डालें`, `${d(T)} में ही`]], gain: `${T - x.finish} महीने पहले`, give: 'कुछ नहीं, दाम घटा है' },
      glide: { title: 'तीन महीने बाकी', options: x.amount && [[`${inr(x.amount)} सेविंग्स में लाएँ`, 'बाकी दो किस्तों में'], ['डेट में ही रहने दें', 'थोड़ा ज़्यादा रिटर्न, गिरने का थोड़ा जोखिम']], gain: 'उस दिन पैसा तैयार मिलेगा', give: 'रिटर्न थोड़ा कम' }
    }[id];
    return Object.assign({}, x, H, x.options ? {} : { options: undefined, gain: undefined, give: undefined });
  }

  // "Is this tip good for my goal?"
  function tipCheck(p, m) {
    const now = mix(p.steady.log[m]), f = r => equityFrom(now.total, p.sip, m, p.T, () => r).end;
    return { m, now: now.total, plan: p.steady.end, up: f(.10), down: f(-.20), target: p.target };
  }

  const api = { inr, when, AARAV, buildPlan, moments, tipCheck, equityFrom, mix, hindi, hiDates };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(root.Manzil, api);
})(typeof window !== 'undefined' ? window : globalThis);
