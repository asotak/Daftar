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
assert.ok(html.includes('id="bk-drive-pass"') && html.includes('id="bk-drive-confirm"'), 'Drive backup must use separate password fields');
assert.ok(html.includes("document.getElementById('bk-drive-pass')"), 'Drive backup handler must read its own password field');
assert.equal((html.match(/id="bk-drive-pass"/g) || []).length, 1, 'Drive password field ID must be unique');
assert.equal((html.match(/id="bk-enc-pass"/g) || []).length, 1, 'local encrypted backup password field ID must be unique');
const encryptedBuilder = html.slice(html.indexOf('async function makeEncryptedBackup'), html.indexOf('function driveErrorText'));
assert.ok(!encryptedBuilder.includes('DB.lastBackup'), 'preparing an encrypted payload must not claim a completed backup');
const plainExporter = html.slice(html.indexOf('async function exportPlainBackup'), html.indexOf('async function applyPreparedBackupRestore'));
assert.ok(!plainExporter.slice(0, plainExporter.indexOf('link.addEventListener')).includes('DB.lastBackup'), 'plain backup must not be marked successful before a manual download tap');
assert.ok(html.includes('bk-plain-download') && html.includes('bk-encrypted-download'), 'mobile backup downloads must expose explicit download links');
assert.ok(html.includes('event.isTrusted'), 'local backup timestamp must update only after a user taps the download link');
console.log('Inline app script syntax and Google Drive UI regression tests passed.');
