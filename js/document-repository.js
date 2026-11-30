/* Daftar document repository: in-memory document metadata operations. */
(function (root) {
  'use strict';

  function findById(documents, id) {
    if (!Array.isArray(documents)) return null;
    return documents.find(function (document) { return document && document.id === id; }) || null;
  }

  function add(documents, record) {
    if (!Array.isArray(documents) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    documents.push(record);
    return record;
  }

  function updateStatus(documents, id, status) {
    var document = findById(documents, id);
    if (!document) return null;
    document.status = status;
    return document;
  }

  function removeById(documents, id) {
    if (!Array.isArray(documents)) return [];
    return documents.filter(function (document) { return !document || document.id !== id; });
  }

  var api = { add: add, findById: findById, updateStatus: updateStatus, removeById: removeById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarDocumentRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
