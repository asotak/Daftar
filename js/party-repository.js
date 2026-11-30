/* Daftar party repository: in-memory party collection operations. */
(function (root) {
  'use strict';

  function add(collection, record) {
    if (!Array.isArray(collection) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    collection.push(record);
    return record;
  }

  function removeById(collection, id) {
    if (!Array.isArray(collection)) return [];
    return collection.filter(function (record) { return !record || record.id !== id; });
  }

  var api = { add: add, removeById: removeById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarPartyRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
