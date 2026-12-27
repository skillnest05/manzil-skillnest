// How many of the 40 goal sentences does the simple reader get fully right? Run: node test/reader.test.js
const { readGoal } = require(require('fs').existsSync(__dirname + '/../reader.js') ? '../reader.js' : '../src/reader.js');
const keys = ['item', 'price', 'months', 'start', 'sip', 'income'], by = {}; let right = 0, guessed = 0;
for (const [lang, text, want] of require('./goals.js')) {
  const got = readGoal(text).fields, bad = keys.filter(k => got[k] !== want[k]), wrong = bad.filter(k => got[k] != null);
  (by[lang] = by[lang] || [0, 0])[1]++; if (!bad.length) { right++; by[lang][0]++; } if (wrong.length) guessed++;
  if (bad.length && process.argv.includes('-v')) console.log(`${lang}: ${text}\n   ${bad.map(k => `${k}: wanted ${want[k]}, got ${got[k]}`).join('; ')}`);
}
console.log(Object.entries(by).map(([l, [a, b]]) => `${l} ${a}/${b}`).join(', ')); console.log(`Fully right: ${right} of 40. Sentences with a wrong value, not just a missing one: ${guessed}`);
