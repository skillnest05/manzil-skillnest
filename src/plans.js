/* Plans, events and the words shown to the user. Built on engine.js.
   Every rupee in the app and the deck comes from here. Text is [English, Hindi]. */
(function (root) {
  const E = typeof module !== 'undefined' ? require('./engine.js') : root.Manzil, R = E.RULES;
  const inr = x => { const s = String(Math.round(Math.abs(x))), h = s.slice(0, -3), t = s.slice(-3); return (x < 0 ? '-' : '') + '₹' + (h ? h.replace(/\B(?=(\d\d)+$)/g, ',') + ',' : '') + t; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const HMON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  const year = m => 2027 + Math.floor(m / 12), when = m => `${MON[m % 12]} ${year(m)}`, hwhen = m => `${HMON[m % 12]} ${year(m)}`;   // month 0 = January 2027
  const pc = x => Math.round(x * 100), r100 = x => Math.round(x / 100) * 100;
  const months = n => n === 1 ? '1 month' : `${n} months`, hmonths = n => n === 1 ? '1 महीना' : `${n} महीने`;

  // What people save for: Hindi name, gender for Hindi grammar, and how fast the price usually rises (our assumption, the user can change it)
  const ITEMS = {
    bike: { en: 'bike', hi: 'बाइक', f: 1, rise: .05 }, scooter: { en: 'scooter', hi: 'स्कूटर', rise: .05 }, laptop: { en: 'laptop', hi: 'लैपटॉप', rise: .05 },
    camera: { en: 'camera', hi: 'कैमरा', rise: .05 }, phone: { en: 'phone', hi: 'फ़ोन', rise: .05 }, course: { en: 'course', hi: 'कोर्स', rise: .08 },
    trip: { en: 'trip', hi: 'ट्रिप', f: 1, rise: .06 }, wedding: { en: 'wedding share', hi: 'शादी का खर्च', rise: .07 }, deposit: { en: 'flat deposit', hi: 'घर का डिपॉज़िट', rise: .06 },
    goal: { en: 'goal', hi: 'लक्ष्य', rise: .06 }
  };
  const AARAV = { name: 'Aarav', item: 'bike', price: 120000, infl: .05, months: 24, start: 40000, sip: 3000, income: 35000, varies: false, fund: true, spare: 500, fixed: false };
  const PEOPLE = {
    aarav: AARAV,
    riya: { name: 'Riya', item: 'camera', price: 80000, infl: .05, months: 24, start: 60000, sip: 0, income: 40000, varies: false, fund: true, spare: 500, fixed: true },
    imran: { name: 'Imran', item: 'laptop', price: 45000, infl: .05, months: 12, start: 12000, sip: 2500, income: 22000, varies: true, fund: true, spare: 500, fixed: false },
    kavya: { name: 'Kavya', item: 'wedding', price: 100000, infl: .07, months: 18, start: 30000, sip: 4000, income: 30000, varies: false, fund: false, spare: 0, fixed: true }
  };
  const mix = l => ({ savings: l.savings / l.total, debt: l.debt / l.total, equity: l.equity / l.total, total: l.total });
  const split = (cash, equity = 0) => ({ savings: cash, debt: Math.max(0, 1 - cash - equity), equity });

  // Everything in shares from month `from`: the "friend's tip" path
  function allShares(v, sip, from, to, rateOf, shock) {
    let P = v, I = 0; const log = [v];
    for (let m = from + 1; m <= to; m++) { I += P * rateOf(m) / 12; const j = shock ? shock(m) : 0; P *= 1 + j; I *= 1 + j; P += sip; if (m % 12 === 0) { P += I; I = 0; } log.push(P + I); }
    return { end: P + I, log };
  }

  // Reads the person's situation and lists the ways to reach the goal
  function buildPlan(input) {
    const g = { ...AARAV, ...input }, T = g.months, it = ITEMS[g.item] || ITEMS.goal;
    const target = E.priceAt(g.price, g.infl, T), priceIn = m => E.priceAt(g.price, g.infl, m);
    const lim = E.limits({ left: T, money: g.start, spare: g.spare, varies: g.varies, fund: g.fund, fixed: g.fixed }), floor = lim.floor;
    const own = { start: g.start, months: T, sip: g.sip }, end = (p, o) => E.simulate(p, o).end;
    const need = E.leastPay({ start: g.start, months: T }, target, floor), nowMix = E.pickMix(own, target, floor), enough = nowMix != null;
    const savingsOnly = end({ ...own, cash: 1 }), debtOnly = end({ ...own, cash: 0, glide: false }), ourMix = end({ ...own, cash: floor });
    const reaches = m => end({ start: g.start, sip: g.sip, months: m, cash: floor }, { rate: E.cautious() }) >= priceIn(m);
    const options = [];
    if (enough) {
      options.push({ id: 'keep', sip: g.sip, T, cash: nowMix });
      let s = null; for (let m = 4; m < T; m++) if (reaches(m)) { s = m; break; }
      if (s) options.push({ id: 'sooner', sip: g.sip, T: s, cash: E.pickMix({ ...own, months: s }, priceIn(s), floor) || floor });
      if (need < g.sip) options.push({ id: 'less', sip: need, T, cash: E.pickMix({ ...own, sip: need }, target, floor) || floor });
    } else {
      options.push({ id: 'pay', sip: need, T, cash: E.pickMix({ ...own, sip: need }, target, floor) || floor });
      if (!g.fixed && g.sip > 0) for (let m = T + 1; m <= 60; m++) if (reaches(m)) { options.push({ id: 'wait', sip: g.sip, T: m, cash: floor }); break; }
      const cheap = Math.floor(end({ ...own, cash: floor }, { rate: E.cautious() }) / Math.pow(1 + g.infl, T / 12) / 500) * 500;
      if (cheap >= g.price * .4) options.push({ id: 'cheaper', sip: g.sip, T, cash: floor, price: cheap });
      if (lim.share > 0) { const p = { ...own, cash: floor, equity: lim.share }, at = r => end(p, { rate: (a, m) => a === 'equity' ? r : E.RATES[a] }); options.push({ id: 'shares', sip: g.sip, T, cash: floor, equity: lim.share, lo: at(-.2), hi: at(.2) }); }
    }
    const find = id => options.find(o => o.id === id), payOK = need <= lim.pay * g.income, wait = find('wait');
    const best = enough ? 'keep' : payOK ? 'pay' : wait && wait.T <= T + 12 ? 'wait' : find('cheaper') ? 'cheaper' : 'pay';
    return { g, it, T, target, priceIn, lim, floor, need, enough, savingsOnly, debtOnly, ourMix, short: target - ourMix, options, find, payOK, best };
  }

  // The plan the user picked. Home, events and the tip check all run on this
  function activate(p, id) {
    const o = p.find(id) || p.find(p.best), g = { ...p.g, price: o.price || p.g.price }, T = o.T, priceIn = m => E.priceAt(g.price, g.infl, m);
    const base = { start: g.start, months: T, cash: o.cash, equity: o.equity || 0 }, steady = E.simulate({ ...base, sip: o.sip }), target = priceIn(T);
    return { g, it: p.it, id: o.id, T, sip: o.sip, cash: o.cash, equity: o.equity || 0, floor: p.floor, lim: p.lim, target, priceIn, base, steady, short: Math.max(0, target - steady.end), ownSip: p.g.sip, ownT: p.T };
  }

  function moments(a, path) {
    const { g, it, T, target, base, sip, steady, cash, floor, priceIn } = a, L = steady.log, out = {}, at = m => mix(L[m]);
    const en = it.en, hi = it.hi, your = it.f ? 'आपकी' : 'आपका', dt = [when(T), hwhen(T)], trig = t => R.trigger * t;
    const run = (o, extra = {}) => E.simulate({ ...base, sip, ...extra }, o);
    const payFrom = (from, tgt, before = () => sip, change) => E.roundUp(E.least(x => E.simulate({ ...base, change }, { sip: m => m >= from ? x : before(m), rate: E.cautious() }).end >= tgt, tgt));
    const dateFor = (sipOf, price) => { for (let m = T; m <= T + 36; m++) if (E.simulate({ ...base, months: m }, { sip: sipOf, rate: E.cautious() }).end >= price(m)) return m; return null; };
    const late = n => [`${months(n)} later`, `${hmonths(n)} बाद`], fits = x => x <= a.lim.pay * g.income, floor500 = x => Math.max(0, Math.floor(x / 500) * 500);
    // A fixed date never moves. Any other date moves by a year at most, and only if the user picks that
    const canWait = (d, from) => !g.fixed && d > from && d - from <= R.maxWait, readyAt = g.fixed ? () => target : priceIn;
    const keep = [sip ? `Keep ${inr(sip)}` : 'Add nothing', sip ? `${inr(sip)} ही रखें` : 'और कुछ न डालें'], sameSip = [sip ? `Same ${inr(sip)} a month` : 'Nothing more to pay', sip ? `वही ${inr(sip)} महीना` : 'और कुछ नहीं देना'];

    if (path === 'tip') {                              // the same person, but everything went into shares on a friend's tip
      const s0 = a.ownSip, N = a.ownT, tgt = E.priceAt(g.price, g.infl, N), D = [when(N), hwhen(N)], NEW = split(floor), ALL = split(0, 1);
      const lock = (v, pay, left) => E.simulate({ start: v, sip: pay, months: left, cash: floor }).end;
      { const m = Math.max(1, N - 6), left = N - m, v = allShares(g.start, s0, 0, m, () => .10, k => k === m ? -.15 : 0).end;
        const locked = lock(v, s0, left), need = E.roundUp(E.least(x => lock(v, x, left) >= tgt, tgt)); let d = left; while (d < 60 && lock(v, s0, d) < priceIn(m + d)) d++;
        const fall = allShares(v, s0, m, N, () => 0, k => k === m + 1 ? -.15 : 0).end, B = [when(m + d), hwhen(m + d)], ok = d <= left;
        const less = floor500(E.simulate({ start: v, sip: s0, months: left, cash: floor }, { rate: E.cautious() }).end), same = [s0 ? `Same ${inr(s0)} a month` : 'Nothing more to pay', s0 ? `वही ${inr(s0)} महीना` : 'और कुछ नहीं देना'];
        const oWait = { t: [`Move it, and buy in ${B[0]}`, `निकालें, और ${B[1]} में खरीदें`], d: [`${same[0]}, ${late(d - left)[0]}`, `${same[1]}, ${late(d - left)[1]}`], give: [`${months(d - left)} of waiting, and any quick bounce`, `${hmonths(d - left)} का इंतज़ार, और शेयर चढ़े तो वह बढ़त`] };
        const oPay = { t: [`Move it, and keep ${D[0]}`, `निकालें, और ${D[1]} की तारीख रखें`], d: [`Needs ${inr(need)} a month for ${months(left)}`, `${hmonths(left)} तक ${inr(need)} महीना`], give: [`${inr(need - s0)} more a month, and any quick bounce`, `हर महीने ${inr(need - s0)} ज़्यादा, और शेयर चढ़े तो वह बढ़त`] };
        const oLess = { t: [`Move it, and spend ${inr(less)}`, `निकालें, और ${inr(less)} में काम चलाएँ`], d: [`${same[0]}, still ${D[0]}`, `${same[1]}, ${D[1]} में ही`], give: [`${inr(tgt - less)} less to spend, and any quick bounce`, `खर्च के लिए ${inr(tgt - less)} कम, और शेयर चढ़े तो वह बढ़त`] };
        out.dip = { m, kind: 'move', before: ALL, after: NEW, title: ['Shares fell 15%', 'शेयर 15% गिरे'],
          text: [`Your ${en} money is all in shares, and shares fell 15%. You have ${inr(v)} with ${months(left)} left. There isn't time to wait for a recovery, so we suggest moving it out of shares now.`,
            `आपका सारा पैसा शेयरों में है और शेयर 15% गिरे हैं। आपके पास ${inr(v)} हैं और ${hmonths(left)} बचे हैं। बाज़ार के संभलने का इंतज़ार करने का समय नहीं है, इसलिए पैसा अभी शेयरों से निकालने का सुझाव है।`],
          gain: [`Another fall in shares can't touch this money`, 'शेयर और गिरें तो भी इस पैसे पर असर नहीं'], give: ['If shares bounce back quickly, you miss that rise', 'शेयर जल्दी चढ़े तो वह बढ़त नहीं मिलेगी'],
          options: ok ? [{ t: [`Move to ${pc(1 - floor)}% debt, ${pc(floor)}% savings`, `${pc(1 - floor)}% डेट, ${pc(floor)}% सेविंग्स में लाएँ`], d: [`Still ready in ${D[0]}`, `${D[1]} में ही तैयार`] }]
            : canWait(d, left) ? [oWait, oPay] : !less ? [oPay] : fits(need) ? [oPay, oLess] : [oLess, oPay],
          trace: [['AI', 'Reads the fall and matches it to this goal'], ['Rule', `${months(left)} left, so the limit for shares is 0%`], ['Rule', g.fixed ? 'The date is fixed, so it is never moved. Works out the payment, or a smaller budget' : 'Works out the new date and the payment that keeps the old one'], ['AI', 'Explains both in the user’s language'], ['You', 'Approve, or keep things as they are']], v, locked, need, delay: m + d, fall, target: tgt }; }
      { const m = Math.round(N / 2), left = N - m, v = allShares(g.start, s0, 0, m, () => .25).end, locked = lock(v, s0, left), ok = locked >= tgt;
        const dn = allShares(v, s0, m, N, () => -.2).end, up = allShares(v, s0, m, N, () => .1).end;
        out.rally = { m, kind: 'move', before: ALL, after: NEW, title: ['Shares are up 25%', 'शेयर 25% बढ़े'],
          text: ok ? [`Shares rose 25%, and you now have ${inr(v)}. That's enough: ${s0 ? `at ${inr(s0)} a month` : 'with nothing more added'}, debt funds and savings alone should take you to ${inr(locked)} by ${D[0]}. Staying in shares could add a little or lose a lot, so we suggest locking it in.`,
            `शेयर 25% बढ़े और अब आपके पास ${inr(v)} हैं। इतना काफ़ी है: ${s0 ? `${inr(s0)} महीना डालते रहें तो ` : ''}डेट और सेविंग्स से ही ${D[1]} तक करीब ${inr(locked)} हो सकते हैं। शेयरों में रहने से थोड़ा बढ़ सकता है या बहुत घट सकता है, इसलिए इसे अभी सुरक्षित करने का सुझाव है।`]
            : [`Shares rose 25%, and you now have ${inr(v)}. We suggest banking that gain while you have it. ${s0 ? `At ${inr(s0)} a month` : 'Without adding more,'} you'd still be ${inr(tgt - locked)} short of the price.`,
              `शेयर 25% बढ़े और अब आपके पास ${inr(v)} हैं। यह बढ़त अभी सुरक्षित करने का सुझाव है। ${s0 ? `${inr(s0)} महीना डालने पर भी ` : 'और कुछ न डालें तो '}${inr(tgt - locked)} कम पड़ेंगे।`],
          gain: [`A 20% fall would have left you with ${inr(dn)}`, `20% गिरावट में ${inr(dn)} ही बचते`], give: [`About ${inr(up - locked)} if shares rise 10% more`, `शेयर 10% और बढ़े तो करीब ${inr(up - locked)} कम मिलेंगे`],
          options: [{ t: [`Lock it in: ${pc(1 - floor)}% debt, ${pc(floor)}% savings`, `अभी सुरक्षित करें: ${pc(1 - floor)}% डेट, ${pc(floor)}% सेविंग्स`], d: s0 ? [`Keep paying ${inr(s0)} a month`, `${inr(s0)} महीना डालते रहें`] : ['Nothing more to pay', 'और कुछ नहीं देना'] }, { t: ['Stay in shares', 'शेयरों में ही रहें'], d: [`Could end anywhere from ${inr(dn)} to ${inr(up)}`, `${inr(dn)} से ${inr(up)} के बीच कुछ भी हो सकता है`], after: ALL,
            gain: [`About ${inr(up - locked)} if shares rise 10% more`, `शेयर 10% और बढ़े तो करीब ${inr(up - locked)}`], give: [`A 20% fall leaves you with ${inr(dn)}`, `20% गिरावट में ${inr(dn)} ही बचेंगे`] }],
          trace: [['AI', 'Reads the rally and matches it to this goal'], ['Rule', `Lock-in test: savings and debt funds now reach ${inr(locked)}, the price is ${inr(tgt)}`], ['Rule', ok ? 'Passed, so shares go to 0%' : 'Not passed, so bank the gain and offer a bigger payment'], ['AI', 'Explains what is gained and given up'], ['You', 'Approve, or stay in shares']], v, locked, dn, up, target: tgt }; }
      return out;
    }

    { const m = Math.max(1, T - 6), now = at(m);       // --- shares fall 15%
      const title = ['Shares fell 15%', 'शेयर 15% गिरे'];
      if (!base.equity) out.dip = { m, kind: 'hold', before: now, after: now, title, end: steady.end,
        text: [`Share prices fell 15%. Your ${en} money isn't in shares, so your plan hasn't changed. You have ${inr(now.total)}${a.short > trig(target) ? '' : ` and you're on track for ${dt[0]}`}. There's nothing to do.`,
          `शेयर बाज़ार 15% गिरा है। आपका पैसा शेयरों में नहीं है, इसलिए प्लान पर कोई असर नहीं पड़ा। आपके पास ${inr(now.total)} हैं। अभी कुछ करने की ज़रूरत नहीं है।`],
        trace: [['AI', 'Spots the fall and finds which goals hold shares'], ['Rule', 'Shares in this goal: 0%. Nothing to rerun'], ['Rule', 'No gap, so hold'], ['AI', 'Writes a calm note, shown only if the user opens the app or asks']] };
      else { const hit = run({ shock: k => k === m ? -.15 : 0 }), was = mix(L[m - 1]), cost = steady.end - hit.end;
        out.dip = { m, kind: 'move', before: was, after: mix(hit.log[m]), title, end: hit.end, cost,
          text: [`Share prices fell 15%. Only ${pc(was.equity)}% of your ${en} money was in shares, so this costs your goal about ${inr(cost)}. With ${months(T - m)} left the limit for shares is 0%, so we suggest moving the rest to debt funds.`,
            `शेयर 15% गिरे हैं। आपके पैसे का सिर्फ़ ${pc(was.equity)}% शेयरों में था, इसलिए नुकसान करीब ${inr(cost)} है। अब ${hmonths(T - m)} बचे हैं, इसलिए बाकी पैसा भी शेयरों से निकालने का सुझाव है।`],
          gain: [`Another fall can't touch this money`, 'और गिरावट का इस पैसे पर असर नहीं'], give: ['Any quick bounce in shares', 'शेयर जल्दी चढ़े तो वह बढ़त'], options: [{ t: ['Move the rest to debt funds', 'बाकी पैसा डेट फंड में लाएँ'], d: sameSip }],
          trace: [['AI', 'Reads the fall and matches it to this goal'], ['Rule', `Shares were held to ${pc(was.equity)}%, so the damage is ${inr(cost)}`], ['Rule', `${months(T - m)} left, so the limit for shares is 0%`], ['You', 'Approve the move']] }; } }

    { const m = Math.round(T / 2), now = at(m), title = ['Shares are up 25%', 'शेयर 25% बढ़े'];   // --- shares rise 25%
      if (!base.equity) { const dn = allShares(now.total, sip, m, T, () => -.2).end, sh = r100(target - dn);
        out.rally = { m, kind: 'hold', before: now, after: now, title, end: steady.end, dn,
          text: [`Shares are up 25% this year. You don't need that rise: you have ${inr(now.total)}${a.short > trig(target) ? '' : " and you're on track"}.${sh > 0 ? ` If you moved everything to shares now and they fell 20%, you'd finish about ${inr(sh)} short.` : ''}`,
            `इस साल शेयर 25% बढ़े हैं। आपको इसकी ज़रूरत नहीं है: आपके पास ${inr(now.total)} हैं।${sh > 0 ? ` अगर अभी सब कुछ शेयरों में डालें और वे 20% गिरें, तो करीब ${inr(sh)} कम पड़ेंगे।` : ''}`],
          trace: [['AI', 'Expects a “should I move to shares?” question'], ['Rule', 'Lower-risk money already reaches the target'], ['Rule', 'So more risk buys nothing. Hold'], ['AI', 'Shows what a 20% fall would do to this goal']] }; }
      else { const o = { rate: (k, j) => k === 'equity' ? (j <= m ? .25 : 0) : E.RATES[k] }, up = run(o), w = mix(up.log[m]), sh = target - up.end, ok = sh <= 0;
        out.rally = { m, kind: ok ? 'move' : 'hold', before: w, after: ok ? split(w.savings) : w, title, end: up.end,
          text: ok ? [`Shares rose 25%, and savings and debt funds alone can now reach your ${en}. We suggest locking the gain in.`, `शेयर 25% बढ़े हैं और अब डेट और सेविंग्स से ही लक्ष्य पूरा हो सकता है। इस बढ़त को सुरक्षित करने का सुझाव है।`]
            : [`Shares rose 25%, which adds about ${inr(up.end - steady.end)} to your goal. You'd still be ${inr(sh)} short. Shares are ${pc(w.equity)}% of your money, inside the ${pc(E.timeLimit(T - m))}% limit, so there's nothing to sell. We won't add more to chase the gap.`,
              `शेयर 25% बढ़े, इससे करीब ${inr(up.end - steady.end)} जुड़े। फिर भी ${inr(sh)} कम पड़ेंगे। शेयर आपके पैसे का ${pc(w.equity)}% हैं, जो ${pc(E.timeLimit(T - m))}% की सीमा के अंदर है, इसलिए बेचने की ज़रूरत नहीं है। कमी पूरी करने के लिए हम शेयर नहीं बढ़ाएँगे।`],
          ...(ok ? { gain: ['A fall can no longer undo this', 'अब गिरावट से यह बढ़त नहीं जाएगी'], give: ['Any further rise', 'आगे की कोई बढ़त'], options: [{ t: ['Lock it in', 'अभी सुरक्षित करें'], d: sameSip }] } : {}),
          trace: [['AI', 'Reads the rally and matches it to this goal'], ['Rule', ok ? 'Lock-in test passed, so shares go to 0%' : `Lock-in test: still ${inr(sh)} short, so not passed`], ['Rule', ok ? 'Move with approval' : 'Shares are inside the limit, so hold. Never add shares to close a gap']] }; } }

    { const m = Math.min(12, Math.round(T / 2)), now = at(m), pi = k => E.priceAt(g.price * (1 + 2 * g.infl), g.infl, k - 12 * (m / 12)), t2 = E.priceAt(g.price * (1 + 2 * g.infl), g.infl, T - m), gap = t2 - steady.end;   // --- the price jumps
      const up = pc(g.infl * 2), usual = pc(g.infl), dear = it.f ? 'महँगी' : 'महँगा', hua = it.f ? 'हुई' : 'हुआ', title = [`Your ${en} costs more`, `${hi} ${dear} हो ${it.f ? 'गई' : 'गया'}`];
      const head = [`Your ${en} went up ${up}% this year, not ${usual}%. It should now cost about ${inr(t2)} in ${dt[0]}`, `${your} ${hi} इस साल ${usual}% नहीं, ${up}% ${dear} ${hua}। ${dt[1]} तक दाम करीब ${inr(t2)} होगा`];
      if (gap <= trig(t2)) out.price = { m, kind: 'hold', before: now, after: now, title, target: t2, gap, end: steady.end, text: [`${head[0]}. Your plan has enough room to cover it. There's nothing to do.`, `${head[1]}। आपके प्लान में इसकी गुंजाइश है। अभी कुछ करने की ज़रूरत नहीं है।`], trace: [['AI', 'Tracks this item’s own price each month'], ['Rule', 'The gap is under 1% of the price, so hold']] };
      else { const debt = cash > floor && E.simulate({ ...base, sip, change: { m, cash: floor } }, { rate: E.cautious() }).end >= t2, ns = payFrom(m + 1, t2), d = dateFor(() => sip, pi), once = E.roundUp(gap, 100);
        const less = floor500(E.simulate({ ...base, sip }, { rate: E.cautious() }).end), onDay = [`You keep ${dt[0]}`, `${dt[1]} में ही ${it.f ? 'मिलेगी' : 'मिलेगा'}`];
        const pay = { t: [`Pay ${inr(ns)} a month from now`, `अब से ${inr(ns)} महीना डालें`], d: [`${inr(ns - sip)} more, still ${dt[0]}`, `${inr(ns - sip)} ज़्यादा, ${dt[1]} में ही`], gain: onDay, give: [`${inr(ns - sip)} more each month`, `हर महीने ${inr(ns - sip)} ज़्यादा`] };
        const opts = [!canWait(d, T) && !less ? null : canWait(d, T) ? { t: [`${keep[0]} and buy in ${when(d)}`, `${keep[1]}, ${hwhen(d)} में खरीदें`], d: late(d - T), gain: sameSip, give: [`${months(d - T)} of waiting`, `${hmonths(d - T)} का इंतज़ार`] }
          : { t: [`${keep[0]} and spend ${inr(less)}`, `${keep[1]}, ${inr(less)} में काम चलाएँ`], d: [`${inr(t2 - less)} under the new price, still ${dt[0]}`, `नए दाम से ${inr(t2 - less)} कम, ${dt[1]} में ही`], gain: sameSip, give: [`${inr(t2 - less)} less to spend`, `खर्च के लिए ${inr(t2 - less)} कम`] },
        { t: [`Add ${inr(once)} once before ${dt[0]}`, `एक बार ${inr(once)} जोड़ें`], d: ['From a bonus, for example', 'जैसे बोनस से'], gain: onDay, give: [`${inr(once)} from a bonus or other savings`, `बोनस या दूसरी बचत से ${inr(once)}`] }].filter(Boolean);
        if (fits(ns)) opts.unshift(pay); else opts.push(pay);
        if (debt) opts.unshift({ t: [`Move ${pc(1 - floor)}% to debt funds`, `${pc(1 - floor)}% पैसा डेट फंड में लाएँ`], d: [`${sameSip[0]}, same date`, `${sameSip[1]}, वही तारीख`], after: split(floor), gain: onDay, give: ['Savings never dip. Debt funds can, for a few weeks', 'सेविंग्स नहीं गिरतीं, डेट फंड कुछ हफ़्ते गिर सकते हैं'] });
        out.price = { m, kind: debt ? 'move' : 'pay', before: now, after: debt ? split(floor) : now, title, target: t2, gap, newSip: ns, delay: d, once, end: E.simulate(base, { sip: k => k > m ? ns : sip }).end,
          text: [`${head[0]}, so you're heading for ${inr(gap)} short. ${debt ? 'Your money is all in savings, so there is room to use debt funds before asking you for more.' : `Shares aren't the way to catch up with ${months(T - m)} left. These are:`}`,
            `${head[1]}, यानी ${inr(gap)} कम पड़ेंगे। ${debt ? 'आपका सारा पैसा सेविंग्स में है, इसलिए ज़्यादा पैसे माँगने से पहले डेट फंड का इस्तेमाल हो सकता है।' : `${hmonths(T - m)} बचे हैं, इसलिए शेयरों से भरपाई करना ठीक नहीं। ये रास्ते हैं:`}`],
          gain: [`You keep ${dt[0]}`, `${dt[1]} में ही ${it.f ? 'मिलेगी' : 'मिलेगा'}`], give: debt ? ['Savings never dip. Debt funds can, for a few weeks', 'सेविंग्स नहीं गिरतीं, डेट फंड कुछ हफ़्ते गिर सकते हैं'] : [`${inr(ns - sip)} more each month`, `हर महीने ${inr(ns - sip)} ज़्यादा`], options: opts,
          trace: [['AI', 'Tracks this item’s own price each month, not general inflation'], ['Rule', `The gap is ${(gap / t2 * 100).toFixed(1)}% of the price, above the 1% trigger`], ['Rule', debt ? 'There is room in debt funds, so use that before asking for money' : 'Savings and debt funds are already fully used, so ask. Never add shares to catch up'], ['AI', 'Explains the choices'], ['You', 'Choose one, or do nothing']] }; } }

    { const m = Math.max(1, Math.round(T / 4)), now = at(m), rate = (k, j) => k === 'debt' && j > m ? .065 : E.RATES[k], e = run({ rate }).end, cost = steady.end - e, sh = target - e, title = ['The RBI cut rates by 0.5 points', 'RBI ने दर 0.5 अंक घटाई'];   // --- repo rate cut
      const all = cash === 1, ok = sh <= 0;
      out.rate = { m, kind: 'hold', before: now, after: now, title, end: e, cost, hike: run({ rate: (k, j) => k === 'debt' && j > m ? .075 : E.RATES[k] }).end,
        text: all ? [`The RBI cut interest rates. Your money is in savings, so your plan barely changes. Your bank may trim its savings rate later, and we'll check again if it does.`, 'RBI ने ब्याज दर घटाई है। आपका पैसा सेविंग्स में है, इसलिए प्लान पर लगभग कोई असर नहीं है। बैंक दर बदले तो हम फिर जाँचेंगे।']
          : [`The RBI cut interest rates, so debt funds may now earn about 6.5% a year instead of 7%. That costs your plan about ${inr(cost)}. ${ok ? 'We left room for a cut this size, so there\'s nothing to do.' : a.short > trig(target) ? 'It doesn\'t change what you need to do.' : 'That gap is too small to act on.'}`,
            `RBI ने ब्याज दर घटाई है, इसलिए डेट फंड अब साल में करीब 7% की जगह 6.5% दे सकते हैं। इससे आपके प्लान में करीब ${inr(cost)} का फ़र्क पड़ेगा। ${ok ? 'हमने इतनी कटौती के लिए पहले से गुंजाइश रखी थी, इसलिए अभी कुछ नहीं करना है।' : 'यह फ़र्क अभी बहुत छोटा है।'}`],
        trace: [['AI', 'Reads the RBI statement and pulls out the change'], ['Rule', `Reruns the plan with debt funds at 6.5%: ${inr(e)}`], ['Rule', ok ? 'Still reaches the price, because every plan is built to survive a 0.5 point cut' : 'Under the 1% trigger, so hold'], ['AI', 'Explains it in two lines']] }; }

    { const m = Math.min(12, Math.round(T / 2)), now = at(m), off = k => k === m + 1 || k === m + 2, before = k => off(k) ? 0 : sip, e = E.simulate(base, { sip: before }).end, gap = target - e, title = ['No salary for two months', 'दो महीने वेतन नहीं'];   // --- job loss
      const calm = [`Pause for two months. Your ${inr(now.total)} stays where it is and keeps earning. ${g.fund ? 'Your emergency fund is for rent and food, not this.' : 'You have no emergency fund, so if rent or food is at risk, use this money first. That matters more than the goal.'}`,
        `दो महीने किस्त रोक दें। आपके ${inr(now.total)} वहीं रहेंगे और बढ़ते रहेंगे। ${g.fund ? 'इमरजेंसी फंड घर के खर्च के लिए है, इसके लिए नहीं।' : 'आपके पास इमरजेंसी फंड नहीं है, इसलिए किराए या खाने की दिक्कत हो तो पहले यही पैसा इस्तेमाल करें। वह लक्ष्य से ज़्यादा ज़रूरी है।'}`];
      const rest = i => calm[i].replace(i ? 'दो महीने किस्त रोक दें। ' : 'Pause for two months. ', '');
      if (!sip) out.job = { m, kind: 'hold', before: now, after: now, title, gap, end: e, text: [`${rest(0)} You aren't paying in, so there's nothing to pause.`, `${rest(1)} आप किस्त नहीं दे रहे हैं, इसलिए कुछ रोकना नहीं है।`], trace: [['Rule', 'No payments are due, so the plan does not change'], ['Rule', 'Never sell because of a job loss']] };
      else if (gap <= trig(target)) out.job = { m, kind: 'pay', before: now, after: now, title, gap, end: e, text: [`${calm[0]} You'd still be on track.`, `${calm[1]} आप फिर भी समय पर रहेंगे।`], gain: ['No penalty and nothing sold', 'कोई जुर्माना नहीं, कुछ बेचना नहीं'], give: ['Most of your spare room', 'प्लान की ज़्यादातर गुंजाइश'], options: [{ t: ['Pause for two months', 'दो महीने रोकें'], d: [`Then ${inr(sip)} a month, still ${dt[0]}`, `फिर ${inr(sip)} महीना, ${dt[1]} में ही`] }], trace: [['Rule', 'Two missed payments. The gap stays under 1%'], ['You', 'Approve the pause']] };
      else { const ns = payFrom(m + 3, target, before), d = dateFor(before, priceIn), opts = [];
        const less = floor500(E.simulate(base, { sip: before, rate: E.cautious() }).end), pay = { t: [`Pause, then ${inr(ns)} a month`, `रोकें, फिर ${inr(ns)} महीना`], d: [`Still ${dt[0]}`, `${dt[1]} में ही`], gain: [`You keep ${dt[0]}, and nothing is sold`, `${dt[1]} की तारीख बनी रहेगी, कुछ बेचना नहीं`], give: [`${inr(ns - sip)} more each month`, `हर महीने ${inr(ns - sip)} ज़्यादा`] };
        if (canWait(d, T)) opts.push({ t: [`Pause, then keep ${inr(sip)} and buy in ${when(d)}`, `रोकें, फिर ${inr(sip)} रखें, ${hwhen(d)} में खरीदें`], d: late(d - T), gain: ['Same payment, and nothing is sold', 'वही किस्त, कुछ बेचना नहीं'], give: [`${months(d - T)} of waiting`, `${hmonths(d - T)} का इंतज़ार`] }, pay);
        else { const cut = { t: [`Pause, then keep ${inr(sip)} and spend ${inr(less)}`, `रोकें, फिर ${inr(sip)} रखें, ${inr(less)} में काम चलाएँ`], d: [`${inr(target - less)} under the price, still ${dt[0]}`, `दाम से ${inr(target - less)} कम, ${dt[1]} में ही`], gain: ['Same payment, same date, nothing sold', 'वही किस्त, वही तारीख, कुछ बेचना नहीं'], give: [`${inr(target - less)} less to spend`, `खर्च के लिए ${inr(target - less)} कम`] }; opts.push(...(!less ? [pay] : fits(ns) ? [pay, cut] : [cut, pay])); }
        out.job = { m, kind: 'pay', before: now, after: now, title, gap, newSip: ns, delay: d, end: e, text: [`${calm[0]} When you're working again, pick one:`, `${calm[1]} काम दोबारा शुरू होने पर एक रास्ता चुनें:`],
          gain: ['No penalty and nothing sold', 'कोई जुर्माना नहीं, कुछ बेचना नहीं'], give: [`${inr(gap)} to make up later`, `${inr(gap)} बाद में पूरे करने होंगे`], options: opts,
          trace: [['AI', 'Notices the salary credit is missing, if the user shares bank data, and asks'], ['Rule', 'Two missed payments. Never sell because of a job loss'], ['Rule', g.fixed ? 'The date is fixed, so offer a catch-up payment or a smaller budget' : 'Works out the later date and the catch-up payment'], ['You', 'Approve the pause']] }; } }

    { const m = Math.min(12, Math.round(T / 2)), now = at(m), extra = g.income * .2, add = Math.max(500, Math.round(extra / 7 / 500) * 500), pay = k => k > m ? sip + add : sip; let f = T;   // --- 20% raise
      for (let k = m + 1; k < T; k++) if (E.simulate({ ...base, months: k }, { sip: pay, rate: E.cautious() }).end >= readyAt(k)) { f = k; break; }
      const safe = cash < 1 && E.pickMix(base, target, floor, { sip: pay }, m) === 1, off = a.short > trig(target);
      const opts = [{ t: ['Keep the plan as it is', 'प्लान वैसा ही रखें'], d: sip ? [`${inr(sip)} a month, ${dt[0]}`, `${inr(sip)} महीना, ${dt[1]}`] : [`Nothing more to pay, ${dt[0]}`, `और कुछ नहीं देना, ${dt[1]}`], gain: ['The whole raise is yours', 'पूरा बढ़ा वेतन आपका'], give: ['Nothing', 'कुछ नहीं'] }], cost = [`${inr(add)} of a ${inr(extra)} raise`, `बढ़े वेतन में से ${inr(add)}`];
      if (f < T) opts.push(g.fixed ? { t: [`Pay ${inr(sip + add)} and stop in ${when(f)}`, `${inr(sip + add)} डालें, ${hwhen(f)} में किस्त बंद`], d: [`The full amount is ready ${months(T - f)} early`, `पूरी रकम ${hmonths(T - f)} पहले तैयार`], gain: ['Less to worry about near the date', 'तारीख के पास कोई चिंता नहीं'], give: cost }
        : { t: [`Pay ${inr(sip + add)} and finish in ${when(f)}`, `${inr(sip + add)} डालें, ${hwhen(f)} में पूरा करें`], d: [`${months(T - f)} sooner`, `${hmonths(T - f)} पहले`], gain: [`${months(T - f)} sooner`, `${hmonths(T - f)} पहले`], give: cost });
      if (safe) opts.push({ t: [`Pay ${inr(sip + add)} and move it all to savings`, `${inr(sip + add)} डालें और सब सेविंग्स में रखें`], d: [`Same date, no debt funds needed`, 'वही तारीख, डेट फंड की ज़रूरत नहीं'], after: split(1), gain: ['Nothing in this goal can dip', 'इस पैसे में कोई गिरावट नहीं'], give: cost });
      out.raise = { m, kind: 'pay', before: now, after: now, title: ['You got a 20% raise', 'वेतन 20% बढ़ा'], newSip: sip + add, finish: f, safe, extra,
        text: [`Congratulations. ${off ? '' : "You're on track, so you don't have to change anything. "}${inr(add)} of your ${inr(extra)} raise could ${f < T ? g.fixed ? 'get the full amount ready sooner' : `get you the ${en} sooner` : 'close some of the gap'}${safe ? ', or let you take less risk' : ''}. The other ${inr(extra - add)} is yours.`,
          `बधाई हो। ${off ? '' : 'आप समय पर हैं, इसलिए कुछ बदलना ज़रूरी नहीं है। '}बढ़े हुए ${inr(extra)} में से ${inr(add)} डालें तो ${f < T ? 'लक्ष्य जल्दी पूरा हो सकता है' : 'कमी कुछ घट सकती है'}${safe ? ', या जोखिम कम किया जा सकता है' : ''}। बाकी ${inr(extra - add)} आपके हैं।`],
        gain: [f < T ? `${months(T - f)} sooner, or less risk` : 'A smaller gap', f < T ? `${hmonths(T - f)} पहले, या कम जोखिम` : 'कम कमी'], give: [`${inr(add)} of a ${inr(extra)} raise`, `बढ़े वेतन में से ${inr(add)}`], options: opts,
        trace: [['AI', 'Sees a higher salary credit, or the user says so'], ['Rule', off ? 'Behind, so show how far the raise helps' : 'On track, so no top-up is requested'], ['Rule', safe ? 'With the raise, savings alone reach the price, so offer less risk too' : 'Shows a faster date'], ['You', 'Decide']] }; }

    { const m = Math.max(1, Math.round(T * 3 / 8)), f = 1.18 / 1.28, tg = target * f, now = at(m), bikes = ['bike', 'scooter'].includes(g.item); let k2 = T;   // --- the price falls: GST on bikes, our extra macro factor
      for (let k = m + 1; k < T; k++) if (E.simulate({ ...base, sip, months: k }, { rate: E.cautious() }).end >= readyAt(k) * f) { k2 = k; break; }
      const ls = payFrom(m + 1, tg), safe = cash < 1 && E.pickMix({ ...base, sip }, tg, floor, {}, m) === 1, opts = [];
      if (k2 < T && !g.fixed) opts.push({ t: [`Buy in ${when(k2)}`, `${hwhen(k2)} में खरीदें`], d: sip ? [`${months(T - k2)} sooner, same ${inr(sip)} a month`, `${hmonths(T - k2)} पहले, वही ${inr(sip)} महीना`] : [`${months(T - k2)} sooner`, `${hmonths(T - k2)} पहले`], gain: [`${months(T - k2)} sooner`, `${hmonths(T - k2)} पहले`], give: ['Nothing. The price fell', 'कुछ नहीं, दाम घटा है'] });
      if (k2 < T && g.fixed && sip) opts.push({ t: [`Stop paying in ${when(k2)}`, `${hwhen(k2)} में किस्त बंद करें`], d: [`The full amount is ready ${months(T - k2)} early`, `पूरी रकम ${hmonths(T - k2)} पहले तैयार`], gain: [`${months(T - k2)} without a payment`, `${hmonths(T - k2)} बिना किस्त`], give: ['Nothing. The price fell', 'कुछ नहीं, दाम घटा है'] });
      if (safe) opts.push({ t: g.fixed ? ['Move it all to savings', 'सब सेविंग्स में लाएँ'] : ['Keep the date, move it to savings', 'तारीख वही रखें, सब सेविंग्स में लाएँ'], d: ['You no longer need debt funds', 'अब डेट फंड की ज़रूरत नहीं'], after: split(1), gain: ['Nothing in this goal can dip', 'इस पैसे में कोई गिरावट नहीं'], give: ['A little return', 'थोड़ा रिटर्न'] });
      if (ls < sip) opts.push({ t: ls ? [`Pay ${inr(ls)} a month instead`, `${inr(ls)} महीना डालें`] : ['Stop the monthly payment', 'हर महीने की किस्त बंद करें'], d: ls ? [`Still ${dt[0]}`, `${dt[1]} में ही`] : [`What you have is enough for ${dt[0]}`, `${dt[1]} के लिए इतना काफ़ी है`], gain: [`${inr(sip - ls)} a month back`, `हर महीने ${inr(sip - ls)} की बचत`], give: ['The spare room in your plan', 'प्लान की अतिरिक्त गुंजाइश'] });
      if (!opts.length) opts.push({ t: ['Keep the plan as it is', 'प्लान वैसा ही रखें'], d: tg - steady.end < 1 ? ['You now have a little more room', 'अब थोड़ी और गुंजाइश है'] : [`You're now ${inr(Math.max(0, tg - steady.end))} short, not ${inr(a.short)}`, `अब कमी घटकर ${inr(Math.max(0, tg - steady.end))} रह गई`] });
      const why = bikes ? [`GST on your ${en} fell from 28% to 18%, so it should cost about 8% less.`, `${your} ${hi} पर GST 28% से घटकर 18% हुआ है, इसलिए दाम करीब 8% कम होना चाहिए।`] : [`Your ${en} got about 8% cheaper.`, `${your} ${hi} करीब 8% ${it.f ? 'सस्ती हुई' : 'सस्ता हुआ'} है।`];
      out.gst = { m, kind: 'move', before: now, after: now, title: bikes ? [`GST on your ${en} was cut`, `${hi} पर GST घटा`] : [`Your ${en} got cheaper`, `${hi} ${it.f ? 'सस्ती हुई' : 'सस्ता हुआ'}`], target: tg, finish: k2, newSip: ls, safe,
        text: [`${why[0]} You're now ahead, so you can ${g.fixed ? 'finish saving' : 'go'} sooner, take less risk or pay less. You choose.`, `${why[1]} अब आप आगे हैं, इसलिए ${g.fixed ? 'बचत जल्दी पूरी कर' : 'जल्दी खरीद'} सकते हैं, जोखिम घटा सकते हैं या कम डाल सकते हैं। फ़ैसला आपका है।`],
        gain: ['Time, safety or cash. Pick one', 'समय, सुरक्षा या पैसा, एक चुनें'], give: ['Nothing. The price fell', 'कुछ नहीं, दाम घटा है'], options: opts,
        trace: [['AI', bikes ? 'Reads the GST notice and maps it to every bike goal' : 'Sees the lower price and checks it with a second source'], ['Rule', `The target falls to ${inr(tg)}`], ['Rule', safe ? 'Savings alone now reach it, so debt funds are optional' : 'Reruns the plan with the new target'], ['You', 'Pick one']] }; }

    { const m = Math.max(1, T - 3), title = ['Three months to go', 'तीन महीने बाकी'];                 // --- the last three months
      if (cash === 1) out.glide = { m, kind: 'hold', before: at(m), after: at(m), title, end: steady.end, text: [`You're three months from your ${en}, and your money is already in savings. There's nothing to do.`, `${your} ${hi} बस तीन महीने दूर है और पैसा पहले से सेविंग्स में है। अभी कुछ नहीं करना है।`], trace: [['Rule', 'Already 100% savings, so nothing to move']] };
      else { const q = run({}, { stay: true }), pre = { ...q.log[m] }, b = mix(pre), z = at(m), amt = z.savings * z.total - pre.savings, less = q.end - steady.end;
        if (amt < 1) out.glide = { m, kind: 'hold', before: b, after: z, title, end: steady.end, text: [`You're three months from your ${en}. ${pc(b.savings)}% is already in savings, which is enough for this month. We'll ask you to move the rest over the next two.`, `${your} ${hi} तीन महीने दूर है। ${pc(b.savings)}% पैसा पहले से सेविंग्स में है, इस महीने इतना काफ़ी है। बाकी अगले दो महीनों में लाने के लिए पूछेंगे।`], trace: [['Rule', 'One third has to be in savings by now, and it already is'], ['Rule', 'Then two thirds, then all, each with approval']] };
        else out.glide = { m, kind: 'move', before: b, after: z, title, amount: amt, less, end: steady.end,
          text: [`You're three months from your ${en}. We suggest moving ${inr(amt)} from debt funds to savings now, and the rest over the next two months. Debt funds can dip for a few weeks. Savings can't.`,
            `${your} ${hi} तीन महीने दूर है। ${inr(amt)} अभी डेट से सेविंग्स में लाने का सुझाव है, और बाकी अगले दो महीनों में। डेट फंड कुछ हफ़्तों के लिए गिर सकते हैं, सेविंग्स नहीं।`],
          gain: ['The money is there on the day', 'उस दिन पैसा तैयार मिलेगा'], give: [`About ${inr(less)} in returns`, `करीब ${inr(less)} का रिटर्न`],
          options: [{ t: [`Move ${inr(amt)} to savings`, `${inr(amt)} सेविंग्स में लाएँ`], d: ['Then the rest in two steps', 'बाकी दो किस्तों में'] }, { t: ['Leave it in debt funds', 'डेट में ही रहने दें'], d: ['Slightly more return, small risk of a dip', 'थोड़ा ज़्यादा रिटर्न, गिरने का थोड़ा जोखिम'], after: b, gain: [`About ${inr(less)} more in returns`, `करीब ${inr(less)} ज़्यादा रिटर्न`], give: ['A dip could leave you short on the day', 'गिरावट आई तो उस दिन कम पड़ सकता है'] }],
          trace: [['Rule', 'Three months left: savings go to one third, then two thirds, then all'], ['AI', 'Writes the reminder in the user’s language'], ['You', 'Approve each move']] }; } }
    return out;
  }

  // Runs a tip on this goal. `claim` comes from reader.js
  function tipCheck(a, m, claim = 'shares', path = 'plan') {
    const now = mix(a.steady.log[m]), end = r => allShares(now.total, a.sip, m, a.T, () => r).end, plan = a.steady.end, target = a.target;
    const half = E.simulate({ start: now.total * .5, sip: a.sip, months: a.T - m, cash: a.cash }).end;
    const exit = E.simulate({ ...a.base, sip: a.sip, change: { m, cash: 1 } }).end, stop = E.simulate(a.base, { sip: k => k > m ? 0 : a.sip }).end;
    const hold = r => E.simulate({ ...a.base, sip: a.sip }, { rate: (k, j) => k === 'equity' ? (j > m ? r : 0) : E.RATES[k] }).end;       // the shares already in the plan, inside their limit
    const price = a.priceIn(m), left = a.T - m, borrow = Math.max(0, price - now.total), r = R.loanRate / 12, emi = borrow * r / (1 - Math.pow(1 + r, -left));
    const rally = path === 'tip' ? moments(a, 'tip').rally : null;            // everything is in shares and up 25%, and a friend says stay
    return { m, claim, now: now.total, plan, target, up: end(.10), down: end(-.20), half, exit, stop, holdUp: hold(.10), holdDown: hold(-.20), share: now.equity, price, left, borrow, emi, interest: emi * left - borrow, rally };
  }

  const api = { inr, when, hwhen, ITEMS, AARAV, PEOPLE, buildPlan, activate, moments, tipCheck, allShares, mix, split };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(root.Manzil, api);
})(typeof window !== 'undefined' ? window : globalThis);
