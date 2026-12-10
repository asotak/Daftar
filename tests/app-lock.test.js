const test = require('node:test');
const assert = require('node:assert');
const Lock = require('../js/app-lock.js');

test('lock roundtrip: create, unlock, data encrypt/decrypt', async () => {
  const { meta, dek } = await Lock.createLock('correct horse battery');
  assert.equal(meta.state, 'enabled');
  const dek2 = await Lock.unlock(meta, 'correct horse battery');
  assert.deepEqual([...dek2], [...dek]);
  const db = { cases: [{ id: 'c1', title: 'پرونده' }], lastBackup: 1 };
  const raw = await Lock.encryptData(dek, db);
  assert.ok(Lock.isLockedData(raw));
  assert.ok(!raw.includes('پرونده'));
  assert.deepEqual(await Lock.decryptData(dek2, raw), db);
});

test('wrong password and short password rejected', async () => {
  const { meta } = await Lock.createLock('correct horse battery');
  await assert.rejects(() => Lock.unlock(meta, 'wrong password here'), /unlock-failed/);
  await assert.rejects(() => Lock.createLock('short'), /password-too-short/);
  await assert.rejects(() => Lock.unlock(meta, 'short'), /password-too-short/);
});

test('change password rewraps same DEK, old password fails', async () => {
  const { meta, dek } = await Lock.createLock('old password 123');
  const raw = await Lock.encryptData(dek, { cases: [] });
  const meta2 = await Lock.wrapDek(dek, 'new password 456');
  await assert.rejects(() => Lock.unlock(meta2, 'old password 123'), /unlock-failed/);
  const dek2 = await Lock.unlock(meta2, 'new password 456');
  assert.deepEqual(await Lock.decryptData(dek2, raw), { cases: [] });
  assert.ok(Lock.validMeta(meta));
});

test('attachment encrypt/decrypt preserves metadata and bytes, no plaintext', async () => {
  const { dek } = await Lock.createLock('correct horse battery');
  const rec = { id: 'att-1', caseId: 'c1', name: 'secret.pdf', title: 'سند', type: 'application/pdf', size: 5, createdAt: 42, documentKind: 'اصل' };
  const stored = await Lock.encryptAttachment(dek, rec, new Uint8Array([1, 2, 3, 4, 5]));
  assert.equal(stored.name, undefined);
  const ct = Buffer.from(await stored.blob.arrayBuffer()).toString('latin1');
  assert.ok(!ct.includes('secret'));
  const back = await Lock.decryptAttachment(dek, stored);
  assert.equal(back.name, 'secret.pdf');
  assert.equal(back.title, 'سند');
  assert.deepEqual([...new Uint8Array(await back.blob.arrayBuffer())], [1, 2, 3, 4, 5]);
});

test('vault adapter replace/list/clear', async () => {
  let rows = [];
  const adapter = {
    put: r => { rows = rows.filter(x => x.id !== r.id); rows.push(r); },
    get: id => rows.find(x => x.id === id) || null,
    listByCase: c => rows.filter(x => x.caseId === c),
    listAll: () => rows.slice(),
    remove: id => { rows = rows.filter(x => x.id !== id); },
    clear: () => { rows = []; },
    replaceAll: rs => { rows = rs.slice(); }
  };
  const vault = Lock.createVault({ adapter });
  await vault.put({ id: 'a', caseId: 'c1' });
  await vault.put({ id: 'b', caseId: 'c2' });
  assert.equal((await vault.listByCase('c1')).length, 1);
  await vault.replaceAll([{ id: 'z', caseId: 'c1' }]);
  assert.deepEqual((await vault.listAll()).map(r => r.id), ['z']);
  await vault.clear();
  assert.equal((await vault.listAll()).length, 0);
});
