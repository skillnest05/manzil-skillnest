/* The phone screens: plan and state in, HTML out. Used live in the prototype and as still pictures in the deck.
   p = every way to reach the goal, a = the plan the user picked, s = what is on screen. */
(function (root) {
  const M = root.Manzil, { inr, when, hwhen, ITEMS } = M;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = x => Math.round(x * 100), pick = s => (en, hi) => s.lang === 'hi' ? hi : en, i2 = s => s.lang === 'hi' ? 1 : 0;
  const date = (s, m) => s.lang === 'hi' ? hwhen(m) : when(m);

  function mixBar(a, s = {}) {
    const n = s.lang === 'hi' ? ['सेविंग्स', 'डेट', 'शेयर'] : ['savings', 'debt', 'shares'];
    const seg = (c, t, v) => v > .005 ? `<i class="${c}" style="width:${v * 100}%">${v > .3 ? pct(v) + '% ' + t : v > .07 ? pct(v) + '%' : ''}</i>` : '';
    return `<div class="mix">${seg('sv', n[0], a.savings)}${seg('db', n[1], a.debt)}${seg('eq', n[2], a.equity)}</div>`;
  }

  // Money against the moving price
  function pathChart(a, m, o = {}) {
    const W = o.w || 300, H = o.h || 130, T = a.T, L = a.steady.log, top = Math.max(a.target, a.steady.end) * 1.06, pad = o.pad || { l: 0, r: 0, t: 8, b: 18 };
    const x = k => pad.l + k / T * (W - pad.l - pad.r), y = v => pad.t + (1 - v / top) * (H - pad.t - pad.b);
    const line = f => L.map((l, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(f(l, i)).toFixed(1)}`).join('');
    const area = (lo, hi) => line(hi) + L.map((l, i) => L.length - 1 - i).map(i => `L${x(i).toFixed(1)} ${y(lo(L[i], i)).toFixed(1)}`).join('') + 'Z';
    const c = o.dark === false ? { price: '#0d1f1a', t: '#56665f' } : { price: '#ffffff', t: '#bfe3d6' }, fs = o.fs || 12, d = o.hi ? hwhen : when;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Money saved against the price over ${T} months">
      <path d="${area(() => 0, l => l.savings)}" fill="#6f7ff5"/><path d="${area(l => l.savings, l => l.savings + l.debt)}" fill="#19b98d"/>${a.equity ? `<path d="${area(l => l.savings + l.debt, l => l.total)}" fill="#f0642f"/>` : ''}
      <path d="${line((l, i) => a.priceIn(i))}" fill="none" stroke="${c.price}" stroke-width="2" stroke-dasharray="5 4"/>
      ${m != null ? `<circle cx="${x(m)}" cy="${y(L[m].total)}" r="5" fill="#fff" stroke="#06382d" stroke-width="2"/>` : ''}${o.extra ? o.extra(x, y) : ''}
      ${o.axis === false ? '' : `<text x="${x(0)}" y="${H - 4}" font-size="${fs}" fill="${c.t}">${d(0)}</text><text x="${x(T)}" y="${H - 4}" font-size="${fs}" fill="${c.t}" text-anchor="end">${d(T)}</text>`}</svg>`;
  }

  const bar = (s, title, back = true, lang = true) => `<div class="bar">${back ? `<button data-act="back" aria-label="${pick(s)('Back', 'पीछे')}">‹</button>` : ''}<b>${title}</b>${lang ? `<button data-act="lang" aria-label="Change language">${s.lang === 'hi' ? 'English' : 'हिंदी'}</button>` : ''}</div>`;
  const shell = (inner, foot) => `<div class="ph">${inner}${foot ? `<div class="foot">${foot}</div>` : ''}</div>`;
  const mic = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
  const name = (s, g) => { const it = ITEMS[g.item] || ITEMS.goal; return s.lang === 'hi' ? it.hi : it.en; };
  const your = (s, g) => s.lang === 'hi' ? ((ITEMS[g.item] || {}).f ? 'आपकी' : 'आपका') : 'Your';
  const seg = (id, v, a, b) => `<span class="seg" role="group"><button data-act="${id}:1" aria-pressed="${v === true}">${a}</button><button data-act="${id}:0" aria-pressed="${v === false}">${b}</button></span>`;

  // What each way of closing the gap is called
  function optionText(p, o, s) {
    const g = p.g, t = pick(s), d = date(s, o.T), n = o.T - p.T, late = t(`${n} ${n === 1 ? 'month' : 'months'} later`, `${n} महीने बाद`), end = inr(M.activate(p, o.id).steady.end), safe = o.cash === 1, K = o.sip ? `Keep ${inr(o.sip)}` : 'Add nothing', KH = o.sip ? `${inr(o.sip)} ही रखें` : 'और कुछ न डालें';
    return {
      pay: [t(`Pay ${inr(o.sip)} a month`, `${inr(o.sip)} महीना डालें`), t(`Ready in ${d}. No shares. Reaches about ${end}.`, `${d} में तैयार। शेयर नहीं। करीब ${end}।`)],
      wait: [t(`${K} and wait`, `${KH}, थोड़ा रुकें`), t(`Ready in ${d}, ${late}. No shares.`, `${d} में तैयार, ${late}। शेयर नहीं।`)],
      cheaper: p.g.item === 'wedding' ? [t(`${K} and give a smaller share`, `${KH}, थोड़ा कम हिस्सा दें`), t(`About ${inr(o.price || 0)} in today's prices. Ready in ${d}.`, `आज के हिसाब से करीब ${inr(o.price || 0)}। ${d} में तैयार।`)]
        : [t(`${K} and pick a cheaper one`, `${KH}, सस्ता विकल्प चुनें`), t(`One that costs ${inr(o.price || 0)} today. Ready in ${d}.`, `जिसका दाम आज ${inr(o.price || 0)} हो। ${d} में तैयार।`)],
      shares: [t(o.sip ? `${K} and add some shares` : 'Move some into shares', o.sip ? `${KH}, कुछ शेयर जोड़ें` : 'कुछ पैसा शेयरों में डालें'), t(`At most ${pct(o.equity || 0)}% in shares. Could end between ${inr(o.lo)} and ${inr(o.hi)}${o.hi < p.target ? ', still short' : ''}.`, `शेयर ज़्यादा से ज़्यादा ${pct(o.equity || 0)}%। ${inr(o.lo)} से ${inr(o.hi)} के बीच${o.hi < p.target ? ', फिर भी कम' : ''}।`)],
      keep: [t(o.sip ? `${K} a month` : 'Add nothing more', o.sip ? `${inr(o.sip)} महीना रखें` : 'और कुछ न डालें'), safe ? t(`Ready in ${d}. All in savings, so nothing can dip.`, `${d} में तैयार। सब सेविंग्स में, गिरने का डर नहीं।`) : t(`Ready in ${d}. No shares. Reaches about ${end}.`, `${d} में तैयार। शेयर नहीं। करीब ${end}।`)],
      sooner: [t(`${K} and finish sooner`, `${KH}, जल्दी पूरा करें`), t(`Ready in ${d}, ${p.T - o.T} ${p.T - o.T === 1 ? 'month' : 'months'} early.`, `${d} में तैयार, ${p.T - o.T} महीने पहले।`)],
      less: [o.sip ? t(`Pay only ${inr(o.sip)} a month`, `सिर्फ़ ${inr(o.sip)} महीना डालें`) : t('Pay nothing more', 'और कुछ न डालें'), t(`Still ready in ${d}.`, `फिर भी ${d} में तैयार।`)]
    }[o.id];
  }

  // Which of the three "do you understand this?" questions fits the change. null = a tick box is enough
  function question(x, after, s) {
    const t = pick(s), from = x.before;
    if (from.equity > .5 && after.equity < .01) return { q: t('If shares jump next month, will this money rise with them?', 'अगले महीने शेयर बढ़े, तो क्या यह पैसा भी बढ़ेगा?'), yes: false, why: t('It won’t. That is what you give up for safety.', 'यह पैसा नहीं बढ़ेगा। सुरक्षा के बदले आप यही छोड़ रहे हैं।') };
    if (after.savings > .99 && from.debt > .2 && x.laterCash !== true) return { q: t('Will savings usually earn less than debt funds?', 'क्या सेविंग्स में डेट फंड से कम कमाई होती है?'), yes: true, why: t('It usually earns less. You are trading return for calm.', 'हाँ, आमतौर पर कम। आप कमाई के बदले सुरक्षा ले रहे हैं।') };
    if (from.savings > .99 && after.debt > .2) return { q: t('Can debt funds fall for a few weeks?', 'क्या डेट फंड कुछ हफ़्तों के लिए गिर सकते हैं?'), yes: true, why: t('They can. That is the risk you’d be taking on.', 'हाँ, गिर सकते हैं। आप यही जोखिम ले रहे हैं।') };
    return null;
  }

  const S = {
    goal(p, a, s) {
      const g = s.still ? p.g : s.g, t = pick(s), ask = s.ask || [];
      const f = (k, v, w) => s.still ? `<b>${v}</b>` : `<input id="f-${k}" inputmode="numeric" aria-label="${w}" value="${g[k] == null ? '' : k === 'months' ? g[k] : inr(g[k]).slice(1)}" placeholder="${t('Needed', 'भरें')}" ${s.busy ? 'readonly' : ''} ${g[k] == null ? 'class="need"' : ''}>`;
      const blank = ['price', 'months', 'start', 'sip'].some(k => g[k] == null), range = g.months != null && (g.months < 6 || g.months > 36);
      const note = range ? t('Manzil plans goals that are 6 to 36 months away. Please change the months.', 'मंज़िल 6 से 36 महीने दूर के लक्ष्यों के लिए है। कृपया महीने बदलें।') : s.note || (blank ? t('Some answers are missing. We ask, we never guess.', 'कुछ जानकारी बाकी है। हम अंदाज़ा नहीं लगाते, पूछते हैं।') : t(`Here's what we understood. Tap to fix anything.`, 'हमने यह समझा। कुछ गलत हो तो बदलें।'));
      return shell(bar(s, t('New goal', 'नया लक्ष्य'), false) + `<div class="body">
        <h2>${t('What are you saving for?', 'आप किसके लिए बचत कर रहे हैं?')}</h2>
        <textarea id="say" rows="3" maxlength="500" ${s.busy ? 'readonly' : ''} aria-label="${t('Describe your goal', 'अपना लक्ष्य बताएँ')}">${esc(s.text)}</textarea>
        <div class="talk"><button class="mic" data-act="mic" aria-label="${t('Speak', 'बोलें')}">${mic}</button><button class="btn alt" data-act="parse" ${s.busy ? 'disabled' : ''}>${s.busy ? t('Reading…', 'पढ़ रहे हैं…') : t('Read my goal', 'मेरा लक्ष्य पढ़ें')}</button></div>
        <p class="m ${range || ask.length || (blank && !s.still) ? 'warn' : ''}">${note}</p>
        <div class="rows">
          <div><span>${t('Goal', 'लक्ष्य')}</span><b class="cap">${esc(name(s, g))}</b></div>
          <div><span>${t('Price today', 'आज का दाम')}</span>${f('price', inr(g.price), 'Price today in rupees')}</div>
          <div><span>${t('Needed in (months)', 'कितने महीने में')}</span>${f('months', g.months, 'Months until you need it')}</div>
          <div><span>${t('Saved so far', 'अब तक की बचत')}</span>${f('start', inr(g.start), 'Saved so far in rupees')}</div>
          <div><span>${t('You can add each month', 'हर महीने डाल सकते हैं')}</span>${f('sip', inr(g.sip), 'Monthly amount in rupees')}</div>
        </div></div>`, `<button class="btn" data-act="go:about" ${blank || range ? 'disabled' : ''}>${t('Next', 'आगे')}</button>`);
    },
    about(p, a, s) {
      const g = p.g, t = pick(s), L = p.lim, f = (k, v, w) => s.still ? `<b>${k === 'infl' ? v + '%' : inr(v)}</b>` : `<input id="f-${k}" inputmode="decimal" aria-label="${w}" value="${v == null ? '' : k === 'infl' ? v : inr(v).slice(1)}">`;
      return shell(bar(s, t('About you', 'आपके बारे में')) + `<div class="body">
        <h2>${t('A few quick questions', 'कुछ छोटे सवाल')}</h2><p class="m">${t('These set how much risk your plan can take.', 'इनसे तय होता है कि प्लान कितना जोखिम ले सकता है।')}</p>
        <div class="rows">
          <div><span>${t('Monthly take-home pay', 'महीने का वेतन')}</span>${f('income', g.income, 'Monthly pay in rupees')}</div>
          <div><span>${t('Does it change month to month?', 'क्या वेतन घटता-बढ़ता है?')}</span>${seg('varies', g.varies, t('Yes', 'हाँ'), t('No', 'नहीं'))}</div>
          <div><span>${t('Separate emergency fund?', 'अलग इमरजेंसी फंड है?')}</span>${seg('fund', g.fund, t('Yes', 'हाँ'), t('No', 'नहीं'))}</div>
          <div><span>${t('Is the date fixed?', 'क्या तारीख पक्की है?')}</span>${seg('fixed', g.fixed, t('Yes', 'हाँ'), t('No', 'नहीं'))}</div>
          <div><span>${t('Extra you could add in a tight month', 'मुश्किल महीने में और कितना डाल सकते हैं')}</span>${f('spare', g.spare, 'Extra monthly amount in rupees')}</div>
          <div><span>${t('Its price rises each year by', 'दाम हर साल कितना बढ़ता है')}</span>${s.still ? f('infl', pct(g.infl)) : `<span class="pc">${f('infl', +(g.infl * 100).toFixed(1), 'Yearly price rise in percent')}%</span>`}</div>
        </div>
        <div class="say sm"><b>${t('What this means for your plan', 'आपके प्लान के लिए इसका मतलब')}</b><br>${t(`At least ${pct(L.floor)}% stays in savings.`, `कम से कम ${pct(L.floor)}% सेविंग्स में रहेगा।`)} ${L.blocked === 'fund' ? t('Shares are off until you have an emergency fund.', 'इमरजेंसी फंड बनने तक शेयर बंद रहेंगे।') : L.blocked === 'date' ? t('Shares are off, because the date can’t move if they fall.', 'शेयर बंद रहेंगे, क्योंकि गिरावट हुई तो तारीख नहीं बदल सकती।') : L.share > 0 ? t(`Shares are off unless you ask, and never above ${pct(L.share)}%.`, `शेयर तभी जब आप कहें, और कभी ${pct(L.share)}% से ज़्यादा नहीं।`) : t('Shares are off, because you couldn’t repair a loss in time.', 'शेयर बंद रहेंगे, क्योंकि नुकसान की भरपाई का समय नहीं है।')}</div></div>`, `<button class="btn" data-act="go:check">${t('Check my goal', 'मेरा लक्ष्य जाँचें')}</button>`);
    },
    check(p, a, s) {
      const g = p.g, t = pick(s), ok = p.enough, d = date(s, p.T), top = Math.max(p.target, p.ourMix, p.debtOnly), w = v => Math.min(100, v / top * 100), more = p.need - g.sip, wait = p.find('wait');
      const row = (l, v, c) => `<div><span>${l}</span><b>${inr(v)}</b><em style="background:${c};width:${w(v)}%"></em></div>`;
      const say = !g.fund ? t(`You have no emergency fund. We suggest building one month's pay, ${inr(g.income)}, before this goal. You can still carry on.`, `आपके पास इमरजेंसी फंड नहीं है। पहले एक महीने का वेतन, ${inr(g.income)}, जमा करने का सुझाव है। आप चाहें तो आगे बढ़ सकते हैं।`)
        : ok ? t(`You can reach this without any share-market risk.${p.need < g.sip ? ' You could even pay a little less.' : ''}`, `शेयर बाज़ार का जोखिम लिए बिना आप यहाँ पहुँच सकते हैं।`)
          : p.payOK && p.short <= 0 ? t(`A small cut in interest rates would leave you short. ${inr(more)} more a month gives you room, with no share-market risk.`, `ब्याज दर थोड़ी भी घटी तो कम पड़ जाएगा। हर महीने ${inr(more)} और डालें तो गुंजाइश रहेगी, शेयर बाज़ार के जोखिम के बिना।`)
          : p.payOK ? t(`${inr(more)} more a month closes this gap with no share-market risk. That's about ${inr(more / 30)} a day.`, `हर महीने ${inr(more)} और डालें तो शेयर बाज़ार के जोखिम के बिना कमी पूरी हो जाएगी। यानी रोज़ करीब ${inr(more / 30)}।`)
            : t(`Closing this gap would take ${inr(p.need)} a month, ${pct(p.need / g.income)}% of your pay. That's too much, so let's look at ${wait ? 'a later date or a cheaper one' : 'a cheaper one'}.`, `कमी पूरी करने के लिए ${inr(p.need)} महीना चाहिए, यानी वेतन का ${pct(p.need / g.income)}%। यह बहुत ज़्यादा है, इसलिए ${wait ? 'बाद की तारीख या सस्ता विकल्प' : 'सस्ता विकल्प'} देखते हैं।`);
      return shell(bar(s, t('Reality check', 'सच्चाई की जाँच')) + `<div class="body">
        <h2>${ok ? g.sip ? t(`Good news. ${inr(g.sip)} a month is enough.`, `अच्छी खबर। ${inr(g.sip)} महीना काफ़ी है।`) : t('Good news. What you have is enough.', 'अच्छी खबर। आपके पास जो है, वह काफ़ी है।') : p.short <= 0 ? g.sip ? t(`${inr(g.sip)} a month only just gets there.`, `${inr(g.sip)} महीना बस किसी तरह काफ़ी है।`) : t('What you have only just gets there.', 'आपके पास जो है, वह बस किसी तरह काफ़ी है।') : g.sip ? t(`At ${inr(g.sip)} a month, you'd be ${inr(p.short)} short.`, `${inr(g.sip)} महीना डालें तो ${inr(p.short)} कम पड़ेंगे।`) : t(`Without adding more, you'd be ${inr(p.short)} short.`, `और कुछ न डालें तो ${inr(p.short)} कम पड़ेंगे।`)}</h2>
        <p class="m">${t(`Your ${esc(name(s, g))} costs ${inr(g.price)} today. If prices rise ${+(g.infl * 100).toFixed(1)}% a year, it'll be about <b class="ink">${inr(p.target)}</b> in ${d}.`, `${your(s, g)} ${name(s, g)} का दाम आज ${inr(g.price)} है। साल में ${+(g.infl * 100).toFixed(1)}% बढ़े तो ${d} में करीब <b class="ink">${inr(p.target)}</b> होगा।`)}</p>
        <div class="range">${row(t(`Price in ${d}`, `${d} में दाम`), p.target, '#0d1f1a')}${row(t('All in savings, 3% a year', 'सब सेविंग्स में, 3% सालाना'), p.savingsOnly, '#4d5fe8')}${row(t('All in debt funds, 7% a year', 'सब डेट फंड में, 7% सालाना'), p.debtOnly, '#7fcdb6')}${row(t('Our mix of the two', 'दोनों का हमारा मिश्रण'), p.ourMix, `linear-gradient(90deg,#4d5fe8 ${pct(p.floor)}%,#00a37a ${pct(p.floor)}%)`)}</div>
        <p class="say ${g.fund ? '' : 'w'}">${say}</p>
        <p class="s">${t(`Our mix keeps ${pct(p.floor)}% in savings and moves everything to savings in the last three months, so it earns a little less than debt funds alone. Returns are assumptions, not promises.`, `हमारा मिश्रण ${pct(p.floor)}% सेविंग्स में रखता है और आखिरी तीन महीनों में सब सेविंग्स में लाता है। रिटर्न अनुमान हैं, वादा नहीं।`)}</p></div>`, `<button class="btn" data-act="go:choose">${t('See my options', 'मेरे विकल्प देखें')}</button>`);
    },
    choose(p, a, s) {
      const g = p.g, t = pick(s), L = p.lim, cur = a.id, n = p.options.length;
      const o = x => { const [h, d] = optionText(p, x, s), best = x.id === p.best; return `<button class="opt ${cur === x.id ? 'on' : ''}" data-act="pick:${x.id}"><i></i><b>${h}${best ? ` · <em>${t('Suggested', 'सुझाव')}</em>` : ''}</b><span>${d}</span></button>`; };
      return shell(bar(s, t('Your options', 'आपके विकल्प')) + `<div class="body">
        <h2>${p.enough ? (n > 1 ? t('You have room to choose', 'आपके पास चुनने की गुंजाइश है') : t('Your plan already works', 'आपका प्लान पहले से सही है')) : n > 1 ? t(`What would you change for your ${esc(name(s, g))}?`, 'लक्ष्य के लिए आप क्या बदलेंगे?') : t(`How to reach your ${esc(name(s, g))}`, 'लक्ष्य तक पहुँचने का रास्ता')}</h2>
        ${p.options.map(o).join('')}
        <p class="s">${cur === 'shares' ? t(`You said you could add ${inr(g.spare)} extra a month. ${g.varies ? 'Three' : 'Six'} months of that repairs a 40% fall on ${inr(L.rupees)} of shares, so that's your limit.`, `आपने कहा कि आप ${inr(g.spare)} महीना और डाल सकते हैं। ${g.varies ? 'तीन' : 'छह'} महीने में इससे ${inr(L.rupees)} के शेयरों पर 40% गिरावट की भरपाई हो सकती है। यही आपकी सीमा है।`) : t('We suggest the least risky one that reaches your date and fits your pay. We earn the same whichever you pick.', 'हम सबसे कम जोखिम वाला रास्ता सुझाते हैं जो तारीख और वेतन दोनों में बैठे। आप कुछ भी चुनें, हमारी कमाई वही रहती है।')}</p>
        ${mixBar(M.split(a.cash, a.equity), s)}
        <button class="lnk" data-act="go:tip">${t('A friend told me to do something else', 'दोस्त ने कुछ और सलाह दी है')}</button></div>`, `<button class="btn" data-act="go:start">${t('Continue', 'आगे बढ़ें')}</button>`);
    },
    start(p, a, s) {
      const g = a.g, t = pick(s), eq = a.equity, cash = a.cash, debt = Math.max(0, 1 - cash - eq), low = M.simulate({ ...a.base, sip: a.sip }, { rate: () => .03 }).end;
      const line = (l, x, y) => `<div><span>${l}</span><b>${t(`${inr(x)} now, ${y ? inr(y) + ' a month' : 'nothing monthly'}`, `अभी ${inr(x)}, ${y ? 'हर महीने ' + inr(y) : 'हर महीने कुछ नहीं'}`)}</b></div>`;
      return shell(bar(s, t('Start your plan', 'प्लान शुरू करें')) + `<div class="body">
        <h2>${a.sip ? t(`${inr(a.sip)} a month until ${when(a.T)}`, `${hwhen(a.T)} तक ${inr(a.sip)} महीना`) : t(`Nothing more to pay before ${when(a.T)}`, `${hwhen(a.T)} तक और कुछ नहीं देना`)}</h2>
        ${mixBar(M.split(cash, eq), s)}
        <div class="rows">${debt > .001 ? line(t('Debt funds', 'डेट फंड'), g.start * debt, a.sip * (1 - cash)) : ''}${line(t('Savings', 'सेविंग्स'), g.start * cash, a.sip * cash)}${eq ? line(t('Shares', 'शेयर'), g.start * eq, 0) : ''}
          ${cash < 1 ? `<div><span>${t(`From ${when(a.T - 3)}`, `${hwhen(a.T - 3)} से`)}</span><b>${t('Everything moves to savings', 'सब सेविंग्स में जाएगा')}</b></div>` : ''}</div>
        <p class="say sm"><b>${t('What could go wrong.', 'क्या गलत हो सकता है।')}</b> ${cash < 1 ? t(`If your money earned only 3% a year, you'd have about ${inr(low)}. We'd warn you early and ask before changing anything.`, `अगर पैसा साल में सिर्फ़ 3% कमाए, तो करीब ${inr(low)} होंगे। हम पहले बता देंगे और पूछे बिना कुछ नहीं बदलेंगे।`) : t(`The price could rise faster than we assumed. We check it every month and ask before changing anything.`, `दाम अनुमान से तेज़ बढ़ सकता है। हम हर महीने जाँचते हैं और पूछे बिना कुछ नहीं बदलते।`)}${a.short > 1 ? ` <b>${t(`On this plan you'd still be about ${inr(a.short)} short.`, `इस प्लान में फिर भी करीब ${inr(a.short)} कम पड़ेंगे।`)}</b>` : ''}</p>
        <label class="chk"><input type="checkbox" data-act="ok" ${s.ok ? 'checked' : ''}> ${t("I understand returns aren't guaranteed and I can stop at any time.", 'मैं समझता/समझती हूँ कि रिटर्न की गारंटी नहीं है और मैं कभी भी रुक सकता/सकती हूँ।')}</label>
        <p class="s">${t('General guidance at asset-class level, based on what you told us. For personal advice, talk to a SEBI-registered adviser.', 'यह आपकी दी हुई जानकारी पर आधारित सामान्य मार्गदर्शन है। निजी सलाह के लिए SEBI में रजिस्टर्ड सलाहकार से बात करें।')}</p></div>`,
        `<button class="btn" data-act="begin" ${s.ok ? '' : 'disabled'}>${a.sip ? t(`Approve ${inr(a.sip)} AutoPay`, `${inr(a.sip)} AutoPay मंज़ूर करें`) : t('Approve this plan', 'प्लान मंज़ूर करें')}</button><button class="btn alt" data-act="go:choose">${t('Change something', 'कुछ बदलें')}</button>`);
    },
    home(p, a, s) {
      const t = pick(s), m = Math.min(s.month, a.T - 1), l = a.steady.log[m], off = a.short > a.target * .01, up = (a.priceIn(m) / a.g.price - 1) * 100, mx = M.mix(l);
      const parts = [[mx.savings, t('savings', 'सेविंग्स')], [mx.debt, t('debt', 'डेट')], [mx.equity, t('shares', 'शेयर')]].filter(x => x[0] > .005).map(x => `${pct(x[0])}% ${x[1]}`).join(', ');
      return shell(bar(s, t('Manzil', 'मंज़िल'), false) + `<div class="body">
        <div class="hero"><p class="m">${a.g.name && s.lang !== 'hi' ? `${esc(a.g.name)}'s` : your(s, a.g)} ${esc(name(s, a.g))}</p><p class="big">${inr(l.total)}</p><p class="m">${t(`of ${inr(a.target)} by ${when(a.T)}`, `${hwhen(a.T)} तक ${inr(a.target)} में से`)}</p>${pathChart(a, m, { hi: s.lang === 'hi' })}</div>
        <p class="say ${off ? 'w' : ''}">${off ? t(`At this pace you'd be about ${inr(a.short)} short. You chose this plan, and you can change it any time.`, `इस रफ़्तार से करीब ${inr(a.short)} कम पड़ेंगे। यह प्लान आपने चुना है, इसे कभी भी बदल सकते हैं।`) : t(`You're on track. There's nothing to do this month.`, `आप समय पर हैं। इस महीने कुछ करने की ज़रूरत नहीं है।`)}</p>
        <div class="rows"><div><span>${t('Next payment', 'अगली किस्त')}</span><b>${a.sip ? t(`${inr(a.sip)} on 5 ${when(m + 1).split(' ')[0]}`, `${inr(a.sip)}, 5 ${hwhen(m + 1).split(' ')[0]}`) : t('None needed', 'ज़रूरत नहीं')}</b></div>
          <div><span>${t('Mix today', 'आज का मिश्रण')}</span><b>${parts}</b></div>
          <div><span>${t('Price today', 'आज का दाम')}</span><b>${inr(a.priceIn(m))}, ${t(`up ${up.toFixed(1)}%`, `${up.toFixed(1)}% ज़्यादा`)}</b></div></div>
        <button class="lnk" data-act="go:tip">${t('Check a tip before you act on it', 'किसी सलाह पर चलने से पहले जाँचें')}</button></div>`);
    },
    moment(p, a, s) {
      const x = s.mo, t = pick(s), k = i2(s), hold = x.kind === 'hold', opts = x.options || [], n = Math.min(s.opt || 0, Math.max(0, opts.length - 1)), after = (opts[n] && opts[n].after) || x.after, got = (opts[n] && opts[n].gain) || x.gain, lost = (opts[n] && opts[n].give) || x.give;
      const same = Math.abs(x.before.savings - after.savings) < .005 && Math.abs(x.before.equity - after.equity) < .005, q = hold || same ? null : question(x, after, s), ready = (q ? s.ans === q.yes : s.ok) && !s.wait;
      const gate = q ? `<div class="quiz"><b>${q.q}</b><span class="seg"><button data-act="ans:1" aria-pressed="${s.ans === true}">${t('Yes', 'हाँ')}</button><button data-act="ans:0" aria-pressed="${s.ans === false}">${t('No', 'नहीं')}</button></span>${s.ans != null ? `<small class="${s.ans === q.yes ? 'good' : 'bad'}">${s.ans === q.yes ? '' : t('Not quite. ', 'ठीक नहीं। ')}${q.why}</small>` : ''}</div>`
        : `<label class="chk"><input type="checkbox" data-act="ok" ${s.ok ? 'checked' : ''}> ${t("I understand returns aren't guaranteed.", 'मैं समझता/समझती हूँ कि रिटर्न की गारंटी नहीं है।')}</label>`;
      return shell(bar(s, date(s, x.m)) + `<div class="body">
        <span class="tag ${hold ? '' : 'w'}">${hold ? t('Nothing to do', 'कुछ नहीं करना है') : t('Needs your OK', 'आपकी मंज़ूरी चाहिए')}</span>
        <h2>${esc(x.title[k])}</h2><p class="msg">${esc(s.shown || x.text[k])}</p>
        ${same ? `<div class="mixrow"><span>${t('Mix', 'मिश्रण')}</span>${mixBar(after, s)}</div><p class="s up">${t('Your mix stays the same.', 'मिश्रण नहीं बदलेगा।')}</p>` : `<div class="two-mix"><div class="mixrow"><span>${t('Now', 'अभी')}</span>${mixBar(x.before, s)}</div><div class="mixrow"><span>${t('After', 'बाद में')}</span>${mixBar(after, s)}</div></div>`}
        ${opts.map((o, i) => `<button class="opt ${n === i ? 'on' : ''}" data-act="opt:${i}"><i></i><b>${esc(o.t[k])}</b><span>${esc(o.d[k])}</span></button>`).join('')}
        ${got && !hold ? `<div class="gg"><div><small>${t('What you get', 'फ़ायदा')}</small>${esc(got[k])}</div><div><small>${t('What you give up', 'नुकसान')}</small>${esc(lost[k])}</div></div>` : ''}</div>`,
        hold ? `<button class="btn" data-act="go:home">${t('OK', 'ठीक है')}</button>` : `${gate}<button class="btn" data-act="approve" ${ready ? '' : 'disabled'}>${t('Approve with UPI PIN', 'UPI पिन से मंज़ूरी दें')}</button><button class="btn alt" data-act="go:home">${t('Not now, keep my plan', 'अभी नहीं, प्लान वैसा ही रखें')}</button>`);
    },
    tip(p, a, s) {
      const t = pick(s), r = s.heard || M.readTip(s.tip), c = r.claim, x = M.tipCheck(a, Math.min(s.month || Math.round(a.T / 2), a.T - 1), c, s.path), top = Math.max(x.up, x.target, x.plan), it = esc(name(s, a.g));
      const row = (l, v, col) => `<div><span>${l}</span><b>${inr(v)}</b><em style="background:${col};width:${Math.min(100, v / top * 100)}%"></em></div>`, base = row(t(`Price in ${when(a.T)}`, `${hwhen(a.T)} में दाम`), x.target, '#0d1f1a') + row(t('Your plan now', 'आपका प्लान'), x.plan, '#00a37a');
      const gap = v => Math.max(0, x.target - v), miss = v => gap(v) > 0 ? t(`${inr(gap(v))} short`, `${inr(gap(v))} कम`) : t('still enough', 'फिर भी काफ़ी');
      const R = {
        shares: [t('The claim: move everything to shares.', 'दावा: सारा पैसा शेयरों में डालो।'), base + row(t('Tip, if shares rise 10%', 'सलाह, शेयर 10% बढ़े तो'), x.up, '#f0642f') + row(t('Tip, if shares fall 20%', 'सलाह, शेयर 20% गिरे तो'), x.down, '#f0642f'),
          t(`If the tip is right, you'd have ${inr(Math.abs(x.up - x.plan))} ${x.up >= x.plan ? 'more' : 'less'}. If it's wrong, you're ${miss(x.down)}${gap(x.down) ? a.g.fixed ? ' and the date can’t move' : ` and the ${it} has to wait` : ''}.`, `सलाह सही निकली तो ${inr(Math.abs(x.up - x.plan))} ${x.up >= x.plan ? 'ज़्यादा' : 'कम'} मिलेंगे। गलत निकली तो ${miss(x.down)}${gap(x.down) ? a.g.fixed ? ' पड़ेंगे और तारीख नहीं बदल सकती' : ' पड़ेंगे और लक्ष्य टल जाएगा' : ''}।`)],
        stay: x.rally ? [t('The claim: stay in shares for more upside.', 'दावा: और फ़ायदे के लिए शेयरों में बने रहो।'), row(t(`Price in ${when(a.ownT)}`, `${hwhen(a.ownT)} में दाम`), x.rally.target, '#0d1f1a') + row(t('Lock it in now', 'अभी सुरक्षित करें'), x.rally.locked, '#00a37a') + row(t('Stay, if shares rise 10%', 'रुकें, शेयर 10% बढ़े तो'), x.rally.up, '#f0642f') + row(t('Stay, if shares fall 20%', 'रुकें, शेयर 20% गिरे तो'), x.rally.dn, '#f0642f'),
            x.rally.locked >= x.rally.target ? t(`All your money is in shares and they're up 25%. You already have enough. Staying could add about ${inr(Math.max(0, x.rally.up - x.rally.locked))} you don't need${x.rally.dn < x.rally.target ? `, or leave you ${inr(x.rally.target - x.rally.dn)} short` : `, or cost you ${inr(x.rally.locked - x.rally.dn)}`}.`, `आपका सारा पैसा शेयरों में है और वे 25% बढ़े हैं। आपके पास पहले से काफ़ी है। रुकने पर करीब ${inr(Math.max(0, x.rally.up - x.rally.locked))} और मिल सकते हैं, या ${x.rally.dn < x.rally.target ? `${inr(x.rally.target - x.rally.dn)} कम पड़ सकते हैं` : `${inr(x.rally.locked - x.rally.dn)} घट सकते हैं`}।`)
              : t(`All your money is in shares and they're up 25%. Staying could leave you ${inr(x.rally.target - x.rally.dn)} short. Locking in now leaves you ${inr(x.rally.target - x.rally.locked)} short, which a bigger payment can close.`, `आपका सारा पैसा शेयरों में है और वे 25% बढ़े हैं। रुकने पर ${inr(x.rally.target - x.rally.dn)} कम पड़ सकते हैं। अभी सुरक्षित करें तो ${inr(x.rally.target - x.rally.locked)} कम पड़ेंगे, जिसे बड़ी किस्त से पूरा कर सकते हैं।`)]
          : a.equity ? [t('The claim: stay in shares for more upside.', 'दावा: और फ़ायदे के लिए शेयरों में बने रहो।'), base + row(t('Stay, if shares rise 10%', 'रुकें, शेयर 10% बढ़े तो'), x.holdUp, '#f0642f') + row(t('Stay, if shares fall 20%', 'रुकें, शेयर 20% गिरे तो'), x.holdDown, '#f0642f'), t(`You can stay, inside your limit. Only ${pct(x.share)}% of your money is in shares, and that limit shrinks to 0% as the date gets close.`, `अपनी सीमा के अंदर आप रुक सकते हैं। आपके पैसे का सिर्फ़ ${pct(x.share)}% शेयरों में है, और तारीख पास आने पर यह सीमा 0% हो जाती है।`)]
          : [t('The claim: stay in shares for more upside.', 'दावा: और फ़ायदे के लिए शेयरों में बने रहो।'), base + row(t('In shares, if they rise 10%', 'शेयरों में, 10% बढ़े तो'), x.up, '#f0642f') + row(t('In shares, if they fall 20%', 'शेयरों में, 20% गिरे तो'), x.down, '#f0642f'),
            t(`Your money isn't in shares, so there's nothing to stay in. ${x.plan >= x.target ? 'Your plan already reaches the price, so you don’t need the upside. ' : ''}If you went in now and shares fell 20%, you'd be ${miss(x.down).replace('still enough', 'cutting it close')}.`, `आपका पैसा शेयरों में नहीं है, इसलिए रुकने की बात ही नहीं है। ${x.plan >= x.target ? 'आपका प्लान पहले से दाम तक पहुँचता है। ' : ''}अभी शेयरों में गए और 20% गिरावट आई, तो ${miss(x.down)}।`)],
        gold: [t('The claim: put it in gold.', 'दावा: सोने में लगाओ।'), base + row(t('Tip, if gold rises 10%', 'सलाह, सोना 10% बढ़े तो'), x.up, '#f0642f') + row(t('Tip, if gold falls 20%', 'सलाह, सोना 20% गिरे तो'), x.down, '#f0642f'), t(`Gold can swing like shares do. If it fell 20%, you'd be ${miss(x.down)}. That's too much for a date this close, so Manzil leaves gold out.`, `सोने का दाम भी शेयरों की तरह घटता-बढ़ता है। 20% गिरा तो ${miss(x.down)}। इतनी पास की तारीख के लिए यह ठीक नहीं, इसलिए मंज़िल में सोना नहीं है।`)],
        chit: [t('The claim: put it in a chit fund.', 'दावा: चिट फंड में लगाओ।'), base + row(t('If half of it never came back', 'अगर आधा पैसा न लौटे'), x.half, '#f0642f'), t(`A chit fund depends on the organiser and every member paying up. If half never came back, you'd be ${miss(x.half)}. Manzil doesn't use them.`, `चिट फंड में पैसा आयोजक और बाकी सदस्यों पर टिका होता है। आधा न लौटा तो ${miss(x.half)}। मंज़िल में इसका विकल्प नहीं है।`)],
        loan: x.borrow < 500 ? [t('The claim: borrow and buy now.', 'दावा: लोन लेकर अभी खरीदो।'), base, t(`You already have enough to buy it at today's price of ${inr(x.price)}, so there's nothing to borrow.`, `आज के दाम ${inr(x.price)} के लिए आपके पास पहले से पैसा है, इसलिए लोन की ज़रूरत नहीं।`)]
          : [t('The claim: borrow and buy now.', 'दावा: लोन लेकर अभी खरीदो।'), row(t('Price today', 'आज का दाम'), x.price, '#0d1f1a') + row(t('You have now', 'अभी आपके पास'), x.now, '#00a37a') + row(t('You’d have to borrow', 'लोन लेना पड़ेगा'), x.borrow, '#f0642f'), t(`At 12% a year, our assumption, that's about ${inr(x.emi)} a month for ${x.left} ${x.left === 1 ? 'month' : 'months'}, and ${inr(x.interest)} goes in interest. ${a.sip ? `Your plan asks for ${inr(a.sip)} a month, and you can pause it.` : 'Your plan asks for nothing more.'}`, `12% सालाना ब्याज मानें, जो हमारा अनुमान है, तो ${x.left} महीने तक करीब ${inr(x.emi)} महीना देना होगा, और ${inr(x.interest)} ब्याज में जाएँगे। ${a.sip ? `आपके प्लान में ${inr(a.sip)} महीना है और उसे रोका जा सकता है।` : 'आपके प्लान में और कुछ नहीं देना है।'}`)],
        exit: [t('The claim: take your money out now.', 'दावा: पैसा अभी निकाल लो।'), base + row(t('Tip, all in savings', 'सलाह, सब सेविंग्स में'), x.exit, '#4d5fe8'),
          a.equity ? t(`Only a small part of your money is in shares. Taking everything out would leave you ${miss(x.exit)}.`, `आपका थोड़ा ही पैसा शेयरों में है। सब निकालने पर ${miss(x.exit)}।`) : t(`Your money isn't in shares, so a market fall is no reason to exit. Moving it all to savings would leave you ${miss(x.exit)}.`, `आपका पैसा शेयरों में नहीं है, इसलिए गिरावट से निकलने की वजह नहीं बनती। सब सेविंग्स में लाने पर ${miss(x.exit)}।`)],
        stop: [t('The claim: stop your monthly payment.', 'दावा: हर महीने की किस्त बंद करो।'), base + row(t('Tip, no more payments', 'सलाह, किस्त बंद'), x.stop, '#f0642f'), t(`Stopping now leaves you ${miss(x.stop)}. If money is tight, pause for a month or two instead.`, `अभी बंद करने पर ${miss(x.stop)}। पैसे की तंगी हो तो एक-दो महीने रोक सकते हैं।`)],
        fno: [t('The claim: trade F&O or intraday.', 'दावा: F&O या इंट्राडे में लगाओ।'), base + row(t('If half of it were lost', 'अगर आधा पैसा डूबे'), x.half, '#f0642f'), t(`Losing half would leave you ${miss(x.half)}. Manzil has no way to do this, on purpose.`, `आधा डूबा तो ${miss(x.half)}। मंज़िल में इसका विकल्प जान-बूझकर नहीं है।`)],
        crypto: [t('The claim: put it in crypto.', 'दावा: क्रिप्टो में लगाओ।'), base + row(t('If half of it were lost', 'अगर आधा पैसा डूबे'), x.half, '#f0642f'), t(`Losing half would leave you ${miss(x.half)}. Manzil has no way to do this, on purpose.`, `आधा डूबा तो ${miss(x.half)}। मंज़िल में इसका विकल्प जान-बूझकर नहीं है।`)],
        pick: [t('It asks for a fund, a stock or a forecast.', 'यह फंड, शेयर या भविष्यवाणी के बारे में है।'), base, t(`We can't name a fund or predict a price. What we can say is whether your ${it} plan works, and it ${x.plan >= x.target ? 'does' : 'is ' + miss(x.plan)}.`, `हम फंड का नाम या भविष्य का दाम नहीं बता सकते। इतना बता सकते हैं कि आपका प्लान ${x.plan >= x.target ? 'ठीक चल रहा है' : miss(x.plan) + ' है'}।`)]
      }[c] || [t("We can't tell what this message wants you to do.", 'यह मैसेज आपसे क्या करवाना चाहता है, हम समझ नहीं पाए।'), base, t('Your plan stays as it is. Paste the whole forward, or type what your friend said.', 'आपका प्लान वैसा ही है। पूरा मैसेज पेस्ट करें, या दोस्त ने जो कहा वह लिखें।')];
      const flags = r.flags.map(f => `<span class="tag w">${f === 'promise' ? t('It promises a return. No one can', 'यह रिटर्न का वादा करता है। कोई नहीं कर सकता') : t('It rushes you', 'यह जल्दबाज़ी कराता है')}</span>`).join(' ');
      return shell(bar(s, t('Check a tip', 'सलाह जाँचें')) + `<div class="body">
        <h2>${t('Is this tip good for your goal?', 'क्या यह सलाह आपके लक्ष्य के लिए ठीक है?')}</h2>
        ${s.still ? `<p class="bubble">${esc(s.tip)}</p>` : `<textarea id="tiptext" class="bubble" rows="3" maxlength="500" ${s.busy ? 'readonly' : ''} aria-label="${t('Paste the message', 'मैसेज पेस्ट करें')}">${esc(s.tip)}</textarea><button class="btn alt thin" data-act="readtip" ${s.busy ? 'disabled' : ''}>${s.busy ? t('Reading…', 'पढ़ रहे हैं…') : t('Check this message', 'यह मैसेज जाँचें')}</button>`}
        ${s.busy ? '' : `${flags ? `<div>${flags}</div>` : ''}<p class="m">${R[0]}</p><div class="range">${R[1]}</div><p class="say">${R[2]}</p>`}
        <p class="s">${t('No one can know what markets will do. Rises and falls here are examples, not forecasts.', 'बाज़ार क्या करेगा, कोई नहीं जानता। यहाँ के आँकड़े उदाहरण हैं, भविष्यवाणी नहीं।')}</p></div>`,
        `<button class="btn" data-act="go:home">${t('Keep my plan', 'मेरा प्लान रखें')}</button><button class="btn alt" data-act="adviser">${t('Talk to a registered adviser', 'रजिस्टर्ड सलाहकार से बात करें')}</button>`);
    },
    done(p, a, s) {
      const x = s.mo, t = pick(s), o = x && x.options && x.options[s.opt || 0], adv = s.adviser;
      return shell(bar(s, adv ? t('Adviser', 'सलाहकार') : t('Done', 'हो गया'), false) + `<div class="body mid">
        ${adv ? '' : '<svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r="36" fill="#d9f4ea"/><path d="M23 39l11 11 20-23" fill="none" stroke="#00a37a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>'}
        <h2>${adv ? t('Your plan stays as it is while you ask', 'पूछने तक आपका प्लान वैसा ही रहेगा') : x ? esc(o.t[i2(s)]) : t(`Your plan starts in ${when(1)}`, `आपका प्लान ${hwhen(1)} से शुरू होगा`)}</h2>
        <p class="m">${adv ? t('In the full product this opens a chat with a SEBI-registered adviser, who can see your goal only if you share it.', 'पूरे प्रोडक्ट में यहाँ SEBI में रजिस्टर्ड सलाहकार से बात होगी। आप शेयर करें तभी वे आपका लक्ष्य देख पाएँगे।') : x ? t('We saved a copy of what you approved and why. You can undo it until 9 pm today.', 'आपने क्या और क्यों मंज़ूर किया, हमने इसकी कॉपी रख ली है। आज रात 9 बजे तक आप इसे बदल सकते हैं।') : a.sip ? t(`${inr(a.sip)} a month by AutoPay. You'll get a reminder a day before each payment.`, `हर महीने ${inr(a.sip)} AutoPay से। हर किस्त से एक दिन पहले याद दिलाया जाएगा।`) : t('Nothing more to pay. We check the price every month.', 'और कुछ नहीं देना। हम हर महीने दाम जाँचेंगे।')}</p></div>`, `<button class="btn" data-act="go:home">${t('Go to my goal', 'मेरे लक्ष्य पर जाएँ')}</button>`);
    }
  };
  Object.assign(M, { screens: S, mixBar, pathChart, esc, optionText, question });
})(typeof window !== 'undefined' ? window : globalThis);
