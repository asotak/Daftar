/* Promise-based IndexedDB key/value driver. Not wired into the live app by design. */
(function (root) {
  'use strict';
  function create(options) {
    options = options || {};
    var factory = options.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null);
    var dbName = options.dbName || 'daftar-local';
    var storeName = options.storeName || 'entries';
    var version = options.version || 1;
    var opening = null;
    if (!factory) throw new Error('indexeddb-unavailable');

    function open() {
      if (opening) return opening;
      opening = new Promise(function (resolve, reject) {
        var request;
        try { request = factory.open(dbName, version); }
        catch (error) { reject(error); return; }
        request.onupgradeneeded = function () {
          var db = request.result;
          if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
        };
        request.onsuccess = function () {
          var db = request.result;
          db.onversionchange = function () { db.close(); opening = null; };
          resolve(db);
        };
        request.onerror = function () { reject(request.error || new Error('indexeddb-open-failed')); };
        request.onblocked = function () { reject(new Error('indexeddb-open-blocked')); };
      }).catch(function (error) { opening = null; throw error; });
      return opening;
    }
    function run(mode, action) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx, result;
          try {
            tx = db.transaction(storeName, mode);
            result = action(tx.objectStore(storeName));
          } catch (error) { reject(error); return; }
          tx.oncomplete = function () { resolve(result && result.value); };
          tx.onerror = tx.onabort = function () { reject(tx.error || new Error('indexeddb-transaction-failed')); };
        });
      });
    }
    return {
      get: function (key) {
        return open().then(function (db) { return new Promise(function (resolve, reject) {
          var tx = db.transaction(storeName, 'readonly'), req = tx.objectStore(storeName).get(key);
          req.onsuccess = function () { resolve(req.result === undefined ? null : req.result); };
          req.onerror = function () { reject(req.error || new Error('indexeddb-read-failed')); };
        }); });
      },
      set: function (key, value) {
        return run('readwrite', function (store) { store.put(String(value), key); return { value: true }; });
      },
      remove: function (key) {
        return run('readwrite', function (store) { store.delete(key); return { value: true }; });
      },
      keys: function (prefix) {
        return open().then(function (db) { return new Promise(function (resolve, reject) {
          var tx = db.transaction(storeName, 'readonly'), req = tx.objectStore(storeName).getAllKeys();
          req.onsuccess = function () {
            resolve(req.result.filter(function (key) {
              return typeof key === 'string' && (!prefix || key.indexOf(prefix) === 0);
            }).sort());
          };
          req.onerror = function () { reject(req.error || new Error('indexeddb-keys-failed')); };
        }); });
      },
      close: function () { if (!opening) return; return opening.then(function (db) { db.close(); opening = null; }); }
    };
  }
  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarIndexedDBDriver = api;
})(typeof window !== 'undefined' ? window : globalThis);
