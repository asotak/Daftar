/* Async storage contract and in-memory reference driver for Daftar.
 * Contract: get(key), set(key,value), remove(key), keys(prefix) all return Promises.
 * Values are strings; this module does not parse or normalize application data.
 */
(function (root) {
  'use strict';
  function isDriver(driver) {
    return !!driver && ['get','set','remove','keys'].every(function (name) {
      return typeof driver[name] === 'function';
    });
  }
  function createMemoryDriver(seed) {
    var values = new Map();
    Object.keys(seed || {}).forEach(function (key) { values.set(key, String(seed[key])); });
    return {
      get: function (key) { return Promise.resolve(values.has(key) ? values.get(key) : null); },
      set: function (key, value) {
        if (typeof key !== 'string' || !key) return Promise.reject(new TypeError('key-required'));
        values.set(key, String(value)); return Promise.resolve(true);
      },
      remove: function (key) { values.delete(key); return Promise.resolve(true); },
      keys: function (prefix) {
        return Promise.resolve(Array.from(values.keys()).filter(function (key) {
          return !prefix || key.indexOf(prefix) === 0;
        }).sort());
      }
    };
  }
  var api = { isDriver: isDriver, createMemoryDriver: createMemoryDriver };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarStorageDriver = api;
})(typeof window !== 'undefined' ? window : globalThis);
