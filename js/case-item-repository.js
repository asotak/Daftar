/* Daftar case item repository: safe in-memory collection primitives for case sub-records. */
(function (root) {
  'use strict';

  function add(collection, record) {
    if (!Array.isArray(collection) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    collection.push(record);
    return record;
  }

  function findById(collection, id) {
    if (!Array.isArray(collection)) return null;
    return collection.find(function (record) { return record && record.id === id; }) || null;
  }

  function removeById(collection, id) {
    if (!Array.isArray(collection)) return [];
    return collection.filter(function (record) { return !record || record.id !== id; });
  }

  var api = { add: add, findById: findById, removeById: removeById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarCaseItemRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
