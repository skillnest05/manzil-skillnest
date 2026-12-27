// Throws thousands of goals at the plans, every event and every screen, in both languages. Run: node test/stress.test.js [how many goals] [seed]
const fs = require('fs'), path = require('path'), vm = require('vm'), dir = fs.existsSync(__dirname + '/../engine.js') ? path.join(__dirname, '..') : path.join(__dirname, '..', 'src');
const w = {}; w.window = w; vm.createContext(w); for (const f of ['engine.js', 'plans.js', 'reader.js', 'screens.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), w);
const M = w.Manzil, R = M.RULES; let seed = Number(process.argv[3]) || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, of = a => a[Math.floor(rnd() * a.length)], N = Number(process.argv[2]) || 1500;
const fails = {}; let checks = 0; const ok = (c, name, info) => { checks++; if (!c) (fails[name] = fails[name] || []).push(info); };
const bad = /NaN|undefined|null|Infinity|₹-|-₹|\[object|(?:Keep|At|at|Pay|paying|Same) ₹0(?![,\d])|₹0 (?:महीना|ही)/, enMonth = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) 20/;
const people = Array.from({ length: N }, () => ({ name: null, item: of(Object.keys(M.ITEMS)), price: Math.round(of([20, 45, 60, 80, 120, 180, 250]) * 1000 * (0.7 + rnd() * .6)), infl: of([0, .03, .05, .08, .12]), months: 6 + Math.floor(rnd() * 31), start: Math.round(rnd() * of([0, 20000, 60000, 90000])), sip: of([0, 500, 1000, 2000, 3000, 5000, 9000]), income: of([18000, 25000, 35000, 50000]), varies: rnd() < .3, fund: rnd() > .25, fixed: rnd() < .3, spare: of([0, 500, 1500]) }));
people.unshift({ ...M.AARAV });
for (const g of people) {
  const p = M.buildPlan(g), id = JSON.stringify(g); ok(p.options.length > 0 && p.find(p.best), 'has a suggestion', id);
  if (p.find('pay')) ok(!(p.best === 'pay' && !p.payOK && (p.find('cheaper') || (p.find('wait') && p.find('wait').T <= p.T + 12))), 'never suggests an unaffordable payment when there is another way', id);
  for (const o of p.options) {
    const a = M.activate(p, o.id), end = a.steady.end;
    if (o.id !== 'shares') { ok(end >= a.target - 1, `"${o.id}" reaches the price`, id); ok(a.equity === 0, 'no shares unless asked', id); }
    else ok(!g.fixed && g.fund !== false && a.equity <= M.timeLimit(a.T) + 1e-9 && a.equity * g.start * R.crash <= g.spare * 6 + 1, 'shares stay inside both limits', id);
    ok(a.cash >= p.floor - 1e-9, 'savings stay above the floor', id); const last = a.steady.log[a.T]; ok(last.debt + last.equity < 1, 'all in savings on the date', id);
    a.steady.log.forEach((l, m) => { ok(Math.abs(l.savings + l.debt + l.equity - l.total) < .01 && l.savings > -.01 && l.debt > -.01, 'the parts add up', id); ok(m === 0 || l.equity <= M.timeLimit(a.T - m) * l.total + 2, 'shares under the time limit every month', id); });
    const all = M.moments(a), tip = g.start + g.sip ? M.moments(a, 'tip') : {};       // with no money there is nothing to put in shares
    for (const [k, x] of [...Object.entries(all), ...Object.entries(tip)]) {
      const s = { lang: 'en', month: 1, opt: 0, mo: x, moId: k, g, text: '', tip: 'all in shares' };
      ok(!bad.test(JSON.stringify([x.text, x.title, x.options, x.gain, x.give, x.trace].map(v => v === undefined ? '' : v))), `clean words in ${k}`, id); ok(!enMonth.test([x.text[1], ...(x.options || []).flatMap(z => [z.t[1], z.d[1]])].join(' ')), 'Hindi has no English months', x.text[1]);
      for (const z of [x.before, x.after, ...(x.options || []).map(z => z.after).filter(Boolean)]) ok(Math.abs(z.savings + z.debt + z.equity - 1) < .001, 'mixes add to 100%', id);
      for (const [i, z] of (x.options || []).entries()) { const words = [...z.t, ...z.d].join(' ');
        if (g.fixed) ok(!/later|buy in|sooner|finish in|बाद$|खरीदें|जल्दी/i.test(words), 'a fixed date is never moved', `${k} ${words} ${id}`); else ok(!(/(\d+) months later/.test(words) && Number(RegExp.$1) > R.maxWait), 'never moves a date by more than a year', `${k} ${words}`);
        ok(!/₹0\b/.test(words), 'never offers a payment of nothing', `${k} ${words} ${id}`); if (x.options.length > 1) ok((z.gain || x.gain) && (z.give || x.give), 'every choice shows its trade-off', k);
        const pay = /^Pay ₹([\d,]+) a month from now/.exec(z.t[0]); if (pay && i === 0) ok(Number(pay[1].replace(/,/g, '')) <= p.lim.pay * g.income, 'the first choice is never a payment above the pay limit', id); }
      ok(x.kind === 'hold' ? !x.options : x.options.length > 0, 'a change always comes with a choice', id); for (const lang of ['en', 'hi']) for (let i = 0; i < (x.options || [1]).length; i++) ok(!bad.test(M.screens.moment(p, a, { ...s, lang, opt: i })), 'clean event screen', id);
      if (x.kind === 'hold' && a.short < 1 && x.end && k !== 'rally') ok(a.target - x.end <= .01 * a.target + 1 || k === 'price', 'says hold only when the gap is under 1%', `${k} ${id}`);
    }
    if (all.price.newSip) ok(M.simulate(a.base, { sip: m => m > all.price.m ? all.price.newSip : a.sip }).end >= all.price.target - 1, 'the new payment covers the dearer price', id);
    if (all.gst.safe) ok(M.simulate({ ...a.base, sip: a.sip, change: { m: all.gst.m, cash: 1 } }).end >= all.gst.target - 1, 'moving to savings still reaches the price', id);
    if (all.raise.safe) ok(M.simulate({ ...a.base, change: { m: all.raise.m, cash: 1 } }, { sip: m => m > all.raise.m ? all.raise.newSip : a.sip }).end >= a.target - 1, 'the safer raise option reaches the price', id);
    for (const lang of ['en', 'hi']) for (const scr of ['goal', 'about', 'check', 'choose', 'start', 'home', 'tip', 'done']) for (const tip of scr === 'tip' ? ['all in shares', 'exit now', 'try f&o', 'buy bitcoin', 'stop your sip', 'best fund?', 'stay invested', 'buy gold', 'chit fund', 'take a loan', 'hello'] : ['']) for (const path of scr === 'tip' && g.start + g.sip ? ['plan', 'tip'] : ['plan']) {
      const h = M.screens[scr](p, a, { lang, month: Math.round(a.T / 2), g, text: 'x', tip, path, mo: null }); ok(!bad.test(h), `clean ${scr} screen`, id + ' ' + (h.match(bad) || [])[0]);
      if (scr === 'home') ok(/on track|समय पर हैं/.test(h) === (a.short <= a.target * .01), 'home says on track only when it is', id);
    }
  }
}
for (const [k, v] of Object.entries(fails)) console.log(`FAIL ${v.length}x  ${k}\n      e.g. ${v[0]}`);
console.log(`${people.length} goals, ${checks} checks, ${Object.values(fails).reduce((a, b) => a + b.length, 0)} failures`); process.exit(Object.keys(fails).length ? 1 : 0);
