// Measures the live model on a deployed site. It uses the site's own key, and part of that day's free quota.
// Run: node test/live.test.js https://manzil-skillnest.vercel.app goals|tips|write [-v]
const [site = '', part = 'goals'] = process.argv.slice(2), v = process.argv.includes('-v'), origin = new URL(site).origin, gap = 5000;      // the site allows 15 requests a minute
const times = [], wait = ms => new Promise(r => setTimeout(r, ms)); let waits = 0;
// One at a time. When the quota for the minute is used up, everything waits and the same sentence is sent again: that says nothing about how well it reads
async function ask(body, tries = 6) {
  const from = Date.now(), r = await fetch(origin + '/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) }), out = await r.json(), took = Date.now() - from;
  if ((out.error === 'busy' || out.error === 'overloaded') && tries) { waits++; await wait(20000); return ask(body, tries - 1); }
  if (r.ok) times.push(took); await wait(Math.max(0, gap - took)); return r.ok ? out : { failed: `${r.status} ${JSON.stringify(out)}` };
}
async function each(list, run) { for (const x of list) await run(x); }
const done = line => { times.sort((a, b) => a - b); console.log(line); if (times.length) console.log(`Answer time: middle ${(times[times.length >> 1] / 1000).toFixed(1)}s, slowest ${(times[times.length - 1] / 1000).toFixed(1)}s. Waited for quota ${waits} times`); };
(async () => {
  if (!(await (await fetch(origin + '/api/ai')).json()).live) { console.log('The live model is off on this site.'); process.exit(1); }
  if (part === 'goals') {
    const keys = ['item', 'price', 'months', 'start', 'sip', 'income'], by = {}; let right = 0, wrong = 0, failed = 0;
    await each(require('./goals.js'), async ([lang, text, want]) => { const r = await ask({ task: 'goal', text }), got = r.fields || {}, off = keys.filter(k => got[k] !== want[k]); (by[lang] = by[lang] || [0, 0])[1]++;
      if (r.failed) failed++; else if (!off.length) { right++; by[lang][0]++; } else if (off.some(k => got[k] != null)) wrong++;
      if (v && (r.failed || off.length)) console.log(`${lang}: ${text}\n   ${r.failed || off.map(k => `${k}: wanted ${want[k]}, got ${got[k]}`).join('; ')}`); });
    done(`${Object.entries(by).map(([l, [a, b]]) => `${l} ${a}/${b}`).join(', ')}\nFully right: ${right} of 40. With a wrong value, not just a missing one: ${wrong}. No answer: ${failed}`);
  } else if (part === 'tips') {
    const list = require('./tips.js'); let right = 0; await each(list, async ([text, want]) => { const r = await ask({ task: 'tip', text }); if (r.claim === want) right++; else if (v) console.log(`${text}: wanted ${want}, got ${r.failed || r.claim}`); });
    done(`Tips: ${right} of ${list.length} right`);
  } else {
    // Every update for the four people, both languages, held to the same number lock as on the phone
    const fs = require('fs'), path = require('path'), w = {}, vm = require('vm'); w.window = w; vm.createContext(w); for (const f of ['engine.js', 'plans.js', 'reader.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), w);
    const M = w.Manzil, seen = new Map(); for (const g of Object.values(M.PEOPLE)) { const p = M.buildPlan({ ...g }), a = M.activate(p, p.best); for (const way of ['plan', 'tip']) for (const x of Object.values(M.moments(a, way))) x.text.forEach((t, i) => { const m = M.mask(t); seen.set(i + m.draft, { lang: i ? 'hi' : 'en', ...m }); }); }
    const all = [...seen.values()], list = all.filter((_, i) => i % Math.ceil(all.length / 36) === 0); let passed = 0;
    await each(list, async m => { const r = await ask({ task: 'write', lang: m.lang, draft: m.draft }), f = r.failed ? { ok: false, problem: r.failed } : M.fill(r.message, m.facts, '', m.draft); if (f.ok) passed++; if (v || !f.ok) console.log(`${f.ok ? 'ok   ' : 'STOP '} ${m.lang}  ${f.ok ? f.text : f.problem + ' | ' + r.message}`); });
    done(`Updates that passed the number lock: ${passed} of ${list.length} tried, out of ${all.length}`);
  }
})();
