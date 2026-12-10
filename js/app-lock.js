/* Daftar app lock: password-wrapped data key (DEK), AES-256-GCM at rest.
 * PBKDF2-SHA-256 wraps a random DEK; the DEK encrypts the case database
 * envelope and attachment records. No password or key is ever persisted.
 */
(function (root) {
  'use strict';
  var META_FORMAT = 'daftar-app-lock';
  var DATA_FORMAT = 'daftar-locked-data';
  var VERSION = 1;
  var ITERATIONS = 310000;
  var MIN_PASSWORD = 12;

  function cryptoApi() {
    var c = root.crypto;
    if (c && c.subtle && typeof c.getRandomValues === 'function') return c;
    if (typeof require === 'function') {
      try { var n = require('node:crypto').webcrypto; if (n && n.subtle) return n; } catch (e) {}
    }
    throw new Error('webcrypto-unavailable');
  }
  function enc(s) { return new TextEncoder().encode(s); }
  function dec(b) { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  function b64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + 0x8000, bytes.length)));
    if (typeof btoa === 'function') return btoa(bin);
    return Buffer.from(bytes).toString('base64');
  }
  function unb64(v) {
    if (typeof v !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(v) || v.length % 4) throw new Error('invalid-base64');
    var bin = typeof atob === 'function' ? atob(v) : Buffer.from(v, 'base64').toString('binary');
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    if (b64(out) !== v) throw new Error('invalid-base64');
    return out;
  }
  function validatePassword(p) {
    if (typeof p !== 'string' || Array.from(p).length < MIN_PASSWORD) throw new Error('password-too-short');
  }
  async function kek(password, salt, iterations, usage) {
    var c = cryptoApi();
    var material = await c.subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
      material, { name: 'AES-GCM', length: 256 }, false, [usage]);
  }
  async function dekKey(dek, usage) {
    return cryptoApi().subtle.importKey('raw', dek, { name: 'AES-GCM' }, false, [usage]);
  }
  async function wrapDek(dek, password) {
    validatePassword(password);
    var c = cryptoApi();
    var salt = c.getRandomValues(new Uint8Array(16));
    var iv = c.getRandomValues(new Uint8Array(12));
    var key = await kek(password, salt, ITERATIONS, 'encrypt');
    var wrapped = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc(META_FORMAT + '|v' + VERSION), tagLength: 128 }, key, dek);
    return { format: META_FORMAT, version: VERSION, state: 'enabled', iterations: ITERATIONS,
      salt: b64(salt), wrapIv: b64(iv), wrappedDek: b64(new Uint8Array(wrapped)) };
  }
  function validMeta(m) {
    return !!m && m.format === META_FORMAT && m.version === VERSION &&
      Number.isInteger(m.iterations) && m.iterations >= 100000 && m.iterations <= 2000000 &&
      typeof m.salt === 'string' && typeof m.wrapIv === 'string' && typeof m.wrappedDek === 'string';
  }
  async function createLock(password) {
    var dek = cryptoApi().getRandomValues(new Uint8Array(32));
    var meta = await wrapDek(dek, password);
    return { meta: meta, dek: dek };
  }
  async function unlock(meta, password) {
    validatePassword(password);
    if (!validMeta(meta)) throw new Error('lock-meta-invalid');
    try {
      var key = await kek(password, unb64(meta.salt), meta.iterations, 'decrypt');
      var dek = await cryptoApi().subtle.decrypt(
        { name: 'AES-GCM', iv: unb64(meta.wrapIv), additionalData: enc(META_FORMAT + '|v' + VERSION), tagLength: 128 },
        key, unb64(meta.wrappedDek));
      var bytes = new Uint8Array(dek);
      if (bytes.length !== 32) throw new Error('bad-dek');
      return bytes;
    } catch (e) { throw new Error('unlock-failed'); }
  }
  async function encryptBytes(dek, plain, aad) {
    var c = cryptoApi();
    var iv = c.getRandomValues(new Uint8Array(12));
    var ct = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc(aad), tagLength: 128 },
      await dekKey(dek, 'encrypt'), plain);
    return { iv: b64(iv), ciphertext: new Uint8Array(ct) };
  }
  async function decryptBytes(dek, ivB64, ciphertext, aad) {
    var pt = await cryptoApi().subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(ivB64), additionalData: enc(aad), tagLength: 128 },
      await dekKey(dek, 'decrypt'), ciphertext);
    return new Uint8Array(pt);
  }
  async function encryptData(dek, value) {
    var r = await encryptBytes(dek, enc(JSON.stringify(value)), DATA_FORMAT + '|v' + VERSION);
    return JSON.stringify({ format: DATA_FORMAT, version: VERSION, iv: r.iv, ciphertext: b64(r.ciphertext) });
  }
  function isLockedData(raw) {
    if (typeof raw !== 'string') return false;
    try { var o = JSON.parse(raw); return !!o && o.format === DATA_FORMAT && o.version === VERSION; }
    catch (e) { return false; }
  }
  async function decryptData(dek, raw) {
    var o = JSON.parse(raw);
    if (!o || o.format !== DATA_FORMAT || o.version !== VERSION) throw new Error('locked-data-invalid');
    var pt = await decryptBytes(dek, o.iv, unb64(o.ciphertext), DATA_FORMAT + '|v' + VERSION);
    return JSON.parse(dec(pt));
  }
  /* Attachment record: metadata JSON + file bytes in one encrypted payload. */
  async function encryptAttachment(dek, record, fileBytes) {
    var meta = { id: record.id, caseId: record.caseId, name: record.name, title: record.title || '',
      type: record.type, size: record.size, createdAt: record.createdAt, documentKind: record.documentKind || '' };
    var head = enc(JSON.stringify(meta));
    var plain = new Uint8Array(4 + head.length + fileBytes.length);
    new DataView(plain.buffer).setUint32(0, head.length);
    plain.set(head, 4); plain.set(fileBytes, 4 + head.length);
    var r = await encryptBytes(dek, plain, 'daftar-locked-attachment|v' + VERSION + '|' + record.id);
    return { id: record.id, caseId: record.caseId, iv: r.iv,
      blob: new Blob([r.ciphertext], { type: 'application/octet-stream' }) };
  }
  async function decryptAttachment(dek, stored) {
    var ct = new Uint8Array(await stored.blob.arrayBuffer());
    var plain = await decryptBytes(dek, stored.iv, ct, 'daftar-locked-attachment|v' + VERSION + '|' + stored.id);
    var headLen = new DataView(plain.buffer, plain.byteOffset).getUint32(0);
    var meta = JSON.parse(dec(plain.subarray(4, 4 + headLen)));
    var bytes = plain.subarray(4 + headLen);
    meta.blob = new Blob([bytes], { type: meta.type });
    return meta;
  }

  /* Encrypted attachment vault (separate IndexedDB). Adapter injectable for tests. */
  function createVault(options) {
    options = options || {};
    var adapter = options.adapter || null;
    var factory = options.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null);
    var opening = null;
    function open() {
      if (adapter) return Promise.resolve(null);
      if (!factory) return Promise.reject(new Error('attachment-indexeddb-unavailable'));
      if (opening) return opening;
      opening = new Promise(function (resolve, reject) {
        var req = factory.open('daftar-locked-attachments', 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('attachments')) {
            var s = db.createObjectStore('attachments', { keyPath: 'id' });
            s.createIndex('caseId', 'caseId', { unique: false });
          }
        };
        req.onsuccess = function () { req.result.onversionchange = function () { req.result.close(); opening = null; }; resolve(req.result); };
        req.onerror = function () { opening = null; reject(req.error || new Error('vault-open-failed')); };
        req.onblocked = function () { opening = null; reject(new Error('attachment-db-open-blocked')); };
      }).catch(function (e) { opening = null; throw e; });
      return opening;
    }
    function run(mode, action) {
      return open().then(function (db) {
        if (adapter) return action(null, adapter);
        return new Promise(function (resolve, reject) {
          var tx, req, value, settled = false;
          try { tx = db.transaction('attachments', mode); req = action(tx.objectStore('attachments'), null); }
          catch (e) { reject(e); return; }
          if (req && typeof req === 'object') {
            req.onsuccess = function () { value = req.result; };
            req.onerror = function () { if (!settled) { settled = true; reject(req.error); } };
          }
          tx.oncomplete = function () { if (!settled) { settled = true; resolve(value); } };
          tx.onerror = tx.onabort = function () { if (!settled) { settled = true; reject(tx.error || new Error('vault-tx-failed')); } };
        });
      });
    }
    return {
      put: function (rec) { return run('readwrite', function (s, m) { return adapter ? m.put(rec) : s.put(rec); }); },
      get: function (id) { return run('readonly', function (s, m) { return adapter ? m.get(id) : s.get(id); }); },
      listByCase: function (caseId) { return run('readonly', function (s, m) { return adapter ? m.listByCase(caseId) : s.index('caseId').getAll(caseId); }); },
      listAll: function () { return run('readonly', function (s, m) { return adapter ? m.listAll() : s.getAll(); }); },
      remove: function (id) { return run('readwrite', function (s, m) { return adapter ? m.remove(id) : s.delete(id); }); },
      clear: function () { return run('readwrite', function (s, m) { return adapter ? m.clear() : s.clear(); }); },
      replaceAll: function (records) {
        return run('readwrite', function (s, m) {
          if (adapter) return m.replaceAll(records);
          s.clear(); records.forEach(function (r) { s.put(r); }); return null;
        });
      }
    };
  }

  var api = { META_FORMAT: META_FORMAT, DATA_FORMAT: DATA_FORMAT, ITERATIONS: ITERATIONS,
    validatePassword: validatePassword, validMeta: validMeta, createLock: createLock,
    wrapDek: wrapDek, unlock: unlock, encryptData: encryptData, decryptData: decryptData,
    isLockedData: isLockedData, encryptAttachment: encryptAttachment,
    decryptAttachment: decryptAttachment, createVault: createVault };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarAppLock = api;
})(typeof window !== 'undefined' ? window : globalThis);
