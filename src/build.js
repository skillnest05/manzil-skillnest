// Puts the files in this folder into one self-contained page. Run: node src/build.js
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');
let html = read('page.html');
const put = (tag, text) => { if (html.split(tag).length !== 2) throw new Error(`Expected one ${tag} in page.html`); html = html.replace(tag, () => text); };
put('/*APP_CSS*/', read('app.css'));
put('/*SCRIPTS*/', ['engine.js', 'plans.js', 'reader.js', 'screens.js', 'app.js'].map(read).join('\n'));
const out = process.argv[2] || path.join(__dirname, '..', 'index.html');
fs.writeFileSync(out, html); console.log(`${path.basename(out)} written, ${html.length} characters`);
