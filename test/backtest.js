/* Runs Aarav's plan from every month that real prices allow, and compares it with putting everything in shares.
   Shares: Nifty 50 month-end level (dividends not included). Debt: month-end NAV of three real short-term debt funds. Savings: 3% a year.
   The bike's price still rises 5% a year. Tax, fees and exit loads are ignored.
   Run: node test/backtest.js   (needs the internet). Optional: a file for the results, and a file to keep the downloaded prices in */
const fs = require('fs'), path = require('path'), E = require(fs.existsSync(path.join(__dirname, '../engine.js')) ? '../engine.js' : '../src/engine.js');
const FUNDS = { 101665: 'Nippon India Short Term', 113047: 'HDFC Short Term', 112354: 'Axis Short Term' }, T = 24, PAY = 3500, START = 40000, target = E.priceAt(120000, .05, T), R = E.RULES;
const get = async (u, tries = 5) => { try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.json(); } catch (e) { if (tries > 1) return get(u, tries - 1); throw e; } };
const next = k => { let [y, m] = k.split('-').map(Number); if (++m > 12) { m = 1; y++; } return `${y}-${String(m).padStart(2, '0')}`; };
async function load() {
  const kept = process.argv[3]; if (kept && fs.existsSync(kept)) return JSON.parse(fs.readFileSync(kept, 'utf8'));
  const [n, ...f] = await Promise.all(['https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?range=max&interval=1mo', ...Object.keys(FUNDS).map(c => `https://api.mfapi.in/mf/${c}`)].map(get)), r = n.chart.result[0], nifty = {}, funds = {}, daily = {};
  r.timestamp.forEach((t, i) => { const v = r.indicators.quote[0].close[i]; if (v) nifty[new Date((t + 20000) * 1000).toISOString().slice(0, 7)] = v; });
  Object.keys(FUNDS).forEach((c, i) => { const d = f[i].data.map(x => [x.date.split('-').reverse().join('-'), Number(x.nav)]).filter(x => x[1] > 0).reverse(); daily[c] = d; funds[c] = {}; for (const [day, v] of d) funds[c][day.slice(0, 7)] = v; });
  if (kept) fs.writeFileSync(kept, JSON.stringify({ nifty, funds, daily }));
  return { nifty, funds, daily };
}
// One 24-month run on real prices. mix = starting shares of money; check = ask for a bigger payment when the gap passes 1%
function run(H, debt, k, { equity = 0, all = false, check = false, pay: first = PAY }) {
  const f = R.floor.base; let s = all ? 0 : START * f, e = all ? START : START * equity, d = START - s - e, pay = first, asked = false;
  for (let m = 1; m <= T; m++) {
    const n = next(k), left = T - m, glide = !all && left <= 3; s *= Math.pow(1 + E.RATES.savings, 1 / 12); d *= debt[n] / debt[k]; e *= H.nifty[n] / H.nifty[k];
    if (all) e += pay; else {
      s += pay * (glide ? 1 : f); d += pay * (glide ? 0 : 1 - f); const total = s + d + e, cap = E.timeLimit(left) * total; if (e > cap) { d += e - cap; e = cap; }
      const w = R.glide[left]; if (w && w * total > s) { d -= w * total - s; s = w * total; }
      if (check && left > 0) { const now = { start: total, months: left, cash: Math.min(1, s / total) }; if (target - E.simulate({ ...now, sip: pay }).end > R.trigger * target) { pay = E.roundUp(E.least(x => E.simulate({ ...now, sip: x }).end >= target, target)); asked = true; } }
    } k = n;
  } return { end: s + d + e, pay, asked };
}
(async () => {
  const H = await load(), out = { target, funds: {} };
  for (const c in FUNDS) {
    const debt = H.funds[c], ks = Object.keys(debt).filter(k => { for (let i = 0, q = k; i <= T; i++, q = next(q)) if (!debt[q] || !H.nifty[q]) return false; return true; }), of = o => ks.map(k => run(H, debt, k, o));
    const sum = r => { const e = r.map(x => x.end), w = e.indexOf(Math.min(...e)); return { reached: e.filter(x => x >= target).length / e.length, badMiss: e.filter(x => x < target * .95).length / e.length, worst: Math.round(target - e[w]), worstStart: ks[w], asked: r.filter(x => x.asked).length / r.length, maxPay: Math.max(...r.map(x => x.pay)) }; };
    const plan = of({}), check = of({ check: true }), capped = of({ equity: .15 }), shares = of({ all: true }), lower = of({ pay: 3450 });
    let peak = H.daily[c][0], fall = 0, days = 0; const D = H.daily[c]; for (const x of D) if (x[1] >= peak[1]) peak = x; else { fall = Math.min(fall, x[1] / peak[1] - 1); days = Math.max(days, (new Date(x[0]) - new Date(peak[0])) / 864e5); }
    const lost = n => { let t = 0, l = 0, j = 0; for (const [day, v] of D) { const until = new Date(new Date(day).getTime() + n * 864e5).toISOString().slice(0, 10); while (j < D.length && D[j][0] < until) j++; if (j >= D.length) break; t++; if (D[j][1] < v) l++; } return l / t; };
    out.funds[c] = { name: FUNDS[c], from: ks[0], to: ks[ks.length - 1], starts: ks.length, plan: sum(plan), check: sum(check), capped: sum(capped), shares: sum(shares), lower: sum(lower), worstFall: fall, longestRecovery: days, lost90: lost(90), lost180: lost(180), series: ks.map((k, i) => [k, Math.round(check[i].end), Math.round(shares[i].end)]) };
    const p = x => (x * 100).toFixed(0) + '%', o = out.funds[c]; console.log(`\n${o.name}: ${o.starts} start months, ${o.from} to ${o.to}`); for (const [n, x] of [['Plan, no changes', o.plan], ['Plan with the monthly check', o.check], ['Shares held to 15%', o.capped], ['Everything in shares', o.shares], ['Plan at ₹3,450, no changes', o.lower]]) console.log(`  ${n.padEnd(29)} reached ${p(x.reached)}, missed by over 5% ${p(x.badMiss)}, worst miss ₹${x.worst} (${x.worstStart})${x.asked ? `, asked for more ${p(x.asked)}, highest payment ₹${x.maxPay}` : ''}`);
    console.log(`  The fund itself: worst fall ${(fall * 100).toFixed(1)}%, longest recovery ${days} days, lost money in ${(o.lost90 * 100).toFixed(1)}% of 90-day and ${(o.lost180 * 100).toFixed(1)}% of 180-day periods`);
  }
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out));
})().catch(e => { console.error('Could not finish:', e.message); process.exit(1); });
