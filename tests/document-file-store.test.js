const assert = require('node:assert/strict');
const { Blob } = require('node:buffer');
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
    remove(id) { records.delete(id); }
  };
}

(async function () {
  const adapter = memoryAdapter();
  const store = Store.create({ adapter });
  const file = new Blob(['synthetic test document'], { type: 'application/pdf' });
  file.name = 'sample.pdf';
  const added = await store.add('case-1', file, { id: 'att-1', documentKind: 'دادخواست' });
  assert.equal(added.name, 'sample.pdf');
  assert.equal(added.caseId, 'case-1');
  assert.equal(added.size, file.size);

  const loaded = await store.get('att-1');
  assert.equal(loaded.blob.size, file.size);
  assert.equal(loaded.documentKind, 'دادخواست');

  const listed = await store.listByCase('case-1');
  assert.equal(listed.length, 1);
  assert.equal('blob' in listed[0], false);

  assert.equal(await store.remove('att-1', 'case-other'), false);
  assert.equal(await store.remove('att-1', 'case-1'), true);
  assert.equal(await store.get('att-1'), null);

  await assert.rejects(() => store.add('bad id', file), /attachment-invalid-case-id/);
  const disallowed = new Blob(['not allowed'], { type: 'application/x-executable' });
  disallowed.name = 'bad.exe';
  await assert.rejects(() => store.add('case-1', disallowed), /attachment-file-type-not-allowed/);
  await assert.rejects(() => store.add('case-1', new Blob([], { type: 'application/pdf' })), /attachment-file-size-limit/);

  console.log('Document file store tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
