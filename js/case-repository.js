/* Daftar case repository: in-memory case CRUD primitives. */
(function (root) {
  'use strict';

  function findById(cases, id) {
    if (!Array.isArray(cases)) return null;
    for (var i = 0; i < cases.length; i++) {
      if (cases[i] && cases[i].id === id) return cases[i];
    }
    return null;
  }

  function create(cases, record) {
    if (!Array.isArray(cases) || !record || typeof record !== 'object') return null;
    cases.unshift(record);
    return record;
  }

  function updateById(cases, id, updater) {
    var record = findById(cases, id);
    if (!record || typeof updater !== 'function') return null;
    updater(record);
    return record;
  }

  function removeById(cases, id) {
    if (!Array.isArray(cases)) return [];
    return cases.filter(function (record) { return !record || record.id !== id; });
  }

  var api = {
    findById: findById,
    create: create,
    updateById: updateById,
    removeById: removeById
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarCaseRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
