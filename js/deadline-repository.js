/* Daftar deadline repository: in-memory deadline collection operations. */
(function (root) {
  'use strict';
  function findById(deadlines, id) {
    if (!Array.isArray(deadlines)) return null;
    return deadlines.find(function (deadline) { return deadline && deadline.id === id; }) || null;
  }
  function add(deadlines, record) {
    if (!Array.isArray(deadlines) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    deadlines.push(record);
    return record;
  }
  function toggleDone(deadlines, id) {
    var deadline = findById(deadlines, id);
    if (!deadline) return null;
    deadline.done = !deadline.done;
    return deadline;
  }
  function updateNote(deadlines, id, note) {
    var deadline = findById(deadlines, id);
    if (!deadline) return null;
    deadline.note = note;
    return deadline;
  }
  function removeById(deadlines, id) {
    if (!Array.isArray(deadlines)) return [];
    return deadlines.filter(function (deadline) { return !deadline || deadline.id !== id; });
  }
  var api = { findById: findById, add: add, toggleDone: toggleDone, updateNote: updateNote, removeById: removeById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarDeadlineRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
