'use strict';
const assert = require('node:assert/strict');
const Migration = require('../js/storage-migration');
const Driver = require('../js/storage-driver');
function sourceFor(values, failKey) {
  return {
    keys: prefix => Object.keys(values).filter(k => !prefix || k.indexOf(prefix) === 0),
    getRawResult: key => key === failKey ? { ok: false } :
      Object.prototype.hasOwnProperty.call(values, key) ? { ok: true, value: values[key] } : { ok: true, value: null }
  };
}
(async function () {
  const values = { 'daftar-parvandeh-v1': '{"cases":[{"id":"1"}]}', 'daftar-recovery-a': 'raw-backup' };
  const source = sourceFor(values), target = Driver.createMemoryDriver();
  const ok = await Migration.migrate({ source, destination: target, prefix: 'daftar-', createBackup: async () => ({ ok: true, id: 'snapshot-1' }) });
  assert.equal(ok.ok, true);
  assert.equal(ok.copied, 2);
  assert.equal(await target.get('daftar-parvandeh-v1'), values['daftar-parvandeh-v1']);
  assert.deepEqual(values, { 'daftar-parvandeh-v1': '{"cases":[{"id":"1"}]}', 'daftar-recovery-a': 'raw-backup' });

  const unreadableKeysSource = {
    keys: source.keys,
    keysResult: () => ({ ok: false, keys: [], error: new Error('blocked') }),
    getRawResult: source.getRawResult
  };
  let backupCalled = false;
  const keyListFailure = await Migration.migrate({
    source: unreadableKeysSource, destination: Driver.createMemoryDriver(), prefix: 'daftar-',
    createBackup: async () => { backupCalled = true; return { ok: true }; }
  });
  assert.equal(keyListFailure.ok, false);
  assert.equal(keyListFailure.reason, 'preflight-failed');
  assert.equal(backupCalled, false);

  const notBacked = await Migration.migrate({ source, destination: Driver.createMemoryDriver(), createBackup: async () => ({ ok: false }) });
  assert.equal(notBacked.reason, 'backup-not-verified');
  const occupied = await Migration.migrate({ source, destination: Driver.createMemoryDriver({ old: 'x' }), createBackup: async () => ({ ok: true }) });
  assert.equal(occupied.reason, 'destination-not-empty');

  const brokenTarget = Driver.createMemoryDriver();
  const originalSet = brokenTarget.set;
  brokenTarget.set = async function (key, value) { await originalSet(key, value); if (key === 'daftar-recovery-a') throw new Error('quota'); };
  const failed = await Migration.migrate({ source, destination: brokenTarget, prefix: 'daftar-', createBackup: async () => ({ ok: true }) });
  assert.equal(failed.ok, false);
  assert.equal(failed.sourcePreserved, true);
  assert.deepEqual(await brokenTarget.keys(), []);
  const unreadableSource = sourceFor(values, 'daftar-parvandeh-v1');
  const unreadableTarget = Driver.createMemoryDriver();
  const unreadable = await Migration.migrate({
    source: unreadableSource, destination: unreadableTarget, prefix: 'daftar-',
    createBackup: async () => ({ ok: true })
  });
  assert.equal(unreadable.ok, false);
  assert.match(unreadable.error.message, /source-read-failed/);
  assert.deepEqual(await unreadableTarget.keys(), []);

  const mismatchTarget = Driver.createMemoryDriver();
  const normalGet = mismatchTarget.get;
  mismatchTarget.get = async function (key) {
    const value = await normalGet(key);
    return key === 'daftar-parvandeh-v1' ? value + '-corrupt' : value;
  };
  const mismatch = await Migration.migrate({
    source, destination: mismatchTarget, prefix: 'daftar-',
    createBackup: async () => ({ ok: true })
  });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error.message, /destination-verification-failed/);
  assert.deepEqual(await mismatchTarget.keys(), []);

  const rollbackFailureTarget = Driver.createMemoryDriver();
  const baseRemove = rollbackFailureTarget.remove;
  const rollbackBaseSet = rollbackFailureTarget.set;
  rollbackFailureTarget.set = async function (key, value) {
    await rollbackBaseSet(key, value);
    throw new Error('write-failed');
  };
  rollbackFailureTarget.remove = async function (key) {
    if (key === 'daftar-parvandeh-v1') throw new Error('remove-failed');
    return baseRemove(key);
  };
  const rollbackFailure = await Migration.migrate({
    source, destination: rollbackFailureTarget, prefix: 'daftar-',
    createBackup: async () => ({ ok: true })
  });
  assert.equal(rollbackFailure.ok, false);
  assert.equal(rollbackFailure.rollbackErrors.length, 1);
  assert.equal(rollbackFailure.rollbackErrors[0].key, 'daftar-parvandeh-v1');
  console.log('storage-migration tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
