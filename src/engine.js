/* Manzil allocation engine. Fixed rules only: no AI in this file.
   Order: savings alone, then debt funds, then a bigger payment, a later date or a cheaper item.
   Shares come last, only if the user asks, and only as much as they could repair after a crash.
   Convention (from the brief): returns compound once a year. Inside a year, interest builds up in simple
   monthly steps and joins the balance at month 12, 24, 36. Payments land at month end. */
(function (root) {
  const RULES = {
    // Least share kept in savings while the goal is more than 3 months away
    floor: { base: 0.10, incomeVaries: 0.10, noFund: 0.20 },
    // Savings share in the last three months. A real short-term debt fund took up to 113 days to recover from a dip
    glide: { 3: 1 / 3, 2: 2 / 3, 1: 1, 0: 1 },
    // Most money allowed in shares, by months left
    shareCap: [{ min: 25, cap: 0.30 }, { min: 13, cap: 0.20 }, { min: 7, cap: 0.10 }, { min: 0, cap: 0 }],
    crash: 0.40,             // the fall in shares we plan for
    repairMonths: { steady: 6, varies: 3 },
    cushion: 0.005,          // a plan must still work if debt funds earn 0.5 points less, the size of the RBI move in December 2026
    trigger: 0.01,           // act only when the gap passes 1% of the price
    payLimit: { steady: 0.20, varies: 0.15 },   // most of a month's income that we suggest paying in
    shareStep: 0.05, payStep: 50,
    maxWait: 12,             // if the date can move, never offer to move it by more than a year
    loanRate: 0.12           // our assumption, used only when a tip says to borrow
  };
  const RATES = { savings: 0.03, debt: 0.07, equity: 0 };   // shares are planned at zero: any gain is a bonus

  const timeLimit = left => RULES.shareCap.find(r => left >= r.min).cap;
  const roundUp = (x, s = RULES.payStep) => Math.ceil((x - 1e-6) / s) * s;
  const priceAt = (price, rise, months) => price * Math.pow(1 + rise, months / 12);

  // Personal limits: how little can sit in savings, and how much could go in shares
  function limits(u) {
    const f = RULES.floor, floor = f.base + (u.varies ? f.incomeVaries : 0) + (u.fund === false ? f.noFund : 0);
    const months = Math.min(u.left, u.varies ? RULES.repairMonths.varies : RULES.repairMonths.steady);
    const budget = (u.spare || 0) * months, rupees = budget / RULES.crash, byRepair = u.money > 0 ? rupees / u.money : 0, byTime = timeLimit(u.left);
    const blocked = u.fund === false ? 'fund' : u.fixed ? 'date' : null;
    const share = blocked ? 0 : Math.floor(Math.min(byTime, byRepair) / RULES.shareStep + 1e-9) * RULES.shareStep;
    return { floor, budget, rupees, byRepair, byTime, blocked, share, pay: u.varies ? RULES.payLimit.varies : RULES.payLimit.steady };
  }

  /* Month-by-month simulation.
     p: { start, sip, months, cash (savings share), equity (share of starting money), change: { m, cash },
          stay: true skips the last-three-months move, glide: false switches off every timed move }
     o: { rate(asset, month), sip(month), shock(month) } */
  function simulate(p, o = {}) {
    const A = ['savings', 'debt', 'equity'], rate = o.rate || (a => RATES[a]), pay = o.sip || (() => p.sip);
    const b = {}; A.forEach(a => b[a] = { P: 0, I: 0 });
    const eq0 = p.equity || 0; let cash = p.cash == null ? RULES.floor.base : p.cash;
    b.equity.P = p.start * eq0; b.savings.P = p.start * Math.min(cash, 1 - eq0); b.debt.P = p.start - b.equity.P - b.savings.P;
    const bal = a => b[a].P + b[a].I, total = () => A.reduce((s, a) => s + bal(a), 0);
    const move = (from, to, amt) => { const x = Math.min(amt, bal(from)); if (x <= 0) return; const f = x / bal(from); b[from].P *= 1 - f; b[from].I *= 1 - f; b[to].P += x; };
    const setSavings = share => { const d = share * total() - bal('savings'); d > 0 ? move('debt', 'savings', d) : move('savings', 'debt', -d); };
    const row = m => ({ m, savings: bal('savings'), debt: bal('debt'), equity: bal('equity'), total: total() });
    const log = [row(0)]; let paid = p.start;
    for (let m = 1; m <= p.months; m++) {
      const left = p.months - m, gliding = p.glide !== false && !p.stay && left <= 3;
      A.forEach(a => { b[a].I += b[a].P * rate(a, m) / 12; });
      const j = o.shock ? o.shock(m) : 0; if (j) { b.equity.P *= 1 + j; b.equity.I *= 1 + j; }
      const c = pay(m); paid += c;
      b.savings.P += c * (gliding ? 1 : cash); b.debt.P += c * (gliding ? 0 : 1 - cash);     // new money never goes into shares
      if (m % 12 === 0) A.forEach(a => { b[a].P += b[a].I; b[a].I = 0; });
      if (p.change && p.change.m === m) { cash = p.change.cash; if (!gliding) setSavings(cash); }
      if (p.glide !== false) {
        const extra = bal('equity') - timeLimit(left) * total(); if (extra > 1) move('equity', 'debt', extra);
        const want = !p.stay && RULES.glide[left]; if (want && want * total() > bal('savings')) setSavings(want);
      }
      log.push(row(m));
    }
    return { end: total(), paid, log };
  }

  // The same plan if debt funds earn 0.5 points less. A plan has to pass this, not just the assumed return
  const cautious = (rate = a => RATES[a]) => (a, m) => rate(a, m) - (a === 'debt' ? RULES.cushion : 0);

  // Smallest x where test(x) is true
  function least(test, hi) { let lo = 0; for (let i = 0; i < 50; i++) { const x = (lo + hi) / 2; test(x) ? hi = x : lo = x; } return hi; }

  // Smallest monthly payment that reaches the target with savings and debt funds alone
  const leastPay = (p, target, floor) => roundUp(least(x => simulate({ ...p, equity: 0, cash: floor, sip: x }, { rate: cautious() }).end >= target, target));

  /* The mix for a payment, in this order:
     1. savings alone reach the target -> 100% savings
     2. savings and debt funds reach it, even if debt funds earn 0.5 points less -> the personal floor in savings, the rest in debt
     3. neither -> null, and the app has to offer a bigger payment, a later date or a cheaper item. Never more risk */
  function pickMix(p, target, floor, o = {}, at) {
    const end = cash => simulate(at == null ? { ...p, cash } : { ...p, change: { m: at, cash } }, { ...o, rate: cautious(o.rate) }).end;
    return end(1) >= target ? 1 : end(floor) >= target ? floor : null;
  }

  const api = { RULES, RATES, timeLimit, limits, simulate, cautious, least, leastPay, pickMix, priceAt, roundUp };
  if (typeof module !== 'undefined') module.exports = api; else root.Manzil = api;
})(typeof window !== 'undefined' ? window : globalThis);
