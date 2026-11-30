/* Daftar case repository: read-only access to the in-memory case collection. */
(function (root) {
  'use strict';

  function findById(cases, id) {
    if (!Array.isArray(cases)) return null;
    for (var i = 0; i < cases.length; i++) {
      if (cases[i] && cases[i].id === id) return cases[i];
    }
    return null;
  }

  var api = { findById: findById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarCaseRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
