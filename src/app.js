/* Runs the prototype: keeps the state, handles taps and redraws the phone and the side panels. */
{
  const M = Manzil, $ = i => document.getElementById(i), T = (en, hi) => s.lang === 'hi' ? hi : en;
  const PEOPLE = {
    aarav: { label: 'Aarav, sales, Indore', note: 'From the brief', text: 'Do saal mein bike leni hai, 1.2 lakh ki hai. 40 hazaar bachaye hain, 3000 mahina daal sakta hoon.', g: M.PEOPLE.aarav },
    riya: { label: 'Riya, camera, Pune', note: 'From the brief', text: 'I need a camera in two years. It costs 80,000 today and I have 60,000 saved.', g: M.PEOPLE.riya },
    imran: { label: 'Imran, showroom sales', note: 'Salary plus incentives, so pay varies', text: 'Ek saal mein laptop lena hai 45 hazaar ka, 12 hazaar jama hai, 2500 mahina daal dunga', g: M.PEOPLE.imran },
    kavya: { label: 'Kavya, sister’s wedding', note: 'Fixed date, no emergency fund', text: 'बहन की शादी में एक लाख देने हैं, 18 महीने बाद, 30 हज़ार बचाए हैं, हर महीने 4,000 डाल सकती हूँ', g: M.PEOPLE.kavya }
  };
  const s = { screen: 'goal', who: 'aarav', text: PEOPLE.aarav.text, g: { ...PEOPLE.aarav.g }, pick: null, ok: false, ans: null, opt: 0, lang: 'en', month: 12, path: 'plan', mo: null, moId: null, slip: false, ask: [], note: '', adviser: false,
    tip: 'Bhai, market gira hua hai. Sab paisa equity mein daal do, 6 mahine mein double!' };
  let p, a;
  const TIPS = ['Stay invested for more upside', 'Exit now, the market will crash', 'Gold only goes up, put it all in gold', 'Just take a loan and buy it now', 'Which mutual fund is best?'];
  const FLOW = [['goal', 'Say the goal'], ['about', 'About you'], ['check', 'Reality check'], ['choose', 'Pick a plan'], ['start', 'Approve the start'], ['home', 'Home'], ['tip', 'Check a tip']];
  const EVENTS = () => { const it = (M.ITEMS[s.g.item] || M.ITEMS.goal).en, bike = ['bike', 'scooter'].includes(s.g.item); return [['dip', 'Shares fall 15%'], ['rally', 'Shares rise 25%'], ['price', `The ${it} gets dearer`], ['rate', 'The RBI cuts rates'], ['job', 'Two months without pay'], ['raise', 'A 20% raise'], ['gst', bike ? 'GST on it is cut' : `The ${it} gets cheaper`], ['glide', 'Three months to go']]; };
  const TRACES = {
    goal: [['AI', 'Turns everyday words into a price, a date and monthly savings'], ['Rule', 'Checks every field. Anything missing is asked for, never guessed'], ['You', 'Fix anything it got wrong']],
    about: [['Rule', 'Turns your answers into two limits: the least kept in savings and the most allowed in shares'], ['AI', 'Estimates how fast this item’s own price rises'], ['You', 'Change any answer and watch the limits move']],
    check: [['Rule', 'Price on the date = today’s price × its yearly rise'], ['Rule', 'Runs the plan on savings and debt funds only'], ['AI', 'Says the answer in plain words']],
    choose: [['Rule', 'Lists every way to close the gap: pay more, wait, go cheaper or limited shares'], ['Rule', 'Every plan must still work if debt funds earn 0.5 points less'], ['Rule', 'Suggests the least risky one that meets the date and fits your pay'], ['You', 'Choose']],
    start: [['Rule', 'Sets the split, the payment and the final move to savings'], ['You', 'Approve. Nothing moves before this']],
    home: [['Rule', 'Checks the gap every month'], ['AI', 'Writes the update. Most months it says there’s nothing to do']],
    tip: [['AI', 'Pulls the claim out of a message, screenshot or reel'], ['Rule', 'Runs that claim on your goal'], ['AI', 'Explains the result. It never says what the market will do'], ['You', 'Decide']],
    done: [['You', 'Approved it'], ['Rule', 'Saves the numbers, the reason and the time, so it can be audited']]
  };
  const num = v => { const n = String(v).replace(/[^\d.]/g, ''); return n === '' ? null : Number(n); };
  const goalReady = () => ['price', 'months', 'start', 'sip'].every(k => s.g[k] != null) && s.g.price >= 1000 && s.g.months >= 6 && s.g.months <= 36;
  const youReady = () => s.g.income > 0 && ['varies', 'fund', 'fixed'].every(k => s.g[k] != null);
  function plan() { if (!goalReady()) return; const g = { ...s.g, months: Math.round(s.g.months), income: s.g.income || 35000, spare: s.g.spare || 0, infl: s.g.infl == null ? .05 : s.g.infl }; p = M.buildPlan(g); a = M.activate(p, p.find(s.pick) ? s.pick : p.best); s.month = Math.max(1, Math.round(a.T / 2)); }

  /* The live model, when the site has a key for it. Everything below still works without it */
  const live = { on: false, last: '', drafts: {}, tips: {} }; let job = 0;
  async function ask(body, ms) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms), from = performance.now();
    try { const r = await fetch('api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal }); if (!r.ok) throw new Error(r.status); const out = await r.json(); live.last = `Its last answer took ${((performance.now() - from) / 1000).toFixed(1)} seconds.`; return out; }
    catch (e) { live.last = 'It didn’t answer just now, so the fixed rules took over.'; return null; } finally { clearTimeout(t); }
  }
  async function rewrite(key, draft) {
    live.drafts[key] = null;                                                                            // asked, no answer yet
    const r = await ask({ task: 'write', lang: s.lang, draft }, 12000); live.drafts[key] = (r && r.message) || false; if (s.screen === 'moment') draw(true);
  }

  // The writer's draft has names where the numbers go. The number lock fills them in, or blocks the draft
  function write(x) {
    const k = s.lang === 'hi' ? 1 : 0, { draft: source, facts, filled } = M.mask(x.text[k]), key = s.lang + source;
    if (live.on && live.drafts[key] === undefined) rewrite(key, source);
    const said = live.on && live.drafts[key], wait = live.on && said === null; let draft = said || source;
    if (s.slip) { const id = Object.keys(facts).find(n => /^money/.test(n)) || Object.keys(facts)[0]; if (id) { const wrong = /^money/.test(id) ? M.inr(num(facts[id]) * 1.1) : '12%'; draft = draft.replace(`{${id}}`, wrong); } else draft += ' 12%'; }
    Object.assign(facts, { when: k ? M.hwhen(a.T) : M.when(a.T), price: M.inr(x.target || a.target), reach: M.inr(x.locked || (x.kind === 'hold' && x.end) || a.steady.end) });
    const safe = k ? 'आपके लक्ष्य पर असर डालने वाला एक बदलाव हुआ है। {when} में दाम: {price}। अभी के प्लान से: {reach}। नीचे देखें कि आप क्या कर सकते हैं।' : 'Something changed that affects your goal. Price in {when}: {price}. Your plan reaches: {reach}. See below for what you can do.';
    return { draft, wait, filled, ...M.fill(draft, facts, said && !s.slip ? source : safe, said ? source : undefined) };
  }

  const btn = (attr, on, label, note = '', off = false) => `<button ${attr} aria-pressed="${on}" ${off ? 'disabled' : ''}>${label}${note ? `<small>${note}</small>` : ''}</button>`;
  function draw(keep) {
    const body = document.querySelector('.ph .body'), top = keep && body ? body.scrollTop : 0, el = document.activeElement, mark = el && el.closest('#phone') && (el.dataset.act ? `[data-act="${el.dataset.act}"]` : el.id && '#' + el.id);
    let w = null; if (s.screen === 'moment') { w = write(s.mo); s.wait = w.wait; s.shown = w.wait ? T('Writing this for you…', 'आपके लिए लिख रहे हैं…') : w.text; }
    s.heard = (live.on && live.tips[s.tip]) || null;
    $('phone').innerHTML = M.screens[s.screen](p, a, s); $('phone').lang = s.lang;
    if (s.screen === 'about' && !youReady()) document.querySelector('.ph .foot .btn').disabled = true;
    if (keep) document.querySelector('.ph .body').scrollTop = top;
    if (mark) { const f = document.querySelector('#phone ' + mark); if (f) f.focus({ preventScroll: true }); }
    $('people').innerHTML = Object.entries(PEOPLE).map(([k, v]) => btn(`data-who="${k}"`, s.who === k, v.label, v.note)).join('');
    $('flow').innerHTML = FLOW.map(([k, t]) => btn(`data-go="${k}"`, s.screen === k, t)).join('');
    $('path').innerHTML = btn('data-path="plan"', s.path === 'plan', 'On this plan') + btn('data-path="tip"', s.path === 'tip', 'All in shares, on a tip');
    $('events').innerHTML = EVENTS().map(([k, t]) => btn(`data-ev="${k}"`, s.screen === 'moment' && s.moId === k, t, '', !goalReady() || (s.path === 'tip' && ((k !== 'dip' && k !== 'rally') || !(s.g.start + s.g.sip))))).join('');
    $('mode').innerHTML = live.on ? `<b>Live AI model: on.</b> It reads what you type and writes the updates. This demo uses Google’s free Gemini service, and Google may read and use what you type, so use made-up details. ${live.last}` : '<b>Live AI model: off.</b> Fixed rules read what you type, and the messages are pre-written.';
    const seen = s.screen === 'goal' && s.words && Object.entries({ price: 'the price', months: 'the date', start: 'the savings', sip: 'the monthly amount' }).filter(([n]) => s.words[n]).map(([n, l]) => `“${s.words[n]}” as ${l}`).join(', ');
    $('trace').innerHTML = (s.screen === 'moment' ? s.mo.trace : seen ? [['AI', `Read ${seen}`], ...TRACES.goal.slice(1)] : TRACES[s.screen]).map(([w, t]) => `<li><b class="${w}">${w}</b><span>${M.esc(t)}</span></li>`).join('');
    $('lock').hidden = !w && s.screen !== 'tip';
    if (s.screen === 'tip') $('lock').innerHTML = `<h2>Try another message</h2><div class="btns">${TIPS.map((t, i) => btn(`data-tip="${i}"`, s.tip === t, M.esc(t))).join('')}</div>`;
    if (w && w.wait) $('lock').innerHTML = '<h2>The number lock</h2><p class="small">The live model is writing. It can see names such as {money1}, but not the numbers.</p>';
    else if (w) $('lock').innerHTML = `<h2>The number lock</h2><p class="small">The AI writes the sentence but may not write a number. It leaves a name, and the engine fills it in.</p><p class="draft" lang="${s.lang}">${M.esc(w.draft).replace(/\{(\w+)\}/g, '<b>{$1}</b>')}</p><p class="${w.ok ? 'pass' : 'stop'}"><b>${w.ok ? 'Passed.' : 'Blocked.'}</b> ${w.ok ? `The engine filled in ${w.filled} ${w.filled === 1 ? 'number' : 'numbers'}.` : `${M.esc(w.problem)}. The phone shows a fixed sentence instead.`}</p><button data-slip="1" aria-pressed="${s.slip}">${s.slip ? 'Put the correct draft back' : 'Make the AI write a wrong number'}</button>`;
  }
  // Typing updates the plan without redrawing the boxes, so the cursor stays put
  function typed(e) {
    const id = e.target.id; if (id === 'say') { s.text = e.target.value; return; } if (id === 'tiptext') { s.tip = e.target.value; return; }
    if (!/^f-/.test(id)) return; const k = id.slice(2), v = num(e.target.value); s.g[k] = k === 'infl' ? (v == null ? null : Math.min(30, v) / 100) : v; s.words = null; s.who = null; s.pick = null; e.target.classList.toggle('need', v == null); plan();
    const t = document.createElement('div'); t.innerHTML = M.screens[s.screen](p, a, s); for (const q of ['.say', '.warn, .body > p.m']) { const x = document.querySelector('#phone ' + q), y = t.querySelector(q); if (x && y) { x.innerHTML = y.innerHTML; x.className = y.className; } }
    document.querySelector('.ph .foot .btn').disabled = s.screen === 'goal' ? !goalReady() : !goalReady() || !youReady();
  }
  function go(k) {
    if (k !== 'goal' && !goalReady()) k = 'goal'; else if (!['goal', 'about'].includes(k) && !youReady()) k = 'about';
    Object.assign(s, { ok: false, ans: null, adviser: false, screen: k }); if (k !== 'done') s.mo = null; if (k !== 'goal') { s.note = ''; s.ask = []; } draw(); if (k === 'tip' && live.on) check();
  }
  function fire(id) { if (!youReady()) return go('about'); for (const k in live.drafts) if (live.drafts[k] === false) delete live.drafts[k];          // try again after a failure
    const all = M.moments(a, s.path); s.mo = all[id]; Object.assign(s, { moId: id, opt: 0, ok: false, ans: null, month: Math.min(s.mo.m, a.T - 1), screen: 'moment' }); draw(); }
  async function read() {
    const mine = ++job, text = s.text.slice(0, 500); let r = null;
    if (live.on && text.trim()) { s.busy = 'goal'; draw(true); r = await ask({ task: 'goal', text }, 13000); if (mine !== job) return; s.busy = ''; }      // something else was tapped meanwhile
    s.words = r && r.words; r = r || M.readGoal(text); const f = r.fields, it = f.item || (r.goal ? 'goal' : null);
    s.who = null; s.pick = null;
    s.g = { name: null, item: it || 'goal', price: f.price ?? null, months: f.months ?? null, start: f.start ?? null, sip: f.sip ?? null, income: f.income ?? null, varies: null, fund: null, fixed: null, spare: null, infl: M.ITEMS[it || 'goal'].rise };
    s.ask = r.ask; const need = { price: ['price', 'दाम'], months: ['date', 'तारीख'], start: ['savings so far', 'अब तक की बचत'], sip: ['monthly amount', 'हर महीने की रकम'] }, list = r.ask.map(k => need[k][s.lang === 'hi' ? 1 : 0]);
    s.note = r.lang === 'other' ? T('This demo reads English, Hindi and Hinglish. The full product would read more languages. Please fill in the boxes.', 'यह डेमो अंग्रेज़ी, हिंदी और हिंग्लिश पढ़ता है। कृपया नीचे भरें।')
      : !r.goal ? T("We couldn't find a goal in that. Tell us what you want, what it costs and when you need it.", 'इसमें हमें कोई लक्ष्य नहीं मिला। बताएँ कि क्या चाहिए, कितने का है और कब तक।')
        : list.length ? T(`We didn't catch your ${list.join(list.length === 2 ? ' and ' : ', ')}. Please fill it in.`, `यह समझ नहीं आया: ${list.join(', ')}। कृपया भरें।`) : '';
    plan(); draw();
  }
  async function check() {
    const mine = ++job, text = s.tip.slice(0, 500);
    if (live.on && text.trim() && !live.tips[text]) { s.busy = 'tip'; draw(true); const r = await ask({ task: 'tip', text }, 13000); if (mine !== job) return; s.busy = ''; if (r) live.tips[text] = r; }
    draw(true);
  }
  function listen() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition, say = t => { s.note = t; s.ask = ['x']; draw(); };
    if (!R) return say(T("Voice doesn't work in this browser. Please type instead.", 'इस ब्राउज़र में आवाज़ काम नहीं करती। कृपया टाइप करें।'));
    const r = new R(); r.lang = s.lang === 'hi' ? 'hi-IN' : 'en-IN'; r.interimResults = false; let got = false;
    r.onresult = e => { got = true; s.text = e.results[0][0].transcript; read(); }; r.onerror = () => { got = true; say(T("We couldn't hear that. Check the microphone, or type instead.", 'सुनाई नहीं दिया। माइक जाँचें या टाइप करें।')); }; r.onend = () => { if (!got) say(T("We didn't hear anything. Try again, or type instead.", 'कुछ सुनाई नहीं दिया। फिर कोशिश करें या टाइप करें।')); };
    try { r.start(); say(T('Listening. Say what you want, the price and the date.', 'सुन रहे हैं। क्या चाहिए, कितने का और कब तक, बताएँ।')); } catch (e) { say(T("Voice isn't available here. Please type instead.", 'यहाँ आवाज़ उपलब्ध नहीं है। कृपया टाइप करें।')); }
  }
  const PREV = { about: 'goal', check: 'about', choose: 'check', start: 'choose', tip: 'home', moment: 'home' };
  document.addEventListener('input', typed);
  document.addEventListener('click', e => {
    const b = e.target.closest('button,input[type=checkbox]'); if (!b || b.disabled) return; const d = b.dataset; if (d.act !== 'lang') { job++; s.busy = ''; }
    if (d.who) { const x = PEOPLE[d.who]; Object.assign(s, { who: d.who, text: x.text, g: { ...x.g }, pick: null, note: '', ask: [], words: null, path: 'plan', slip: false }); plan(); return go('goal'); }
    if (d.go) return go(d.go);
    if (d.tip) { s.tip = TIPS[d.tip]; return check(); }
    if (d.slip) { s.slip = !s.slip; return draw(true); }
    if (d.path) { s.path = d.path; return s.screen === 'moment' ? fire(s.path === 'tip' && !['dip', 'rally'].includes(s.moId) ? 'rally' : s.moId) : draw(true); }
    if (d.ev) return fire(d.ev);
    const [act, v] = (d.act || '').split(':');
    if (act === 'go') go(v); else if (act === 'back') go(PREV[s.screen] || 'goal');
    else if (act === 'lang') { s.lang = s.lang === 'hi' ? 'en' : 'hi'; s.note = ''; draw(true); }
    else if (act === 'pick') { s.pick = v; plan(); draw(true); }
    else if (act === 'opt') { s.opt = +v; s.ans = null; s.ok = false; draw(true); } else if (act === 'ans') { s.ans = v === '1'; draw(true); }
    else if (act === 'ok') { s.ok = b.checked; draw(true); }
    else if (['varies', 'fund', 'fixed'].includes(act)) { s.g[act] = v === '1'; s.who = null; s.pick = null; plan(); draw(true); }
    else if (act === 'approve') { s.screen = 'done'; draw(); } else if (act === 'begin') { s.mo = null; s.screen = 'done'; draw(); }
    else if (act === 'adviser') { s.mo = null; s.adviser = true; s.screen = 'done'; draw(); }
    else if (act === 'parse') read(); else if (act === 'mic') listen(); else if (act === 'readtip') check();
  });
  plan(); draw();
  if (/^http/.test(location.protocol)) fetch('api/ai').then(r => r.ok ? r.json() : null).then(x => { if (x && x.live) { live.on = true; draw(true); } }).catch(() => {});
}
