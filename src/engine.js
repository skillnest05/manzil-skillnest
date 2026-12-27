/* Manzil allocation engine. Fixed rules, no AI in this file.
   Convention (from the brief): returns compound once a year. Inside a year, interest accrues
   pro rata (simple) and is added to the balance at month 12, 24, 36. Contributions land at month end. */
(function (root) {
  const RULES = {
    stress: 0.40,            // equity fall we plan for
    cashStart: 0.10,         // savings share while the goal is more than 3 months away
    equityCap: [             // most equity allowed, by months left
      { min: 25, cap: 0.30 }, { min: 13, cap: 0.20 }, { min: 7, cap: 0.10 }, { min: 0, cap: 0 }
    ],
    cashGlide: { 3: 1 / 3, 2: 2 / 3, 1: 1, 0: 1 },   // months left -> savings share
    driftTrigger: 0.01,      // act only if the gap is above 1% of the target
    roundTo: 50
  };
  const RATES = { savings: 0.03, debt: 0.07, equity: 0.10 };

  const horizonCap = left => (RULES.equityCap.find(r => left >= r.min) || { cap: 0 }).cap;
  const roundUp = (x, s = RULES.roundTo) => Math.ceil((x - 1e-6) / s) * s;

  // Most equity (rupees and share) that a user can hold and still repair after a crash
  function equityLimit({ left, corpus, repairPerMonth, repairMonths }) {
    const budget = repairPerMonth * Math.min(repairMonths, left);
    const rupees = budget / RULES.stress;
    const byRepair = corpus > 0 ? rupees / corpus : 0;
    const raw = Math.min(horizonCap(left), byRepair);
    return { budget, rupees, byRepair, byHorizon: horizonCap(left), share: Math.floor(raw * 20 + 1e-9) / 20 };
  }

  /* Simulate a plan.
     p: {start, sip, months, equity (start share), cash (start share), glide:bool}
     o.rate(asset, month) -> annual rate; o.sip(month) -> contribution; o.shock(month) -> equity jump
     o.act(month, api) -> hook after the month's cash flows */
  function simulate(p, o = {}) {
    const A = ['savings', 'debt', 'equity'];
    const rate = o.rate || (a => RATES[a]);
    const sipOf = o.sip || (() => p.sip);
    const b = {}; A.forEach(a => b[a] = { P: 0, I: 0 });
    const eq0 = p.equity || 0, cash0 = p.cash == null ? RULES.cashStart : p.cash;
    b.equity.P = p.start * eq0; b.savings.P = p.start * cash0; b.debt.P = p.start * (1 - eq0 - cash0);
    const bal = a => b[a].P + b[a].I, total = () => A.reduce((s, a) => s + bal(a), 0);
    const move = (from, to, amt) => {
      const x = Math.min(amt, bal(from)); if (x <= 0) return 0;
      const f = x / bal(from); b[from].P *= 1 - f; b[from].I *= 1 - f; b[to].P += x; return x;
    };
    const log = [{ m: 0, savings: bal('savings'), debt: bal('debt'), equity: bal('equity'), total: total() }];
    let paid = p.start;
    for (let m = 1; m <= p.months; m++) {
      const left = p.months - m;
      A.forEach(a => { b[a].I += b[a].P * rate(a, m) / 12; });
      const j = o.shock ? o.shock(m) : 0;
      if (j) { b.equity.P *= 1 + j; b.equity.I *= 1 + j; }
      const c = sipOf(m); paid += c;
      const toCash = p.glide !== false && left <= 3 ? 1 : cash0;
      b.savings.P += c * toCash; b.debt.P += c * (1 - toCash);   // new money never goes to equity
      if (m % 12 === 0) A.forEach(a => { b[a].P += b[a].I; b[a].I = 0; });
      if (o.act) o.act(m, { bal, total, move, left });
      if (p.glide !== false) {
        const cap = horizonCap(left), ex = bal('equity') - cap * total();
        if (ex > 1) move('equity', 'debt', ex);
        const want = RULES.cashGlide[left];
        if (want) { const need = want * total() - bal('savings'); if (need > 0) move('debt', 'savings', need); }
      }
      log.push({ m, savings: bal('savings'), debt: bal('debt'), equity: bal('equity'), total: total() });
    }
    return { end: total(), paid, log };
  }

  // Smallest contribution that reaches the target
  function solveSip(p, target, o = {}, from = 1, base = 0) {
    let lo = 0, hi = target;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const r = simulate(p, Object.assign({}, o, { sip: m => m >= from ? mid : base }));
      if (r.end >= target) hi = mid; else lo = mid;
    }
    return hi;
  }

  const priceAt = (price, infl, months) => price * Math.pow(1 + infl, months / 12);

  const api = { RULES, RATES, horizonCap, equityLimit, simulate, solveSip, priceAt, roundUp };
  if (typeof module !== 'undefined') module.exports = api; else root.Manzil = api;
})(typeof window !== 'undefined' ? window : globalThis);
