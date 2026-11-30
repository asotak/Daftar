'use strict';
const assert = require('node:assert/strict');
const Driver = require('../js/storage-driver');
(async function () {
  assert.equal(Driver.isDriver(null), false);
  const store = Driver.createMemoryDriver({ 'daftar-parvandeh-v1': '{"cases":[]}', 'daftar-recovery-a': 'backup' });
  assert.equal(Driver.isDriver(store), true);
  assert.equal(await store.get('missing'), null);
  assert.equal(await store.get('daftar-parvandeh-v1'), '{"cases":[]}');
  await store.set('x', 12);
  assert.equal(await store.get('x'), '12');
  assert.deepEqual(await store.keys('daftar-'), ['daftar-parvandeh-v1', 'daftar-recovery-a']);
  await store.remove('x');
  assert.deepEqual(await store.keys(), ['daftar-parvandeh-v1', 'daftar-recovery-a']);
  console.log('storage-driver tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
