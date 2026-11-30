/* Run with: node tests/case-store.test.js */
'use strict';
var assert = require('node:assert/strict');
var CaseStore = require('../js/case-store.js');

function memoryStorage(initial) {
  var data = Object.assign({}, initial || {});
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem: function (key, value) { data[key] = String(value); },
    removeItem: function (key) { delete data[key]; },
    key: function (index) { return Object.keys(data)[index] || null; },
    get length() { return Object.keys(data).length; },
    data: data
  };
}

var legacyKey = 'daftar-parvandeh-v1';
var legacyPayload = {
  cases: [{ id: 'case-1', title: 'پرونده قدیمی', parties: [{ id: 'p1', name: 'موکل' }] }],
  lastBackup: 123,
  unit: 'R'
};
var storage = memoryStorage();
var errors = [];
var store = CaseStore.create({
  storage: storage,
  key: legacyKey,
  onError: function (error, operation) { errors.push(operation); }
});

assert.equal(store.load(), null, 'missing legacy key loads as null');
assert.equal(store.save(legacyPayload), true);
assert.equal(storage.getItem(legacyKey), JSON.stringify(legacyPayload), 'payload is stored as unchanged JSON');
assert.deepEqual(store.load(), legacyPayload, 'legacy payload round-trips');
assert.equal(store.getRaw(), JSON.stringify(legacyPayload));
assert.deepEqual(store.getRawResult(), { ok: true, value: JSON.stringify(legacyPayload) });
assert.equal(store.setRaw('{"recovery":true}', 'daftar-recovery-test'), true);
assert.deepEqual(store.keys('daftar-recovery-'), ['daftar-recovery-test']);
assert.deepEqual(store.keysResult('daftar-recovery-'), { ok: true, keys: ['daftar-recovery-test'] });
assert.equal(store.getRaw('daftar-recovery-test'), '{"recovery":true}');
assert.equal(store.remove('daftar-recovery-test'), true);
assert.deepEqual(store.keys('daftar-recovery-'), []);

storage.setItem(legacyKey, '{broken');
assert.equal(store.load(), null, 'malformed JSON does not throw');
assert.ok(errors.includes('parse'));

var unavailable = CaseStore.create({
  key: legacyKey,
  getStorage: function () { throw new Error('storage blocked'); },
  onError: function (error, operation) { errors.push(operation); }
});
assert.equal(unavailable.load(), null);
assert.equal(unavailable.getRawResult().ok, false);
assert.equal(unavailable.save(legacyPayload), false);
assert.ok(errors.includes('read'));
assert.ok(errors.includes('write'));
assert.equal(unavailable.keysResult().ok, false, 'key enumeration failures are distinguishable from empty storage');

var circular = {};
circular.self = circular;
assert.equal(store.save(circular), false, 'serialization failure is reported without throwing');
assert.ok(errors.includes('serialize'));

console.log('Daftar Case Store: all tests passed');
