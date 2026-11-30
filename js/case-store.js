/* Daftar case persistence adapter.
 * Keeps the legacy localStorage key and JSON payload unchanged.
 * No migration, renaming, or data normalization is performed here.
 */
(function (root) {
  'use strict';

  function create(options) {
    options = options || {};
    var storageRef = options.storage || null;
    var getStorage = options.getStorage;
    var defaultKey = options.key || 'daftar-parvandeh-v1';
    var onError = typeof options.onError === 'function' ? options.onError : function () {};

    function storage() {
      return typeof getStorage === 'function' ? getStorage() : storageRef;
    }
    function failed(error, operation) {
      try { onError(error, operation); } catch (ignored) {}
    }
    function getRawResult(key) {
      try { return { ok: true, value: storage().getItem(key || defaultKey) }; }
      catch (error) { failed(error, 'read'); return { ok: false, value: null, error: error }; }
    }
    function getRaw(key) {
      var result = getRawResult(key);
      return result.ok ? result.value : null;
    }
    function setRaw(raw, key) {
      try { storage().setItem(key || defaultKey, String(raw)); return true; }
      catch (error) { failed(error, 'write'); return false; }
    }
    function remove(key) {
      try { storage().removeItem(key || defaultKey); return true; }
      catch (error) { failed(error, 'remove'); return false; }
    }
    function keysResult(prefix) {
      var result = [];
      try {
        var target = storage();
        for (var i = 0; i < target.length; i++) {
          var key = target.key(i);
          if (key && (!prefix || key.indexOf(prefix) === 0)) result.push(key);
        }
        return { ok: true, keys: result };
      } catch (error) {
        failed(error, 'keys');
        return { ok: false, keys: [], error: error };
      }
    }
    function keys(prefix) {
      var result = keysResult(prefix);
      return result.ok ? result.keys : [];
    }
    function load() {
      var raw = getRaw();
      if (!raw) return null;
      try { return JSON.parse(raw); }
      catch (error) { failed(error, 'parse'); return null; }
    }
    function save(value) {
      try { return setRaw(JSON.stringify(value)); }
      catch (error) { failed(error, 'serialize'); return false; }
    }

    return {
      getRaw: getRaw,
      getRawResult: getRawResult,
      setRaw: setRaw,
      remove: remove,
      keys: keys,
      keysResult: keysResult,
      load: load,
      save: save
    };
  }

  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarCaseStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
