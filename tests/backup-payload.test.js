'use strict';
const assert = require('node:assert/strict');
const Payload = require('../js/backup-payload');
const db = { cases: [{ id: 'case-1', parties: [], sessions: [], deadlines: [], notes: [] }], lastBackup: 1 };
const bytes = Buffer.from([0, 1, 2, 253, 254, 255]);
const store = {
  listByCase: async id => id === 'case-1' ? [{ id: 'att-1' }] : [],
  get: async id => id === 'att-1' ? ({
    id, caseId: 'case-1', name: 'scan.pdf', type: 'application/pdf',
    size: bytes.length, createdAt: 123, documentKind: 'اصل', title: 'چک شماره ۱۲۳', blob: new Blob([bytes], { type: 'application/pdf' })
  }) : null
};
(async () => {
  const payload = await Payload.create(db, store);
  assert.equal(payload.backupFormat, Payload.FORMAT);
  assert.equal(payload.attachments.length, 1);
  assert.equal(Payload.validatePayload(payload), true);
  const decoded = Payload.decode(payload);
  assert.deepEqual(decoded.database, db);
  assert.equal(decoded.attachments[0].id, 'att-1');
  assert.equal(decoded.attachments[0].documentKind, 'اصل');
  assert.equal(decoded.attachments[0].title, 'چک شماره ۱۲۳');
  assert.deepEqual(Buffer.from(await decoded.attachments[0].blob.arrayBuffer()), bytes);
  assert.equal(Payload.validatePayload(db), true, 'legacy backups remain valid');
  assert.equal(Payload.decode(db).attachments.length, 0);
  const bad = structuredClone(payload);
  bad.attachments[0].caseId = 'missing-case';
  assert.equal(Payload.validatePayload(bad), false);
  const corrupt = structuredClone(payload);
  corrupt.attachments[0].data = '!!!!';
  assert.equal(Payload.validatePayload(corrupt), false);
  const mismatch = structuredClone(payload);
  mismatch.attachments[0].size++;
  assert.equal(Payload.validatePayload(mismatch), false);
  await assert.rejects(() => Payload.create(db, {
    listByCase: async () => [{ id: 'gone' }], get: async () => null
  }), /backup-attachment-missing/);
  console.log('Backup payload attachment tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
