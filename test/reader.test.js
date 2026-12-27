// How many of the 40 goal sentences does the simple reader get fully right? Then: dates with no year, and what a tip is asking for.
// Run: node test/reader.test.js
const { readGoal, readTip } = require(require('fs').existsSync(__dirname + '/../reader.js') ? '../reader.js' : '../src/reader.js');
const keys = ['item', 'price', 'months', 'start', 'sip', 'income'], by = {}; let right = 0, guessed = 0;
for (const [lang, text, want] of require('./goals.js')) {
  const got = readGoal(text).fields, bad = keys.filter(k => got[k] !== want[k]), wrong = bad.filter(k => got[k] != null);
  (by[lang] = by[lang] || [0, 0])[1]++; if (!bad.length) { right++; by[lang][0]++; } if (wrong.length) guessed++;
  if (bad.length && process.argv.includes('-v')) console.log(`${lang}: ${text}\n   ${bad.map(k => `${k}: wanted ${want[k]}, got ${got[k]}`).join('; ')}`);
}
console.log(Object.entries(by).map(([l, [a, b]]) => `${l} ${a}/${b}`).join(', ')); console.log(`Fully right: ${right} of 40. Sentences with a wrong value, not just a missing one: ${guessed}`);

// Dates with no year. It is January 2027 in the demo. null means the reader has to ask
let bad = 0; const same = (got, want, text) => { if (got !== want) { bad++; console.log(`WRONG  ${text}: wanted ${want}, got ${got}`); } };
const DATES = [['Goa trip next December, 25k', 11], ['bike by Diwali, 1.2 lakh', 9], ['laptop chahiye October tak, 50 hazaar', 9], ['दिवाली तक फ़ोन चाहिए, 20 हज़ार', 9], ['camera by March 2029, 80000', 26], ['phone by April, 20k', null], ['agle saal diwali tak bike chahiye', null], ['trip next summer, 45k', null], ['I may buy a laptop for 60k', null], ['wedding share 1 lakh in Feb 2028', 13]];
for (const [t, want] of DATES) same(readGoal(t).fields.months ?? null, want, t);
// The first three are the problem statement's own words
const TIPS = [['move everything to equity', 'shares'], ['exit now', 'exit'], ['stay invested for more upside', 'stay'], ['Bhai, market gira hua hai. Sab paisa equity mein daal do, 6 mahine mein double!', 'shares'], ['Market will crash, sell everything', 'exit'], ['Market girega, sab nikal lo', 'exit'], ['सब पैसा निकाल लो', 'exit'],
  ["Don't sell now, it will recover", 'stay'], ['Abhi mat becho, ruko', 'stay'], ['अभी मत बेचो', 'stay'], ['Hold on, more upside coming', 'stay'], ['Buy gold, it always goes up', 'gold'], ['Sona le lo, sabse safe hai', 'gold'], ['सोने में लगा दो', 'gold'], ['Put it in our chit fund', 'chit'], ['Just take a loan and buy it now', 'loan'], ['No cost EMI pe le lo', 'loan'],
  ['Which mutual fund is best?', 'pick'], ['suggest a good stock', 'pick'], ['which fund should I buy', 'pick'], ['Will the market go up?', 'pick'], ['kaun sa fund lena chahiye', 'pick'], ['कौन सा फंड लूँ?', 'pick'], ['Put all your money in small cap stocks', 'shares'], ['सारा पैसा शेयर में डाल दो', 'shares'], ['NFO mein daal do, guaranteed 2x', 'shares'],
  ['Try F&O, my friend made 50k in one week', 'fno'], ['Bitcoin is going to the moon', 'crypto'], ['Stop your SIP till the market settles', 'stop'], ['SIP band kar do', 'stop'], ['hello how are you', null], ['This is a golden opportunity', null], ['Premium phones are on sale', null]];
for (const [t, want] of TIPS) same(readTip(t).claim, want, t);
same(readTip('NFO mein daal do, guaranteed 2x').flags.join(), 'promise', 'a promised return is flagged'); same(readTip('Aaj hi karo, last chance').flags.join(), 'hurry', 'a rush is flagged');
console.log(`Dates and tips: ${DATES.length + TIPS.length + 2 - bad} of ${DATES.length + TIPS.length + 2} right`); process.exit(bad ? 1 : 0);
