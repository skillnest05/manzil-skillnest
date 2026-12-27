// Puts the files in this folder into one self-contained page: ../index.html
// Run from the repo root: node src/build.js
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');
let html = read('page.html');
for (const [tag, file] of [['/*APP_CSS*/', 'app.css'], ['/*ENGINE_JS*/', 'engine.js'], ['/*MANZIL_JS*/', 'manzil.js'], ['/*SCREENS_JS*/', 'screens.js']]) {
  if (html.split(tag).length !== 2) throw new Error(`Expected one ${tag} in page.html`);
  html = html.replace(tag, () => read(file));
}
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), html);
console.log(`index.html written, ${html.length} characters`);
