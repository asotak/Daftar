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

assert.ok(html.includes('async function applyPreparedBackupRestore()'), 'restore coordinator must be asynchronous');
assert.ok(html.includes('BackupPayload.decode(parsed)'), 'restore must decode attachment payloads');
assert.ok(html.includes('await attachmentStore.replaceAll(decoded.attachments)'), 'restore must replace binary attachments');
assert.ok(html.includes('await BackupPayload.create(DB, attachmentStore)'), 'encrypted backups must include attachments');
assert.ok(html.includes('async function exportPlainBackup()'), 'plain backups must include attachments');
assert.ok(html.includes('id="case-attachments"'), 'case attachment picker must be present');
assert.ok(html.includes('data-attachment-title='), 'attachment title editor must be present');
assert.ok(html.includes("a === 'attachment-title-save'"), 'attachment title save action must be wired');
assert.ok(html.includes('data-act="today-search"'), 'today quick search must be present');
assert.ok(html.includes('restorePreview.attachments'), 'restore must show attachment count before confirmation');
assert.ok(html.includes('BackupPayload.validatePayload(importPayload)'), 'plain restore must validate the payload before confirmation');
assert.ok(html.includes('فایل‌های فعلی نیز حذف می‌شوند'), 'legacy restore must warn that current attachments will be removed');
assert.ok(html.includes("a === 'attachment-download'"), 'attachment download action must be wired');
assert.ok(html.includes("a === 'attachment-remove'"), 'attachment delete action must be wired');
assert.ok(html.includes("attachmentStore.add(caseId, files[i]"), 'file picker must persist selected blobs');
console.log('Encrypted backup UI integration regression tests passed.');
