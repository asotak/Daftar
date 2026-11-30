const assert = require('node:assert/strict');
const { Blob, File } = require('node:buffer');
const Store = require('../js/document-file-store.js');

function memoryAdapter() {
  const records = new Map();
  return {
    add(record) {
      if (records.has(record.id)) throw new Error('duplicate');
      records.set(record.id, record);
    },
    get(id) { return records.get(id) || null; },
    listByCase(caseId) { return Array.from(records.values()).filter(x => x.caseId === caseId); },
    remove(id) { records.delete(id); },
    listAll() { return Array.from(records.values()); },
    replaceAll(items) { records.clear(); items.forEach(item => records.set(item.id, item)); }
  };
}

(async function () {
  const adapter = memoryAdapter();
  const store = Store.create({ adapter });
  assert.equal(Store.limits.maxTotalBytes, 32 * 1024 * 1024);
  assert.equal(Store.limits.maxTotalFiles, 5000);
  const file = new File(['synthetic test document'], 'sample.pdf', { type: 'application/pdf' });
  const added = await store.add('case-1', file, { id: 'att-1', documentKind: 'دادخواست', title: 'چک شماره ۱۲۳' });
  assert.equal(added.name, 'sample.pdf');
  assert.equal(added.title, 'چک شماره ۱۲۳');
  assert.equal(added.caseId, 'case-1');
  assert.equal(added.size, file.size);

  const loaded = await store.get('att-1');
  assert.equal(loaded.blob.size, file.size);
  assert.equal(loaded.documentKind, 'دادخواست');
  assert.equal(loaded.title, 'چک شماره ۱۲۳');

  const listed = await store.listByCase('case-1');
  assert.equal(listed.length, 1);
  assert.equal('blob' in listed[0], false);
  assert.equal(listed[0].title, 'چک شماره ۱۲۳');
  assert.equal(await store.updateTitle('att-1', 'case-1', 'بیجک باربری'), true);
  assert.equal((await store.get('att-1')).title, 'بیجک باربری');
  assert.equal(await store.updateTitle('att-1', 'case-other', 'عنوان اشتباه'), false);

  assert.equal(await store.remove('att-1', 'case-other'), false);
  assert.equal(await store.remove('att-1', 'case-1'), true);
  assert.equal(await store.get('att-1'), null);


  const backupRecords = await store.listAll();
  assert.equal(backupRecords.length, 0);
  const replacement = {
    id: 'att-restored', caseId: 'case-2', name: 'restored.pdf',
    type: 'application/pdf', size: file.size, createdAt: 456,
    blob: new Blob([await file.arrayBuffer()], { type: 'application/pdf' }),
    documentKind: 'ضمیمه', title: 'رسید پرداخت'
  };
  assert.equal(await store.replaceAll([replacement]), true);
  assert.equal(await store.get('att-1'), null);
  const restored = await store.get('att-restored');
  assert.equal(restored.caseId, 'case-2');
  assert.equal(restored.createdAt, 456);
  assert.equal(restored.title, 'رسید پرداخت');
  assert.equal(restored.blob.size, file.size);
  await assert.rejects(() => store.replaceAll([{ ...replacement, id: 'bad', size: 999 }]), /attachment-restore-invalid-record/);
  assert.equal((await store.listAll()).length, 1, 'invalid replacement leaves prior records untouched');

  await assert.rejects(() => store.add('bad id', file), /attachment-invalid-case-id/);
  const disallowed = new File(['not allowed'], 'bad.exe', { type: 'application/x-executable' });
  await assert.rejects(() => store.add('case-1', disallowed), /attachment-file-type-not-allowed/);
  await assert.rejects(() => store.add('case-1', new File([], 'empty.pdf', { type: 'application/pdf' })), /attachment-file-size-limit/);

  console.log('Document file store tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
