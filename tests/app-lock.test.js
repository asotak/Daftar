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

function mockCredentials(prfByte = 7) {
  const credId = new Uint8Array(32).fill(3);
  const prf = () => new Uint8Array(32).fill(prfByte).buffer;
  return {
    create: async opts => {
      assert.equal(opts.publicKey.authenticatorSelection.userVerification, 'required');
      assert.ok(opts.publicKey.extensions.prf.eval.first);
      return { rawId: credId.buffer, getClientExtensionResults: () => ({ prf: { enabled: true } }) };
    },
    get: async opts => {
      assert.equal(opts.publicKey.userVerification, 'required');
      assert.deepEqual([...new Uint8Array(opts.publicKey.allowCredentials[0].id)], [...credId]);
      return { getClientExtensionResults: () => ({ prf: { results: { first: prf() } } }) };
    }
  };
}

test('biometric PRF enroll/unlock wraps same DEK, password fallback intact', async () => {
  const { meta, dek } = await Lock.createLock('correct horse battery');
  assert.equal(Lock.hasBiometric(meta), false);
  const meta2 = await Lock.enrollBiometric(meta, dek, { credentials: mockCredentials(), rpId: 'example.test' });
  assert.equal(Lock.hasBiometric(meta2), true);
  assert.ok(Lock.validMeta(meta2));
  assert.ok(!JSON.stringify(meta2).includes(Buffer.from(dek).toString('base64')));
  const dek2 = await Lock.unlockBiometric(meta2, { credentials: mockCredentials(), rpId: 'example.test' });
  assert.deepEqual([...dek2], [...dek]);
  assert.deepEqual([...await Lock.unlock(meta2, 'correct horse battery')], [...dek]);
  // password change preserves biometric wrap of same DEK
  const meta3 = await Lock.wrapDek(dek, 'new password 456', meta2);
  assert.equal(Lock.hasBiometric(meta3), true);
  assert.deepEqual([...await Lock.unlockBiometric(meta3, { credentials: mockCredentials(), rpId: 'example.test' })], [...dek]);
  // disable removes only biometric
  const meta4 = Lock.removeBiometric(meta3);
  assert.equal(Lock.hasBiometric(meta4), false);
  assert.deepEqual([...await Lock.unlock(meta4, 'new password 456')], [...dek]);
});

test('biometric wrong PRF / unsupported / not enrolled fail closed', async () => {
  const { meta, dek } = await Lock.createLock('correct horse battery');
  await assert.rejects(() => Lock.unlockBiometric(meta, { credentials: mockCredentials(), rpId: 'x.test' }), /not-enrolled/);
  const meta2 = await Lock.enrollBiometric(meta, dek, { credentials: mockCredentials(7), rpId: 'x.test' });
  await assert.rejects(() => Lock.unlockBiometric(meta2, { credentials: mockCredentials(9), rpId: 'x.test' }), /biometric-unlock-failed/);
  const noPrf = { create: async () => ({ rawId: new Uint8Array(32).buffer, getClientExtensionResults: () => ({ prf: { enabled: false } }) }),
    get: async () => ({ getClientExtensionResults: () => ({}) }) };
  await assert.rejects(() => Lock.enrollBiometric(meta, dek, { credentials: noPrf, rpId: 'x.test' }), /biometric-unsupported/);
  assert.equal(Lock.validMeta({ ...meta2, biometric: { version: 1 } }), false);
});

test('password is exactly case- and symbol-sensitive, never normalized', async () => {
  const { meta, dek } = await Lock.createLock('AbcDefGhij1!');
  assert.deepEqual([...await Lock.unlock(meta, 'AbcDefGhij1!')], [...dek]);
  await assert.rejects(() => Lock.unlock(meta, 'abcdefghij1!'), /unlock-failed/);
  await assert.rejects(() => Lock.unlock(meta, 'ABCDEFGHIJ1!'), /unlock-failed/);
  await assert.rejects(() => Lock.unlock(meta, 'AbcDefGhij1?'), /unlock-failed/);
  await assert.rejects(() => Lock.unlock(meta, 'AbcDefGhij12'), /unlock-failed/);
  await assert.rejects(() => Lock.unlock(meta, ' AbcDefGhij1!'), /unlock-failed/);
  await assert.rejects(() => Lock.unlock(meta, 'AbcDefGhij1! '), /unlock-failed/);
});
