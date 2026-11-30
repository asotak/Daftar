'use strict';
const assert = require('node:assert/strict');
const Crypto = require('../js/backup-crypto');
const BackupManager = require('../js/backup-manager');

(async function () {
  const backup = {
    cases: [{ id: 'case-1', title: 'پرونده محرمانه', parties: [], sessions: [], deadlines: [], notes: [] }],
    createdAt: '2026-11-30T00:00:00Z'
  };
  const password = 'correct horse battery staple';

  assert.equal(Crypto.validateBackup(backup), true);
  assert.equal(Crypto.validateBackup(backup), BackupManager.validBackup(backup), 'encrypted and legacy backup validators stay compatible');
  assert.equal(Crypto.validateBackup({ cases: [{ id: 1 }] }), false);
  await assert.rejects(() => Crypto.encryptBackup(backup, 'short'), /password-too-short/);
  await assert.rejects(() => Crypto.encryptBackup({ cases: [] }, password, { iterations: 99999 }), /invalid-kdf-iterations/);

  const first = await Crypto.encryptBackup(backup, password, { iterations: 100000 });
  const second = await Crypto.encryptBackup(backup, password, { iterations: 100000 });
  assert.notEqual(first, second, 'fresh salt and IV must produce distinct ciphertexts');

  const envelope = JSON.parse(first);
  assert.equal(envelope.format, 'daftar-encrypted-backup');
  assert.equal(envelope.version, 1);
  assert.equal(envelope.cipher, 'AES-256-GCM');
  assert.equal(Crypto.validateEncryptedBackup(first), true);
  assert.equal(Crypto.validateEncryptedBackup('not-json'), false);
  const invalidEnvelope = JSON.parse(first); invalidEnvelope.salt = 'AB==';
  assert.equal(Crypto.validateEncryptedBackup(JSON.stringify(invalidEnvelope)), false);
  assert.deepEqual(await Crypto.decryptBackup(first, password), backup);

  const attachmentBytes = Buffer.from([7, 8, 9, 250]);
  const backupWithAttachment = {
    cases: backup.cases,
    backupFormat: 'daftar-backup-payload',
    backupVersion: 2,
    attachments: [{
      id: 'att-crypto', caseId: 'case-1', name: 'evidence.pdf',
      type: 'application/pdf', size: attachmentBytes.length, createdAt: 123,
      documentKind: 'اصل', data: attachmentBytes.toString('base64')
    }]
  };
  assert.equal(Crypto.validateBackup(backupWithAttachment), true);
  const encryptedWithAttachment = await Crypto.encryptBackup(backupWithAttachment, password, { iterations: 100000 });
  assert.deepEqual(await Crypto.decryptBackup(encryptedWithAttachment, password), backupWithAttachment);

  await assert.rejects(() => Crypto.decryptBackup(first, 'a different sufficiently long password'), /decryption-failed/);

  const tampered = JSON.parse(first);
  const cipherBytes = Buffer.from(tampered.ciphertext, 'base64');
  cipherBytes[0] ^= 1;
  tampered.ciphertext = cipherBytes.toString('base64');
  await assert.rejects(() => Crypto.decryptBackup(JSON.stringify(tampered), password), /decryption-failed/);

  const badVersion = JSON.parse(first);
  badVersion.version = 2;
  await assert.rejects(() => Crypto.decryptBackup(JSON.stringify(badVersion), password), /unsupported-encrypted-backup/);
  await assert.rejects(() => Crypto.decryptBackup('not-json', password), /invalid-encrypted-backup/);
  const malformedBase64 = JSON.parse(first);
  malformedBase64.salt = 'AB==';
  await assert.rejects(() => Crypto.decryptBackup(JSON.stringify(malformedBase64), password), /invalid-base64/);
  await assert.rejects(() => Crypto.encryptBackup('{"cases":[{"id":""}]}', password), /invalid-backup-payload/);

  console.log('Backup crypto regression tests passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
