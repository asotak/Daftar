/* Conservative, opt-in migration from a synchronous legacy store to an async driver.
 * The source is never modified. Destination must be empty. A verified backup callback is mandatory.
 */
(function (root) {
  'use strict';
  async function migrate(options) {
    options = options || {};
    var source = options.source, destination = options.destination;
    var backup = options.createBackup;
    var prefix = options.prefix || '';
    if (!source || (typeof source.keys !== 'function' && typeof source.keysResult !== 'function') ||
        typeof source.getRawResult !== 'function' ||
        !destination || !['get','set','remove','keys'].every(function (k) { return typeof destination[k] === 'function'; }) ||
        typeof backup !== 'function') return { ok: false, reason: 'invalid-options' };

    var sourceKeys, destinationKeys;
    try {
      var listed = typeof source.keysResult === 'function'
        ? source.keysResult(prefix)
        : { ok: true, keys: source.keys(prefix) };
      if (!listed || listed.ok !== true || !Array.isArray(listed.keys)) {
        throw new Error('source-key-list-failed');
      }
      sourceKeys = listed.keys.slice().sort();
      destinationKeys = await destination.keys();
    } catch (error) { return { ok: false, reason: 'preflight-failed', error: error }; }
    if (destinationKeys.length) return { ok: false, reason: 'destination-not-empty' };

    var snapshot;
    try { snapshot = await backup(); }
    catch (error) { return { ok: false, reason: 'backup-failed', error: error }; }
    if (!snapshot || snapshot.ok !== true) return { ok: false, reason: 'backup-not-verified' };

    var copied = [];
    try {
      for (var i = 0; i < sourceKeys.length; i++) {
        var key = sourceKeys[i], read = source.getRawResult(key);
        if (!read || read.ok !== true) throw new Error('source-read-failed:' + key);
        if (read.value === null || read.value === undefined) continue;
        copied.push(key);
        await destination.set(key, String(read.value));
        var actual = await destination.get(key);
        if (actual !== String(read.value)) throw new Error('destination-verification-failed:' + key);
      }
      var finalKeys = (await destination.keys()).sort();
      if (finalKeys.length !== copied.length || finalKeys.some(function (key, i) { return key !== copied.slice().sort()[i]; })) {
        throw new Error('destination-keyset-mismatch');
      }
      return { ok: true, copied: copied.length, keys: copied, backup: snapshot };
    } catch (error) {
      var rollbackErrors = [];
      for (var j = 0; j < copied.length; j++) {
        try { await destination.remove(copied[j]); }
        catch (removeError) { rollbackErrors.push({ key: copied[j], error: removeError }); }
      }
      return { ok: false, reason: 'copy-failed', error: error, rollbackErrors: rollbackErrors, sourcePreserved: true };
    }
  }
  var api = { migrate: migrate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarStorageMigration = api;
})(typeof window !== 'undefined' ? window : globalThis);
