/* Daftar backup manager: validates legacy backups and keeps bounded recovery snapshots. */
(function (root) {
  'use strict';

  function validBackup(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        !Array.isArray(value.cases) || value.cases.length > 10000) return false;
    if (typeof root.DaftarBackupPayload !== 'undefined') return root.DaftarBackupPayload.validatePayload(value);
    if (typeof require === 'function') {
      try { return require('./backup-payload').validatePayload(value); } catch (ignored) {}
    }
    return value.cases.every(function (record) {
      return record && typeof record === 'object' && !Array.isArray(record) &&
        typeof record.id === 'string' && record.id.length > 0 &&
        (!record.parties || Array.isArray(record.parties)) &&
        (!record.sessions || Array.isArray(record.sessions)) &&
        (!record.deadlines || Array.isArray(record.deadlines)) &&
        (!record.notes || Array.isArray(record.notes));
    });
  }

  function snapshot(store, label, options) {
    options = options || {};
    if (!store || typeof store.getRaw !== 'function' ||
        typeof store.setRaw !== 'function' || typeof store.keys !== 'function' ||
        typeof store.remove !== 'function') return { ok: false, reason: 'invalid-store' };
    var read = typeof store.getRawResult === 'function'
      ? store.getRawResult()
      : { ok: true, value: store.getRaw() };
    if (!read.ok) return { ok: false, reason: 'snapshot-read-failed' };
    var raw = read.value;
    if (!raw) return { ok: true, skipped: true, key: null };
    var prefix = options.prefix || 'daftar-recovery-';
    var max = Number.isInteger(options.maxSnapshots) && options.maxSnapshots > 0 ? options.maxSnapshots : 5;
    var key = prefix + String(label || 'before-change') + '-' +
      (typeof options.now === 'number' ? options.now : Date.now());
    if (!store.setRaw(raw, key)) return { ok: false, reason: 'snapshot-write-failed', key: key };
    var listed = typeof store.keysResult === 'function'
      ? store.keysResult(prefix)
      : { ok: true, keys: store.keys(prefix) };
    if (!listed || listed.ok !== true || !Array.isArray(listed.keys)) {
      return { ok: false, reason: 'snapshot-list-failed', key: key };
    }
    var keys = listed.keys.slice().sort();
    while (keys.length > max) {
      if (!store.remove(keys.shift())) return { ok: false, reason: 'snapshot-prune-failed', key: key };
    }
    return { ok: true, skipped: false, key: key, retained: Math.min(keys.length, max) };
  }

  var api = { validBackup: validBackup, snapshot: snapshot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarBackupManager = api;
})(typeof window !== 'undefined' ? window : globalThis);
