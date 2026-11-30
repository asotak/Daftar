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
        var request, settled = false;
        function fail(error) {
          if (settled) return;
          settled = true;
          reject(error);
        }
        try { request = factory.open(dbName, version); }
        catch (error) { fail(error); return; }
        request.onupgradeneeded = function () {
          var db = request.result;
          if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
        };
        request.onsuccess = function () {
          var db = request.result;
          if (settled) { db.close(); return; }
          settled = true;
          db.onversionchange = function () { db.close(); opening = null; };
          resolve(db);
        };
        request.onerror = function () { fail(request.error || new Error('indexeddb-open-failed')); };
        request.onblocked = function () { fail(new Error('indexeddb-open-blocked')); };
      }).catch(function (error) { opening = null; throw error; });
      return opening;
    }

    function transaction(mode, action, errorCode) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx, request, value, hasValue = false, settled = false;
          function fail(error) {
            if (settled) return;
            settled = true;
            reject(error || new Error(errorCode || 'indexeddb-transaction-failed'));
          }
          try {
            tx = db.transaction(storeName, mode);
            request = action(tx.objectStore(storeName));
          } catch (error) { fail(error); return; }
          if (request && typeof request === 'object') {
            request.onsuccess = function () {
              value = request.result;
              hasValue = true;
            };
            request.onerror = function () {
              fail(request.error || new Error(errorCode || 'indexeddb-request-failed'));
            };
          } else {
            value = request;
            hasValue = true;
          }
          tx.oncomplete = function () {
            if (settled) return;
            settled = true;
            resolve(hasValue ? value : undefined);
          };
          tx.onerror = tx.onabort = function () {
            fail(tx.error || new Error(errorCode || 'indexeddb-transaction-failed'));
          };
        });
      });
    }

    return {
      get: function (key) {
        return transaction('readonly', function (store) { return store.get(key); }, 'indexeddb-read-failed')
          .then(function (value) { return value === undefined ? null : value; });
      },
      set: function (key, value) {
        return transaction('readwrite', function (store) { store.put(String(value), key); return true; })
          .then(function () { return true; });
      },
      remove: function (key) {
        return transaction('readwrite', function (store) { store.delete(key); return true; })
          .then(function () { return true; });
      },
      keys: function (prefix) {
        return transaction('readonly', function (store) { return store.getAllKeys(); }, 'indexeddb-keys-failed')
          .then(function (keys) {
            return (keys || []).filter(function (key) {
              return typeof key === 'string' && (!prefix || key.indexOf(prefix) === 0);
            }).sort();
          });
      },
      close: function () {
        if (!opening) return Promise.resolve();
        return opening.then(function (db) { db.close(); opening = null; });
      }
    };
  }
  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarIndexedDBDriver = api;
})(typeof window !== 'undefined' ? window : globalThis);
