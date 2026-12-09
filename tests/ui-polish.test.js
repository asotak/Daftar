const test=require('node:test');const assert=require('node:assert');const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');const ui=fs.readFileSync('js/ui-polish.js','utf8');const sw=fs.readFileSync('sw.js','utf8');
test('ui audit fixes wired',()=>{assert.match(html,/ui-polish\.js/);assert.match(html,/applyHash/);assert.match(html,/sumMoney: false/);assert.match(sw,/v75/);assert.match(sw,/ui-polish/);assert.match(ui,/ui-calendar/);assert.match(ui,/انتخاب فایل/);});
