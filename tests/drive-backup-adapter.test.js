'use strict';
const assert = require('node:assert/strict');
const Adapter = require('../js/drive-backup-adapter');

const folderId = 'AbCdEfGhIjKlMnOpQrStUv';
assert.equal(Adapter.parseFolderReference(folderId), folderId);
assert.equal(Adapter.parseFolderReference('https://drive.google.com/drive/folders/' + folderId + '?usp=sharing'), folderId);
assert.equal(Adapter.parseFolderReference('https://drive.google.com/open?id=' + folderId), folderId);
assert.throws(() => Adapter.parseFolderReference('https://evil.example/drive/folders/' + folderId), /invalid-folder-reference/);
assert.throws(() => Adapter.parseFolderReference('https://drive.google.com/file/d/' + folderId), /invalid-folder-reference/);
assert.throws(() => Adapter.parseFolderReference(''), /folder-reference-required/);

const envelope = JSON.stringify({
  format: 'daftar-encrypted-backup', version: 1, kdf: 'PBKDF2-SHA-256',
  iterations: 310000, cipher: 'AES-256-GCM', salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
  iv: 'AAAAAAAAAAAAAAAA', ciphertext: 'AAAAAAAAAAAAAAAAAAAAAA=='
});
assert.equal(Adapter.validateEnvelope(envelope).version, 1);
assert.throws(() => Adapter.validateEnvelope('{"cases":[]}'), /invalid-encrypted-backup/);

let uploaded;
const drive = {
  getFolder: async id => ({ id, mimeType: 'application/vnd.google-apps.folder', capabilities: { canAddChildren: true } }),
  createFile: async file => { uploaded = file; return { id: 'FileId0123456789', name: file.name }; },
  getFile: async id => ({ id, name: 'Daftar-backup.json', mimeType: Adapter.BACKUP_MIME, content: envelope })
};
const api = Adapter.create({ drive });
(async () => {
  const result = await api.uploadEncryptedBackup(folderId, envelope, 'Daftar-backup-manual.json');
  assert.equal(result.id, 'FileId0123456789');
  assert.deepEqual(uploaded.parents, [folderId]);
  assert.equal(uploaded.content, envelope);
  const restored = await api.downloadEncryptedBackup('FileId0123456789');
  assert.equal(restored.encryptedText, envelope);
  const denied = Adapter.create({ drive: Object.assign({}, drive, {
    getFolder: async id => ({ id, mimeType: 'application/vnd.google-apps.folder', capabilities: { canAddChildren: false } })
  }) });
  await assert.rejects(() => denied.uploadEncryptedBackup(folderId, envelope), /drive-folder-not-writable/);
  const invalid = Adapter.create({ drive: Object.assign({}, drive, {
    getFile: async id => ({ id, mimeType: 'application/pdf', content: envelope })
  }) });
  await assert.rejects(() => invalid.downloadEncryptedBackup('FileId0123456789'), /drive-backup-not-found/);
  assert.throws(() => Adapter.create({ drive: {} }), /drive-transport-required/);
  console.log('Drive backup adapter regression tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
