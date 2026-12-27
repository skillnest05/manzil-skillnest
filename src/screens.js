/* Screen renderers: state in, HTML string out. Used by the prototype (live) and the deck (static). */
(function (root) {
  const M = root.Manzil, { inr, when } = M;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = x => Math.round(x * 100);

  function mixBar(a) {
    const seg = (c, n, v) => v > 0.005 ? `<i class="${c}" style="width:${v * 100}%">${v > .3 ? pct(v) + '% ' + n : v > .07 ? pct(v) + '%' : ''}</i>` : '';
    return `<div class="mix">${seg('sv', 'savings', a.savings)}${seg('db', 'debt', a.debt)}${seg('eq', 'shares', a.equity)}</div>`;
  }

  // Money against the moving price. Used on Home and on the deck.
  function pathChart(p, m, o = {}) {
    const W = o.w || 300, H = o.h || 130, T = p.T, top = Math.max(p.target, p.steady.end) * 1.06, L = p.steady.log, pad = o.pad || { l: 0, r: 0, t: 8, b: 18 };
    const x = k => pad.l + k / T * (W - pad.l - pad.r), y = v => pad.t + (1 - v / top) * (H - pad.t - pad.b);
    const line = f => L.map((l, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(f(l, i)).toFixed(1)}`).join('');
    const area = (lo, hi) => line(hi) + L.map((l, i) => L.length - 1 - i).map(i => `L${x(i).toFixed(1)} ${y(lo(L[i], i)).toFixed(1)}`).join('') + 'Z';
    const c = o.dark === false ? { price: '#0d1f1a', t: '#56665f' } : { price: '#ffffff', t: '#bfe3d6' }, fs = o.fs || 12;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Money saved against the price of the ${esc(p.g.item)} over ${T} months">
      <path d="${area(() => 0, l => l.savings)}" fill="#6f7ff5"/><path d="${area(l => l.savings, l => l.total)}" fill="#19b98d"/>
      <path d="${line((l, i) => p.priceIn(i))}" fill="none" stroke="${c.price}" stroke-width="2" stroke-dasharray="5 4"/>
      ${m != null ? `<circle cx="${x(m)}" cy="${y(L[m].total)}" r="5" fill="#fff" stroke="#06382d" stroke-width="2"/>` : ''}
      ${o.extra ? o.extra(x, y) : ''}
      ${o.axis === false ? '' : `<text x="${x(0)}" y="${H - 4}" font-size="${fs}" fill="${c.t}">${when(0)}</text><text x="${x(T)}" y="${H - 4}" font-size="${fs}" fill="${c.t}" text-anchor="end">${when(T)}</text>`}</svg>`;
  }

  const bar = (t, right = '', back = true) => `<div class="bar">${back ? '<button data-act="back" aria-label="Back">‹</button>' : ''}<b>${t}</b>${right}</div>`;
  const lang = s => `<button data-act="lang" aria-label="Change language">${s.lang === 'hi' ? 'English' : 'हिंदी'}</button>`;
  const shell = (inner, foot) => `<div class="ph">${inner}${foot ? `<div class="foot">${foot}</div>` : ''}</div>`;
  const mic = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;

  const S = {
    goal(p, s) {
      const g = p.g, f = (id, v, w) => s.still ? `<b>${v}</b>` : `<input id="${id}" inputmode="numeric" aria-label="${w}" value="${v}">`;
      return shell(bar('New goal', '', false) + `<div class="body">
        <h2>What are you saving for?</h2>
        <textarea id="say" rows="3" aria-label="Describe your goal">${esc(s.text)}</textarea>
        <div style="display:flex;gap:12px;align-items:center"><button class="mic" data-act="parse" aria-label="Speak">${mic}</button><p class="s">Say it or type it in any language.<br>Tap to read it again.</p></div>
        <p class="m">Here's what we understood. Tap to fix anything.</p>
        <div class="rows">
          <div><span>Goal</span><b style="text-transform:capitalize">${esc(g.item)}</b></div>
          <div><span>Price today</span>${f('f-price', s.still ? inr(g.price) : g.price, 'Price today in rupees')}</div>
          <div><span>Needed in (months)</span>${f('f-months', g.months, 'Months until you need it')}</div>
          <div><span>Saved so far</span>${f('f-start', s.still ? inr(g.start) : g.start, 'Saved so far in rupees')}</div>
          <div><span>You can add each month</span>${f('f-sip', s.still ? inr(g.sip) : g.sip, 'Monthly amount in rupees')}</div>
        </div>
        <p class="s">Separate emergency fund? <b>Yes</b><br>Could you add ₹500 more for a few months if you had to? <b>Yes</b></p></div>`, `<button class="btn" data-act="go:check">Check my goal</button>`);
    },
    check(p) {
      const g = p.g, short = p.target - p.now.end, ok = short <= 0;
      const w = v => Math.min(100, v / p.target * 100);
      return shell(bar('Reality check') + `<div class="body">
        <h2>${ok ? `Good news. ${inr(g.sip)} a month is enough.` : `At ${inr(g.sip)} a month, you'd be ${inr(short)} short.`}</h2>
        <p class="m">Your ${esc(g.item)} costs ${inr(g.price)} today. If prices rise ${pct(g.infl)}% a year, it'll be about <b style="color:#0d1f1a">${inr(p.target)}</b> in ${when(p.T)}.</p>
        <div class="range">
          <div><span>Price in ${when(p.T)}</span><b>${inr(p.target)}</b><em style="background:#0d1f1a;width:100%"></em></div>
          <div><span>All in savings, 3% a year</span><b>${inr(p.savingsOnly)}</b><em style="background:#4d5fe8;width:${w(p.savingsOnly)}%"></em></div>
          <div><span>All in debt funds, 7% a year</span><b>${inr(p.debtOnly)}</b><em style="width:${w(p.debtOnly)}%"></em></div>
          <div><span>Our mix of the two</span><b>${inr(p.now.end)}</b><em style="background:linear-gradient(90deg,#4d5fe8 10%,#00a37a 10%);width:${w(p.now.end)}%"></em></div>
        </div>
        <p class="say">${ok ? `You can reach this without taking any share-market risk. You could even pay a little less.` : `${inr(p.sip - g.sip)} more a month closes this gap with no share-market risk. That's about ${inr((p.sip - g.sip) / 30)} a day.`}</p>
        <p class="s">Our mix keeps 10% in savings and moves everything to savings in the last three months, so it earns a little less than debt funds alone. Returns are assumptions, not promises.</p></div>`, `<button class="btn" data-act="go:choose">See my options</button>`);
    },
    choose(p, s) {
      const g = p.g, o = (i, t, d) => `<button class="opt ${s.pick === i ? 'on' : ''}" data-act="pick:${i}"><i></i><b>${t}</b><span>${d}</span></button>`;
      return shell(bar('Your options') + `<div class="body">
        <h2>Three ways to get your ${esc(g.item)}</h2>
        ${o(0, `Pay ${inr(p.sip)} a month${p.affordable ? ' · Suggested' : ''}`, `Ready in ${when(p.T)}. No shares. Reaches about ${inr(p.steady.end)}.`)}
        ${o(1, `Keep ${inr(g.sip)} and wait`, p.wait ? (p.wait > p.T ? `Ready in ${when(p.wait)}, ${p.wait - p.T} months later. No shares.` : `Ready in ${when(p.T)}. No shares.`) : 'This would take more than six years.')}
        ${o(2, `Keep ${inr(g.sip)} and add some shares`, `At most ${pct(p.stretch.share)}% in shares. Could end between ${inr(p.stretch.lo)} and ${inr(p.stretch.hi)}${p.stretch.hi < p.target ? ', which is still short' : ''}.`)}
        <p class="s">${s.pick === 2 ? `You told us you could add ₹500 a month for six months in an emergency. That covers a 40% fall on ${inr(p.lim.rupees)} of shares, so that's the limit.` : `We suggest the option that reaches your date with the least risk. We earn the same whichever you pick.`}</p>
        ${mixBar(s.pick === 2 ? { savings: .1, debt: .9 - p.stretch.share, equity: p.stretch.share } : { savings: .1, debt: .9, equity: 0 })}
        <button class="lnk" data-act="go:tip">A friend told me to do something else</button></div>`, `<button class="btn" data-act="go:start">Continue</button>`);
    },
    start(p, s) {
      const g = p.g, sip = s.pick === 0 ? p.sip : g.sip, end = s.pick === 1 && p.wait ? p.wait : p.T, eq = s.pick === 2 ? p.stretch.share : 0;
      const a = { savings: .1, debt: .9 - eq, equity: eq };
      return shell(bar('Start your plan') + `<div class="body">
        <h2>${inr(sip)} a month until ${when(end)}</h2>
        ${mixBar(a)}
        <div class="rows"><div><span>Debt funds</span><b>${inr(g.start * a.debt)} now, ${inr(sip * .9)} a month</b></div>
          <div><span>Savings</span><b>${inr(g.start * .1)} now, ${inr(sip * .1)} a month</b></div>
          ${eq ? `<div><span>Shares</span><b>${inr(g.start * eq)} now, nothing monthly</b></div>` : ''}
          <div><span>From ${when(end - 3)}</span><b>Everything moves to savings</b></div></div>
        <p class="say" style="font-size:15px"><b>What could go wrong.</b> If your money earned only 3% a year, you'd have about ${inr(M.simulate({ start: g.start, sip, months: end, equity: 0, cash: .1 }, { rate: () => .03 }).end)}. We'd warn you early and ask before changing anything.</p>
        <label class="chk"><input type="checkbox" data-act="ok" ${s.ok ? 'checked' : ''}> I understand returns aren't guaranteed and I can stop at any time.</label>
        <p class="s">General guidance at asset-class level, based on what you told us. For personal advice, talk to a SEBI-registered adviser.</p></div>`,
        `<button class="btn" data-act="begin" ${s.ok ? '' : 'disabled'}>Approve ${inr(sip)} AutoPay</button><button class="btn alt" data-act="go:choose">Change something</button>`);
    },
    home(p, s) {
      const m = s.month, l = p.steady.log[m], L = p.steady.log;
      return shell(bar('Manzil', lang(s), false) + `<div class="body">
        <div class="hero"><p class="m">${p.g.name}'s ${esc(p.g.item)}</p><p class="big">${inr(l.total)}</p><p class="m">of ${inr(p.target)} by ${when(p.T)}</p>${pathChart(p, m)}</div>
        <p class="say">${s.lang === 'hi' ? `आप समय पर हैं। अभी कुछ करने की ज़रूरत नहीं है।` : `You're on track. There's nothing to do this month.`}</p>
        <div class="rows"><div><span>Next payment</span><b>${inr(p.sip)} on 5 ${when(m + 1).split(' ')[0]}</b></div>
          <div><span>Mix today</span><b>${pct(l.savings / l.total)}% savings, ${pct(l.debt / l.total)}% debt</b></div>
          <div><span>Price today</span><b>${inr(p.priceIn(m))}, up ${((p.priceIn(m) / p.g.price - 1) * 100).toFixed(1)}%</b></div></div>
        <button class="lnk" data-act="go:tip">Check a tip before you act on it</button></div>`);
    },
    moment(p, s) {
      const hi = s.lang === 'hi', x = hi ? M.hindi(s.mo, s.moId, p) : s.mo, hold = x.kind === 'hold', n = s.opt || 0;
      const same = pct(x.before.savings) === pct(x.after.savings) && pct(x.before.equity) === pct(x.after.equity);
      const t = hi ? { why: 'यह सुझाव क्यों?', get: 'फ़ायदा', give: 'नुकसान', now: 'अभी', next: 'बाद में', keep: 'अभी नहीं, प्लान वैसा ही रखें', ok: 'मैं समझता/समझती हूँ कि रिटर्न की गारंटी नहीं है।', done: 'ठीक है' }
        : { why: 'How we worked this out', get: 'What you get', give: 'What you give up', now: 'Now', next: 'After', keep: 'Not now, keep my plan', ok: "I understand returns aren't guaranteed.", done: 'OK' };
      return shell(bar(hi ? M.hiDates(when(x.m)) : when(x.m), lang(s)) + `<div class="body">
        <span class="tag ${hold ? '' : 'w'}" style="align-self:flex-start">${hold ? (hi ? 'कुछ नहीं करना है' : 'Nothing to do') : (hi ? 'आपकी मंज़ूरी चाहिए' : 'Needs your OK')}</span>
        <h2>${esc(x.title)}</h2>
        <p style="font-size:15.5px;line-height:1.4">${esc(hi ? M.hiDates(x.hi) : x.en)}</p>
        ${same ? `<div class="mixrow"><span>${hi ? 'मिश्रण' : 'Mix'}</span>${mixBar(x.after)}</div><p class="s" style="margin-top:-6px">${hi ? 'मिश्रण नहीं बदलेगा।' : 'Your mix stays the same.'}</p>`
          : `<div style="display:grid;gap:6px"><div class="mixrow"><span>${t.now}</span>${mixBar(x.before)}</div><div class="mixrow"><span>${t.next}</span>${mixBar(x.after)}</div></div>`}
        ${(x.options || []).map((o, i) => `<button class="opt ${n === i ? 'on' : ''}" data-act="opt:${i}"><i></i><b>${esc(o[0])}</b><span>${esc(o[1])}</span></button>`).join('')}
        ${x.gain ? `<div class="gg"><div><small>${t.get}</small>${esc(x.gain)}</div><div><small>${t.give}</small>${esc(x.give)}</div></div>` : ''}
</div>`,
        hold ? `<button class="btn" data-act="go:home">${t.done}</button>` : `<label class="chk"><input type="checkbox" data-act="ok" ${s.ok ? 'checked' : ''}> ${t.ok}</label><button class="btn" data-act="approve" ${s.ok ? '' : 'disabled'}>${hi ? 'UPI पिन से मंज़ूरी दें' : 'Approve with UPI PIN'}</button><button class="btn alt" data-act="go:home">${t.keep}</button>`);
    },
    tip(p, s) {
      const t = M.tipCheck(p, s.month || Math.round(p.T / 2)), w = v => Math.min(100, v / Math.max(t.up, t.target) * 100);
      return shell(bar('Check a tip', lang(s)) + `<div class="body">
        <h2>${s.lang === 'hi' ? 'क्या यह सलाह आपके लक्ष्य के लिए ठीक है?' : 'Is this tip good for your goal?'}</h2>
        <p class="bubble">${esc(s.tip)}</p>
        <p class="m">${s.lang === 'hi' ? 'दावा: सारा पैसा शेयरों में डालो।' : 'The claim: move everything to shares.'}</p>
        <div class="range">
          <div><span>Price in ${when(p.T)}</span><b>${inr(t.target)}</b><em style="background:#0d1f1a;width:${w(t.target)}%"></em></div>
          <div><span>Your plan now</span><b>${inr(t.plan)}</b><em style="width:${w(t.plan)}%"></em></div>
          <div><span>Tip, if shares rise 10%</span><b>${inr(t.up)}</b><em style="background:#f0642f;width:${w(t.up)}%"></em></div>
          <div><span>Tip, if shares fall 20%</span><b>${inr(t.down)}</b><em style="background:#f0642f;width:${w(t.down)}%"></em></div></div>
        <p class="say">${s.lang === 'hi' ? `अगर सलाह सही निकली तो ${inr(t.up - t.plan)} ज़्यादा मिलेंगे। गलत निकली तो ${inr(t.target - t.down)} कम पड़ेंगे और बाइक टल जाएगी।` : `If the tip is right, you gain ${inr(t.up - t.plan)}. If it's wrong, you're ${inr(t.target - t.down)} short and the ${esc(p.g.item)} has to wait.`}</p>
        <p class="s">No one can know which will happen. The rise and fall here are examples, not forecasts.</p></div>`,
        `<button class="btn" data-act="go:home">Keep my plan</button><button class="btn alt" data-act="go:home">Talk to a registered adviser</button>`);
    },
    done(p, s) {
      const x = s.mo, o = x && x.options && x.options[s.opt || 0];
      return shell(bar('Done', '', false) + `<div class="body" style="justify-content:center">
        <svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r="36" fill="#d9f4ea"/><path d="M23 39l11 11 20-23" fill="none" stroke="#00a37a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <h2>${x ? esc(o[0]) : `Your plan starts in ${when(1)}`}</h2>
        <p class="m">${x ? 'We saved a copy of what you approved and why. You can undo it until 9 pm today.' : `${inr(s.pick === 0 ? p.sip : p.g.sip)} a month by AutoPay. Your bank will remind you a day before each payment.`}</p></div>`, `<button class="btn" data-act="go:home">Go to my goal</button>`);
    }
  };
  Object.assign(M, { screens: S, mixBar, pathChart, esc });
})(window);
