/* Daftar note repository: in-memory note collection operations. */
(function (root) {
  'use strict';
  function findById(notes, id) {
    if (!Array.isArray(notes)) return null;
    return notes.find(function (note) { return note && note.id === id; }) || null;
  }
  function add(notes, record) {
    if (!Array.isArray(notes) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    notes.push(record);
    return record;
  }
  function removeById(notes, id) {
    if (!Array.isArray(notes)) return [];
    return notes.filter(function (note) { return !note || note.id !== id; });
  }
  var api = { findById: findById, add: add, removeById: removeById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarNoteRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
