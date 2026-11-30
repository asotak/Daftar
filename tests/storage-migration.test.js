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
  console.log('storage-migration tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
