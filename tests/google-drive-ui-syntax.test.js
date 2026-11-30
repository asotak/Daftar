'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))
  .filter(match => !/\bsrc\s*=/.test(match[1]))
  .map(match => match[2])
  .filter(source => source.trim());
assert.ok(scripts.length > 0, 'index.html should contain the application script');
scripts.forEach((source, index) => {
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'index-inline-' + index + '.js' }),
    'inline application script ' + index + ' must parse');
});
for (const action of ['drive-connect','drive-backup','drive-list','drive-restore','drive-disconnect']) {
  assert.ok(html.includes("a === '" + action + "'"), 'missing handler for ' + action);
}
assert.ok(html.includes('js/google-drive-config.js'), 'OAuth configuration must load before app code');
assert.ok(html.includes('accounts.google.com/gsi/client'), 'Google Identity Services SDK must be included');
console.log('Inline app script syntax and Google Drive UI regression tests passed.');
