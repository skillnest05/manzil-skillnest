/* Reads a goal or a tip typed in everyday English, Hinglish or Hindi, and checks every number before it is shown.
   This is the rule-based backup. When the live model in api/ai.js is on, it does the reading and these rules step in only if it fails. */
(function (root) {
  const N = { ek: 1, one: 1, a: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5, chhe: 6, che: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10, twelve: 12, barah: 12, bees: 20, twenty: 20, tees: 30, chalis: 40, pachas: 50, pachaas: 50, fifty: 50, dedh: 1.5, dhai: 2.5, adhai: 2.5,
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'बारह': 12, 'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'डेढ़': 1.5, 'ढाई': 2.5 };
  const word = Object.keys(N).sort((a, b) => b.length - a.length).join('|');
  const L = '(?<![\\p{L}\\p{M}\\d.])', Rt = '(?![\\p{L}\\p{M}])';                                  // word edges that also work in Devanagari
  const rx = (s, f = 'u') => new RegExp(s, f), has = (t, s) => rx(L + '(?:' + s + ')' + Rt).test(t);
  const BIG = 'lakhs?|lacs?|lac|लाख|crores?|hazaar|hazar|hajar|thousand|हज़ार|हजार|k|l';
  const size = u => !u ? 1 : /^(l|लाख)/.test(u) ? 1e5 : /^cr/.test(u) ? 1e7 : 1e3;
  const MONTHS = ['jan(?:uary)?|जनवरी', 'feb(?:ruary)?|फ़रवरी|फरवरी', 'mar(?:ch)?|मार्च', 'apr(?:il)?|अप्रैल', 'may|मई', 'june?|जून', 'july?|जुलाई', 'aug(?:ust)?|अगस्त', 'sep(?:t(?:ember)?)?|सितंबर', 'oct(?:ober)?|अक्टूबर', 'nov(?:ember)?|नवंबर', 'dec(?:ember)?|दिसंबर'];
  const ITEM = [['wedding', 'wedding|marriage|married|marrying|shaa?di|शादी'], ['deposit', 'deposit|rent|flat|डिपॉज़िट|डिपॉजिट|किराए'], ['course', 'course|certification|degree|classes|fees|कोर्स|फीस|फ़ीस|पढ़ाई'], ['trip', 'trip|travel|holiday|vacation|tour|goa|ghoomne|ghumne|ट्रिप|घूमने|यात्रा'],
    ['camera', 'camera|dslr|gopro|कैमरा'], ['laptop', 'laptop|macbook|computer|लैपटॉप'], ['phone', 'phone|mobile|iphone|smartphone|फ़ोन|फोन|मोबाइल'], ['scooter', 'scooter|scooty|activa|स्कूटर|स्कूटी'], ['bike', 'bike|motorcycle|bullet|बाइक|मोटरसाइकिल']];
  const clean = t => String(t).normalize('NFC').toLowerCase().replace(/[०-९]/g, d => d.charCodeAt(0) - 0x966).replace(/(\d),(?=\d)/g, '$1').replace(/₹|rs\.?(?=\s*\d)|inr/g, ' ').replace(/रुपये|रुपए|rupees/g, ' ');
  const YEAR = 'saal|sal|years?|yrs?|साल|वर्ष', MONTH = 'mahin[ae]|mahino|months?|महीने|महीना|महीनों', PER = `(?:(?:per|a|every|each|har|हर|/)\\s*(?:month|mahin[ae]|महीने|महीना)|monthly|/\\s*m(?:onth)?|mahin[ae]\\s+(?:ka|ke|ki)|महीने\\s+(?:के|का))`;

  // Other Indian scripts, and Marathi, are declined rather than half-read
  const other = raw => /[\u0980-\u0dff]/.test(raw) || has(' ' + clean(raw) + ' ', 'आहे|आहेत|मला|हवा|हवी|वर्षात|वर्षांत');

  function readGoal(raw) {
    if (other(raw)) return { fields: {}, ask: ['price', 'months', 'start', 'sip'], goal: false, lang: 'other' };
    let t = ' ' + clean(raw) + ' '; const f = {};
    for (const [k, w] of ITEM) if (has(t, w)) { f.item = k; break; }
    // the date: "in 2 years", "18 mahine", "by June 2028"
    let r = t.match(rx(`${L}(\\d+(?:\\.\\d+)?|${word})\\s*(?:${YEAR})${Rt}`));
    if (r) { f.months = Math.round((N[r[1]] || Number(r[1])) * 12); t = t.replace(r[0], ' | '); }
    else for (let i = 0; i < 12 && f.months == null; i++) { const q = t.match(rx(`${L}(?:${MONTHS[i]})\\s*(20\\d\\d)`)); if (q) { f.months = (Number(q[1]) - 2027) * 12 + i; t = t.replace(q[0], ' | '); } }
    if (f.months == null) for (const q of t.matchAll(rx(`${L}(\\d+|${word})\\s*(?:${MONTH})${Rt}`, 'gu'))) { const n = N[q[1]] || Number(q[1]); if (n >= 1 && n <= 120 && !(q[1] === 'a')) { f.months = n; t = t.replace(q[0], ' | '); break; } }
    if (f.months == null && !has(t, 'agle saal|agle sal|next year|अगले साल')) {
      const near = i => i >= 6 ? i : null, pre = '(?:by|before|until|till|in|next|this|coming|agle|agli|is|अगले|अगली|इस)\\s+', post = '\\s+(?:tak|mein|me|se pehle|तक|में|से पहले)' + Rt;     // it is January 2027, so June or earlier is too close to assume
      for (let i = 0; i < 12 && f.months == null; i++) { const q = t.match(rx(`${L}(?:${pre}(?:${MONTHS[i]})${Rt}|(?:${MONTHS[i]})${post})`)); if (q && near(i) != null) { f.months = i; t = t.replace(q[0], ' | '); } }
      if (f.months == null && has(t, 'diwali|deepavali|deepawali|दिवाली|दीवाली|दीपावली')) f.months = 9;                                    // Diwali is on 29 October 2027
    }
    if (has(t, 'nothing saved|no savings|zero saved|kuch nahi|कुछ नहीं')) f.start = 0;
    // amounts: digits or words, with lakh, hazaar or k, and pairs such as "1 lakh 20 hazaar"
    const one = `(\\d+(?:\\.\\d+)?)\\s*(${BIG})?${Rt}|${L}(${word})\\s*(${BIG})${Rt}`, all = []; let m; const g = rx(`${L}(?:${one})`, 'gu');
    while ((m = g.exec(t))) { const u = m[2] || m[4], v = (m[1] != null ? Number(m[1]) : N[m[3]]) * size(u), p = all[all.length - 1]; if (p && p.v >= 1e5 && v < 1e5 && u && /^\s*$/.test(t.slice(p.to, m.index))) { p.v += v; p.to = m.index + m[0].length; } else all.push({ v, u, at: m.index, to: m.index + m[0].length }); }
    const amounts = all.filter(x => x.v >= 300), cut = /[.;|।,]|\sand\s|\saur\s|\sऔर\s/;
    amounts.forEach((x, i) => { const before = t.slice(i ? amounts[i - 1].to : 0, x.at).split(cut).pop(), rest = t.slice(x.to, i + 1 < amounts.length ? amounts[i + 1].at : undefined), after = rest.split(cut)[0], c = `${before} # ${after}`;
      if (/salary|sallary|earn|income|kamat|tankhwa|सैलरी|वेतन|कमात/.test(c)) x.role = 'income';
      else if (rx(`^\\s*(?:${PER}|mahin[ae]${Rt}|महीना${Rt}|monthly)`).test(after) || rx(`(?:${PER})\\s*$`).test(before)) x.role = 'sip';
      else if (/saved|already|have|jama|bachaye|bacha hai|paas|pass\b|जमा|बचाए|बचत|पास/.test(c)) x.role = 'start'; });
    for (const x of amounts) if (x.role && f[x.role] == null) f[x.role] = x.v;
    const open = amounts.filter(x => !x.role).map(x => x.v);
    if (open.length) { f.price = Math.max(...open); if (open.length === 2 && f.start == null) f.start = Math.min(...open); }
    // checks: a missing or odd field is asked for, never guessed
    const ask = ['price', 'months', 'start', 'sip'].filter(k => f[k] == null), goal = !!f.item || (f.price != null && f.months != null);
    return { fields: f, ask, goal, lang: /[\u0900-\u097f]/.test(raw) ? 'hi' : 'en' };
  }

  // What is the message asking the person to do?
  function readTip(raw) {
    const t = ' ' + clean(raw) + ' ', w = s => rx('(?:' + s + ')').test(t), flags = [];
    if (w('guarante|pakka|double|2x|3x|risk ?free|fix(?:ed)? return|daily profit|sure ?shot|गारंटी|पक्का|दोगुना|डबल')) flags.push('promise');
    if (w('last chance|aaj hi|only today|jaldi|hurry|आज ही|जल्दी')) flags.push('hurry');
    const no = w('(?:mat|not?) (?:nikal|bech|sell|exit)|(?:nikal|bech)\\S* mat|don.?t (?:sell|exit|withdraw|redeem)|never sell|मत (?:निकाल|बेच)|(?:निकालो|बेचो) मत');
    const put = w('(?:move|put|shift|switch|invest|daal|dal|laga|buy|डाल|लगा)[^.?!]*(?:equity|shares?|stocks?|small ?cap|mid ?cap|nifty|mutual fund|शेयर|इक्विटी)|(?:equity|shares?|stocks?|small ?cap|mid ?cap|nifty|mutual fund|शेयर|इक्विटी)\\S*[^.?!]*(?:daal|dal d|laga|डाल|लगा)');
    const asks = w('(?:which|what|suggest|recommend|kaun ?sa|kaun ?si|कौन)[^.!]*(?:fund|stock|share|sip|फंड|शेयर)|best (?:mutual |index )?(?:fund|stock|share)|target price|stock tip|will (?:the )?(?:market|nifty|share|stock)|where should i invest|kahan? (?:invest|laga)');
    const claim = w('f ?& ?o|futures?|(?:nifty|sensex|index|stocks?|shares?|weekly|expiry) (?:(?:ke|ki|mein|me) )?options?|options? (?:trad|buy|sell|chain|premium|(?:mein|me|se) (?:paisa|kama|lag|daal|dal))|(?:call|put)s? options?|expiry (?:day|trad)|intraday|day trad|bank ?nifty|leverage|एफ ?एंड ?ओ|इंट्राडे|ऑप्शन|फ्यूचर') ? 'fno' : w('crypto|bitcoin|\\bbtc|usdt|memecoin|क्रिप्टो|बिटकॉइन') ? 'crypto'
      : w('stop (?:your )?(?:the )?(?:sip|saving|paying)|sip (?:band|rok)|(?:sip|किस्त) (?:बंद|रोक)|pause') ? 'stop'
      : !no && w('exit|sell (?:every|all|now|it)|nikal|bech|withdraw|redeem|get out|book profit|निकाल|बेच') ? 'exit'
      : no || w('stay (?:invested|in|put)|remain invested|hold on|hold (?:it|your|tight|karo|kar)|keep holding|more upside|will recover|let it (?:run|ride)|ruk ?(?:o|ja|jao)\\b|bane rah|invested rah|रुको|रुक जा|बने रह') ? 'stay'
      : w('\\bgold\\b|\\bsona\\b|\\bsone (?:mein|me)\\b|\\bsilver\\b|सोना|सोने में|चाँदी|चांदी') ? 'gold' : w('chit ?fund|\\bchits?\\b|\\bkitty\\b|\\bcommittee\\b|चिट ?फंड|कमेटी') ? 'chit'
      : w('\\bloan\\b|\\bemi\\b|\\bborrow|\\budhaa?r\\b|credit card|buy now,? pay later|लोन|उधार|कर्ज़|कर्ज|ईएमआई') ? 'loan'
      : asks && !put ? 'pick'
      : w('equity|shares?|stocks?|small ?cap|mid ?cap|nifty|sensex|market|mutual fund|\\bnfo\\b|\\bipo\\b|शेयर|इक्विटी|बाज़ार|मार्केट') ? 'shares' : null;
    return { claim, flags };
  }

  // Swaps every number in a sentence for a name such as {money1}, so the writer never sees one
  function mask(t) {
    const facts = {}, count = {}, kinds = [['money', /₹[\d,]+/y], ['percent', /\d+(?:\.\d+)?%/y], ['date', /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|[\u0900-\u097f]+) 20\d\d/y], ['points', /\d+(?:\.\d+)? (?:points|अंक)/y], ['time', /\d+ (?:months?|महीने|महीना)/y], ['number', /\d+(?:\.\d+)?/y]];
    let draft = '', filled = 0;
    for (let i = 0; i < t.length;) { let hit = null; const edge = i === 0 || !/[\p{L}\p{M}]/u.test(t[i - 1]); if (/[₹\d]/.test(t[i]) || (edge && /[\p{L}]/u.test(t[i]))) for (const [n, r] of kinds) { r.lastIndex = i; const m = r.exec(t); if (m) { hit = [n, m[0]]; break; } } if (hit) { count[hit[0]] = (count[hit[0]] || 0) + 1; const id = hit[0] + count[hit[0]]; facts[id] = hit[1]; draft += `{${id}}`; filled++; i += hit[1].length; } else draft += t[i++]; }
    return { draft, facts, filled };
  }

  /* The number lock. The writer may only use {names}; the engine fills them in.
     Any other digit, or a name the engine doesn't know, blocks the whole message and a fixed sentence is shown instead.
     A live model's draft is also held against the source it was given: no number in words, no name left out, no rambling. */
  const SPELT = 'two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|lakhs?|crores?|per ?cent|double[ds]?|twice|triple[ds]?|half|quarter|दो|तीन|चार|पाँच|पांच|छह|छः|सात|आठ|नौ|दस|बारह|पंद्रह|बीस|पच्चीस|तीस|चालीस|पचास|सौ|हज़ार|हजार|लाख|करोड़|प्रतिशत|फ़ीसदी|फीसदी|दोगुना|दोगुने|आधा|आधे|आधी';
  function fill(draft, facts, fallback, source) {
    const names = t => (t.match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)), bare = t => t.normalize('NFC').replace(/\{\w+\}/g, ' '), spelt = t => bare(t).toLowerCase().match(rx(L + '(?:' + SPELT.normalize('NFC') + ')' + Rt, 'gu')) || [];
    const digits = /[₹$]? ?\p{Nd}(?:[\p{Nd},.]*\p{Nd})?%?/gu, loose = (bare(draft).match(digits) || []).map(x => x.trim()), unknown = names(draft).filter(k => !(k in facts)); let left = [], long = false;
    if (source) { const had = spelt(source); loose.push(...spelt(draft).filter(w => !had.includes(w)), ...(bare(draft).replace(digits, '').match(/[₹$%]/g) || [])); left = names(source).filter(k => !names(draft).includes(k)); long = !draft.trim() || draft.length > source.length * 1.5 + 60 || /[{}<>]/.test(bare(draft)); }
    const put = s => s.replace(/\{(\w+)\}/g, (_, k) => facts[k]), ok = !loose.length && !unknown.length && !left.length && !long;
    return { ok, text: put(ok ? draft : fallback), problem: ok ? null : loose.length ? `It wrote ${loose.join(', ')} itself` : unknown.length ? `It used {${unknown[0]}}, which the engine never gave it` : left.length ? `It left out {${left[0]}}` : 'It did not keep to the update it was given' };
  }

  const api = { readGoal, readTip, mask, fill };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(root.Manzil, api);
})(typeof window !== 'undefined' ? window : globalThis);
