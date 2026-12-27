// Checks the server function and the number lock without a key or the internet, using a stand-in for the model. Run: node test/api.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), { make, TASKS } = require('../api/ai.js');
const w = {}; w.window = w; vm.createContext(w); for (const f of ['engine.js', 'plans.js', 'reader.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), w);
const M = w.Manzil; let n = 0, bad = 0; const ok = (c, name) => { n++; if (!c) { bad++; console.log('FAIL  ' + name); } };
console.error = () => {};
// answer is what the model says, or a function that makes the whole reply
const reply = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }), said = (text, status = 'completed') => ({ status, steps: [{ type: 'thought', summary: [] }, { type: 'model_output', content: [{ type: 'text', text }] }] });
let sent, answer; const handler = make(async (url, o) => { sent = { url, headers: o.headers, body: JSON.parse(o.body) }; return typeof answer === 'function' ? answer() : reply(said(JSON.stringify(answer))); });
let person = 0;
async function call(body, more = {}) {
  const out = {}, res = { setHeader() {}, status(c) { out.code = c; return res; }, json(b) { out.body = b; return res; } };
  await handler({ method: 'POST', body, ...more, headers: { host: 'site.test', origin: 'https://site.test', 'x-forwarded-for': `10.0.0.${++person}`, ...more.headers } }, res); return out;
}
const says = (value, words) => ({ value, words }), nil = says(null, null), none = { item: 'none', price: nil, months: nil, start: nil, sip: nil, income: nil };
(async () => {
  delete process.env.GEMINI_API_KEY;
  ok((await call(null, { method: 'GET' })).body.live === false, 'says it is off with no key'); ok((await call({ task: 'tip', text: 'x' })).code === 503, 'refuses work with no key');
  process.env.GEMINI_API_KEY = 'test-only';
  const get = await call(null, { method: 'GET' }); ok(get.body.live === true && !JSON.stringify(get).includes('test-only'), 'says it is on, and never shows the key');
  ok((await call({ task: 'tip', text: 'x' }, { headers: { origin: 'https://other.test' } })).code === 403, 'other sites are refused'); ok((await call({ task: 'tip', text: 'x' }, { headers: { origin: undefined } })).code === 403, 'no origin is refused');
  for (const b of [null, {}, { task: 'constructor', text: 'x' }, { task: 'goal' }, { task: 'goal', text: '   ' }, { task: 'goal', text: 5 }, { task: 'goal', text: 'x'.repeat(501) }, { task: 'write', draft: 'x'.repeat(901) }]) ok((await call(b)).code === 400, 'a bad request is refused: ' + JSON.stringify(b).slice(0, 40));
  ok((await call({}, { method: 'PUT' })).code === 405, 'other methods are refused');

  const text = 'ரெண்டு வருஷத்துல பைக், விலை 1.2 லட்சம், மாசம் 3000';
  answer = { ...none, item: 'Bike', price: says(120000, '1.2 லட்சம்'), months: says(24, 'ரெண்டு வருஷத்துல'), sip: says(3000, 'மாசம் 3000'), start: says(40000, '40 ஆயிரம்'), income: says(5, '3000') };
  let r = (await call({ task: 'goal', text })).body;
  ok(r.fields.price === 120000 && r.fields.months === 24 && r.fields.sip === 3000 && r.fields.item === 'bike', 'reads a goal in another language'); ok(r.words.price === '1.2 லட்சம்', 'keeps the words each value came from');
  ok(r.fields.start === undefined && r.ask.join() === 'start', 'a value whose words are not in the message is dropped and asked for'); ok(r.fields.income === undefined, 'a value out of range is dropped');
  ok(sent.body.input.includes(text) && !sent.body.system_instruction.includes(text), 'the message goes in as data, never as instructions'); ok(sent.body.store === false, 'asks for nothing to be stored'); ok(sent.headers['x-goog-api-key'] === 'test-only' && !(sent.url + JSON.stringify(sent.body)).includes('test-only'), 'the key goes only in its header');
  answer = none; r = (await call({ task: 'goal', text: 'hello' })).body; ok(r.goal === false && r.ask.length === 4, 'no goal is no goal');
  answer = { ...none, item: 'other', price: says(NaN, 'hello'), start: says(0, '') }; r = (await call({ task: 'goal', text: 'hello' })).body; ok(r.goal === true && !Object.keys(r.fields).length, 'odd values are dropped');
  answer = { claim: 'FNO', promise: true, hurry: false }; r = (await call({ task: 'tip', text: 'x' })).body; ok(r.claim === 'fno' && r.flags.join() === 'promise', 'reads a tip');
  answer = { claim: 'none', promise: 'yes', hurry: false }; r = (await call({ task: 'tip', text: 'x' })).body; ok(r.claim === null && !r.flags.length, 'an unclear tip stays unclear');
  const named = async (a, want, name) => { answer = a; const g = await call({ task: 'goal', text: 'my secret' }); ok(g.code === 502 && g.body.error === want && !/secret|test-only/.test(JSON.stringify(g)), name); };
  for (const [b, name] of [[said('{"item":"bi', 'incomplete'), 'cut short'], [said('sorry'), 'not in the right form'], [said('null'), 'empty'], [{ status: 'completed' }, 'no steps'], [{ status: 'failed', steps: [] }, 'failed'], ['<html>', 'not a reply at all']]) await named(() => reply(b), 'no answer', 'an answer that is ' + name + ' is an error, so the page uses its rules');
  for (const [status, b, want] of [[400, [{ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }], 'key'], [401, { error: { code: 'authentication' } }, 'key'], [403, {}, 'key'], [429, { error: { code: 'quota_exceeded' } }, 'busy'], [503, {}, 'overloaded'], [500, {}, 'overloaded'], [400, { error: { code: 'safety' } }, 'refused'], [404, {}, 'refused']]) await named(() => reply(b, status), want, `an error is named: ${status} is ${want}`);
  for (const [e, want] of [['TimeoutError', 'slow'], ['TypeError', 'network']]) await named(() => { throw Object.assign(new Error('x'), { name: e }); }, want, 'an error is named: ' + want);
  // One more try, but not when it can't help
  const tried = async (first, want, name) => { let n = 0; answer = () => ++n === 1 ? first() : reply(said('{"claim":"fno","promise":false,"hurry":false}')); const g = await call({ task: 'tip', text: 'x' }); ok(n === want && g.code === (want === 2 ? 200 : 502), name); };
  for (const s of [429, 503]) await tried(() => reply({}, s), 2, `asks once more after ${s}`); await tried(() => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }); }, 2, 'asks once more after a slow answer');
  for (const s of [401, 400]) await tried(() => reply({}, s), 1, `does not ask again after ${s}`);
  let n2 = 0; answer = () => { n2++; return reply({}, 503); }; await call({ task: 'tip', text: 'x' }); ok(n2 === 2, 'never asks more than twice');
  answer = { claim: 'none' }; let last; for (let i = 0; i < 16; i++) last = await call({ task: 'tip', text: 'x' }, { headers: { 'x-forwarded-for': '9.9.9.9' } }); ok(last.code === 429, 'more than 15 a minute from one person is refused'); ok((await call({ task: 'tip', text: 'x' })).code === 200, 'and other people carry on');
  const walk = s => { if (s.type === 'object') { ok(s.additionalProperties === false && s.required.length === Object.keys(s.properties).length, 'every field is required and no other is allowed'); Object.values(s.properties).forEach(walk); } }; Object.values(TASKS).forEach(t => walk(t.schema));

  // The number lock on a live model's draft
  const facts = { money1: '₹4,413', time1: '2 months' }, src = 'You are {money1} short. Pause for {time1}.', lock = d => M.fill(d, facts, src, src);
  ok(lock('You’re {money1} short, so pause for {time1}.').text === 'You’re ₹4,413 short, so pause for 2 months.', 'a good draft is filled in');
  ok(lock('{money1} {time1}. That is ₹5,000.').problem === 'It wrote ₹5,000 itself', 'says exactly what was wrong');
  for (const [d, name] of [['You are ₹5,000 short of {money1}, {time1}', 'digits'], ['{money1} {time1} ५०००', 'Hindi digits'], ['{money1} {time1} about five thousand', 'numbers in words'], ['{money1} {time1} पाँच हज़ार', 'Hindi numbers in words'], ['{money1} {time1} 5 percent', 'a percentage'], ['You are {money1} short.', 'a missing name'], ['{money1} {time1} {money9}', 'an unknown name'], ['{money1} {time1} ' + 'and so on '.repeat(20), 'rambling'], ['{money1} {time1} <b>', 'markup'], ['', 'nothing']]) { const x = lock(d); ok(!x.ok && x.problem && x.text === 'You are ₹4,413 short. Pause for 2 months.', 'the lock stops ' + name); }
  for (const g of Object.values(M.PEOPLE)) { const a = M.activate(M.buildPlan({ ...g }), M.buildPlan({ ...g }).best); for (const way of ['plan', 'tip']) for (const [id, x] of Object.entries(M.moments(a, way))) for (const t of x.text) { const m = M.mask(t); ok(!/\p{Nd}/u.test(m.draft.replace(/\{\w+\}/g, '')), `no number reaches the writer: ${id}`); const f = M.fill(m.draft, m.facts, '', m.draft); ok(f.ok && f.text === t, `the engine puts every number back: ${id}`); ok(m.draft.length <= 900, `short enough to send: ${id}`); } }
  console.log(`${n} checks, ${bad} failures`); process.exit(bad ? 1 : 0);
})();
