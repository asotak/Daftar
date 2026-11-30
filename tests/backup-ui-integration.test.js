'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
assert.match(html, /<script src="js\/backup-crypto\.js"><\/script>/, 'crypto module must load in the app');
const scriptMatch = html.match(/<script>\s*(\(function \(\) \{\s*'use strict';\s*var D = window\.SDate;[\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'main application script must be present');
assert.doesNotThrow(() => new vm.Script(scriptMatch[1]), 'main application script must parse');

for (const marker of [
  'data-act="export-encrypted"',
  'data-act="decrypt-prepare"',
  'id="bk-enc-pass"',
  'id="bk-enc-confirm"',
  'id="bk-enc-file"',
  'id="bk-enc-in"',
  'id="bk-dec-pass"',
  'async function createEncryptedBackup()',
  'async function decryptBackupForRestore()',
  'رمزگشایی موفق بود؛ اطلاعات را بررسی و سپس جایگزینی را جداگانه تأیید کنید'
]) assert.ok(html.includes(marker), 'missing encrypted backup integration: ' + marker);

assert.match(html, /else if \(a === 'doimport'\)[\s\S]*?snapshotBeforeDestructive\('before-restore'\)/,
  'decrypted backups must pass through the existing protected restore flow');
console.log('Encrypted backup UI integration regression tests passed.');
