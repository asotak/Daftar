'use strict';
const assert = require('node:assert/strict');
const Backup = require('../js/backup-manager');
const Store = require('../js/case-store');

const valid = { cases: [{ id: 'c1', title: 'پرونده', parties: [], sessions: [], deadlines: [], notes: [] }], lastBackup: 1 };
assert.equal(Backup.validBackup(valid), true);
assert.equal(Backup.validBackup({ cases: [{ id: 1 }] }), false);
assert.equal(Backup.validBackup({ cases: [{ id: 'c1', parties: {} }] }), false);
assert.equal(Backup.validBackup({ cases: new Array(10001).fill({ id: 'x' }) }), false);
assert.equal(Backup.validBackup([]), false);

function memoryStorage() {
  const data = {};
  return {
    getItem: k => Object.prototype.hasOwnProperty.call(data,k) ? data[k] : null,
    setItem: (k,v) => { data[k] = String(v); },
    removeItem: k => { delete data[k]; },
    key: i => Object.keys(data)[i] || null,
    get length() { return Object.keys(data).length; },
    data
  };
}
const storage = memoryStorage();
const store = Store.create({ storage, key: 'daftar-parvandeh-v1' });
assert.equal(store.save(valid), true);
const snap = Backup.snapshot(store, 'before-restore', { now: 100, maxSnapshots: 2 });
assert.equal(snap.ok, true);
assert.equal(store.getRaw(snap.key), JSON.stringify(valid));
for (let i=0;i<4;i++) assert.equal(Backup.snapshot(store, 'test', { now: 200+i, maxSnapshots: 2 }).ok, true);
assert.equal(store.keys('daftar-recovery-').length, 2, 'old recovery snapshots are pruned');
assert.equal(Backup.snapshot(store, 'empty', { now: 300 }).ok, true);
assert.equal(Backup.snapshot(null, 'bad').ok, false);
const unreadableListStore = Store.create({ storage, key: 'daftar-parvandeh-v1' });
unreadableListStore.keysResult = () => ({ ok: false, keys: [], error: new Error('blocked') });
const listFailure = Backup.snapshot(unreadableListStore, 'list-failure', { now: 500 });
assert.equal(listFailure.ok, false);
assert.equal(listFailure.reason, 'snapshot-list-failed');
console.log('Backup manager regression tests passed.');
