'use strict';
const assert = require('node:assert/strict');
const Driver = require('../js/indexeddb-driver');

function createFakeIndexedDB(options) {
  options = options || {};
  const databases = new Map();
  return {
    open(name) {
      const request = {};
      queueMicrotask(() => {
        if (options.openError) {
          request.error = new Error('open-failed');
          if (request.onerror) request.onerror();
          return;
        }
        let state = databases.get(name);
        const fresh = !state;
        if (!state) {
          state = { stores: new Map() };
          databases.set(name, state);
        }
        const db = {
          objectStoreNames: { contains: key => state.stores.has(key) },
          createObjectStore(key) { state.stores.set(key, new Map()); },
          close() {},
          transaction(storeName, mode) {
            assert.ok(state.stores.has(storeName), 'object store exists');
            const tx = { error: null };
            const data = state.stores.get(storeName);
            let pending = 0;
            let finished = false;
            const finish = () => {
              if (finished || pending) return;
              finished = true;
              queueMicrotask(() => {
                if (options.abortTransaction) {
                  tx.error = new Error('transaction-aborted');
                  if (tx.onabort) tx.onabort();
                } else if (tx.oncomplete) tx.oncomplete();
              });
            };
            const requestFor = (work) => {
              pending++;
              const req = {};
              queueMicrotask(() => {
                try {
                  req.result = work();
                  if (req.onsuccess) req.onsuccess();
                } catch (error) {
                  req.error = error; tx.error = error;
                  if (req.onerror) req.onerror();
                  if (tx.onerror) tx.onerror();
                } finally {
                  pending--;
                  finish();
                }
              });
              return req;
            };
            const store = {
              get(key) {
                return requestFor(() => {
                  if (options.getError) throw new Error('read-failed');
                  return data.get(key);
                });
              },
              getAllKeys() {
                return requestFor(() => {
                  if (options.keysError) throw new Error('keys-failed');
                  return Array.from(data.keys());
                });
              },
              put(value, key) {
                if (mode !== 'readwrite') throw new Error('readonly');
                data.set(key, value);
              },
              delete(key) {
                if (mode !== 'readwrite') throw new Error('readonly');
                data.delete(key);
              }
            };
            tx.objectStore = function () { return store; };
            queueMicrotask(() => queueMicrotask(finish));
            return tx;
          }
        };
        request.result = db;
        if (fresh && request.onupgradeneeded) request.onupgradeneeded();
        if (request.onsuccess) request.onsuccess();
      });
      return request;
    }
  };
}

(async function () {
  const fake = createFakeIndexedDB();
  const store = Driver.create({ indexedDB: fake, dbName: 'driver-test', storeName: 'entries' });
  assert.equal(await store.get('missing'), null);
  assert.equal(await store.set('case-1', '{"id":1}'), true);
  assert.equal(await store.get('case-1'), '{"id":1}');
  await store.set('backup-1', 'snapshot');
  assert.deepEqual(await store.keys(), ['backup-1', 'case-1']);
  assert.deepEqual(await store.keys('case-'), ['case-1']);
  assert.equal(await store.remove('case-1'), true);
  assert.equal(await store.get('case-1'), null);
  assert.deepEqual(await store.keys(), ['backup-1']);
  await store.close();

  const readFailure = Driver.create({ indexedDB: createFakeIndexedDB({ getError: true }) });
  await assert.rejects(readFailure.get('x'), /read-failed/);
  const keysFailure = Driver.create({ indexedDB: createFakeIndexedDB({ keysError: true }) });
  await assert.rejects(keysFailure.keys(), /keys-failed/);
  const txFailure = Driver.create({ indexedDB: createFakeIndexedDB({ abortTransaction: true }) });
  await assert.rejects(txFailure.get('x'), /transaction-aborted/);
  const openFailure = Driver.create({ indexedDB: createFakeIndexedDB({ openError: true }) });
  await assert.rejects(openFailure.get('x'), /open-failed/);
  assert.throws(() => Driver.create({ indexedDB: null }), /indexeddb-unavailable/);
  console.log('indexeddb-driver tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
