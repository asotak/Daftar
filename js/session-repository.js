/* Daftar session repository: in-memory session operations. */
(function (root) {
  'use strict';

  function findById(sessions, id) {
    if (!Array.isArray(sessions)) return null;
    return sessions.find(function (session) { return session && session.id === id; }) || null;
  }

  function add(sessions, record) {
    if (!Array.isArray(sessions) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    sessions.push(record);
    return record;
  }

  function toggleDone(sessions, id) {
    var session = findById(sessions, id);
    if (!session) return null;
    session.done = !session.done;
    return session;
  }

  function updateResult(sessions, id, result) {
    var session = findById(sessions, id);
    if (!session) return null;
    session.result = result;
    return session;
  }

  function removeById(sessions, id) {
    if (!Array.isArray(sessions)) return [];
    return sessions.filter(function (session) { return !session || session.id !== id; });
  }

  function toDeadlineSeed(session) {
    if (!session || typeof session !== 'object') return null;
    return { date: session.date, note: [session.note, session.result].filter(Boolean).join(' - ') };
  }

  function toTimelineEvent(session, id, title) {
    if (!session || typeof session !== 'object') return null;
    return { id: id, date: session.date, title: title };
  }

  var api = {
    add: add,
    findById: findById,
    toggleDone: toggleDone,
    updateResult: updateResult,
    removeById: removeById,
    toDeadlineSeed: toDeadlineSeed,
    toTimelineEvent: toTimelineEvent
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarSessionRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
