/* Daftar app lock: password-wrapped data key (DEK), AES-256-GCM at rest.
 * Password is used exactly as typed (UTF-8): case- and symbol-sensitive,
 * never trimmed, lowercased, or normalized.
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
  async function wrapDek(dek, password, existingMeta) {
    validatePassword(password);
    var c = cryptoApi();
    var salt = c.getRandomValues(new Uint8Array(16));
    var iv = c.getRandomValues(new Uint8Array(12));
    var key = await kek(password, salt, ITERATIONS, 'encrypt');
    var wrapped = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc(META_FORMAT + '|v' + VERSION), tagLength: 128 }, key, dek);
    var meta = { format: META_FORMAT, version: VERSION, state: 'enabled', iterations: ITERATIONS,
      salt: b64(salt), wrapIv: b64(iv), wrappedDek: b64(new Uint8Array(wrapped)) };
    if (existingMeta && validBiometric(existingMeta.biometric)) meta.biometric = existingMeta.biometric;
    return meta;
  }

  function b64url(bytes) { return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(v) {
    if (typeof v !== 'string' || !/^[A-Za-z0-9_-]+$/.test(v)) throw new Error('invalid-base64url');
    var s = v.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return unb64(s);
  }
  function validBiometric(b) {
    if (!b || b.version !== 1) return false;
    try {
      return unb64url(b.credentialId).length >= 16 && unb64(b.prfSalt).length === 32 &&
        unb64(b.wrapIv).length === 12 && unb64(b.wrappedDek).length === 48;
    } catch (e) { return false; }
  }
  function hasBiometric(meta) { return !!meta && validBiometric(meta.biometric); }
  async function prfKey(prfOutput, usage) {
    var c = cryptoApi();
    var material = await c.subtle.importKey('raw', prfOutput, 'HKDF', false, ['deriveKey']);
    return c.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc('daftar-biometric-v1'),
      info: enc(META_FORMAT + '|biometric|v1') }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
  }
  function biometricAad() { return enc(META_FORMAT + '|biometric|v' + VERSION); }
  function credentialsApi(options) {
    options = options || {};
    if (options.credentials) return options.credentials;
    if (root.isSecureContext === false) throw new Error('biometric-unsupported');
    var nav = root.navigator;
    if (!nav || !nav.credentials || typeof nav.credentials.create !== 'function' ||
        typeof nav.credentials.get !== 'function' || typeof root.PublicKeyCredential !== 'function')
      throw new Error('biometric-unsupported');
    return nav.credentials;
  }
  function prfResult(credential) {
    try {
      var ext = credential && credential.getClientExtensionResults && credential.getClientExtensionResults();
      var first = ext && ext.prf && ext.prf.results && ext.prf.results.first;
      if (!first) return null;
      var bytes = new Uint8Array(first);
      return bytes.length === 32 ? bytes : null;
    } catch (e) { return null; }
  }
  async function getPrf(credentials, credentialId, salt, rpId) {
    var assertion = await credentials.get({ publicKey: {
      challenge: cryptoApi().getRandomValues(new Uint8Array(32)),
      rpId: rpId, timeout: 120000, userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id: credentialId, transports: ['internal'] }],
      extensions: { prf: { eval: { first: salt } } }
    } });
    var out = prfResult(assertion);
    if (!out) throw new Error('biometric-unsupported');
    return out;
  }
  /* Enroll while unlocked: PRF output wraps the same DEK; password wrap untouched. */
  async function enrollBiometric(meta, dek, options) {
    options = options || {};
    if (!validMeta(meta) || !dek || dek.length !== 32) throw new Error('lock-meta-invalid');
    var credentials = credentialsApi(options);
    var rpId = options.rpId || (root.location && root.location.hostname);
    if (!rpId) throw new Error('biometric-unsupported');
    if (!options.credentials && root.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
      var available = await root.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!available) throw new Error('biometric-unsupported');
    }
    var salt = cryptoApi().getRandomValues(new Uint8Array(32));
    var credential = await credentials.create({ publicKey: {
      challenge: cryptoApi().getRandomValues(new Uint8Array(32)),
      rp: { id: rpId, name: 'Daftar' },
      user: { id: cryptoApi().getRandomValues(new Uint8Array(16)), name: 'daftar-local', displayName: 'Daftar' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      timeout: 120000, attestation: 'none',
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      extensions: { prf: { eval: { first: salt } } }
    } });
    if (!credential || !credential.rawId) throw new Error('biometric-unsupported');
    var credentialId = new Uint8Array(credential.rawId);
    var prf = prfResult(credential);
    if (!prf) prf = await getPrf(credentials, credentialId, salt, rpId);
    var c = cryptoApi();
    var iv = c.getRandomValues(new Uint8Array(12));
    var wrapped = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: biometricAad(), tagLength: 128 },
      await prfKey(prf, 'encrypt'), dek);
    prf.fill(0);
    var next = Object.assign({}, meta);
    next.biometric = { version: 1, credentialId: b64url(credentialId), prfSalt: b64(salt),
      wrapIv: b64(iv), wrappedDek: b64(new Uint8Array(wrapped)) };
    if (!validMeta(next)) throw new Error('biometric-unsupported');
    return next;
  }
  async function unlockBiometric(meta, options) {
    options = options || {};
    if (!validMeta(meta) || !hasBiometric(meta)) throw new Error('biometric-not-enrolled');
    var credentials = credentialsApi(options);
    var rpId = options.rpId || (root.location && root.location.hostname);
    if (!rpId) throw new Error('biometric-unsupported');
    var b = meta.biometric;
    var prf = await getPrf(credentials, unb64url(b.credentialId), unb64(b.prfSalt), rpId);
    try {
      var dek = await cryptoApi().subtle.decrypt(
        { name: 'AES-GCM', iv: unb64(b.wrapIv), additionalData: biometricAad(), tagLength: 128 },
        await prfKey(prf, 'decrypt'), unb64(b.wrappedDek));
      var bytes = new Uint8Array(dek);
      if (bytes.length !== 32) throw new Error('bad-dek');
      return bytes;
    } catch (e) { throw new Error('biometric-unlock-failed'); }
    finally { prf.fill(0); }
  }
  function removeBiometric(meta) {
    var next = Object.assign({}, meta); delete next.biometric; return next;
  }
  function validMeta(m) {
    return !!m && m.format === META_FORMAT && m.version === VERSION &&
      Number.isInteger(m.iterations) && m.iterations >= 100000 && m.iterations <= 2000000 &&
      typeof m.salt === 'string' && typeof m.wrapIv === 'string' && typeof m.wrappedDek === 'string' &&
      (m.biometric === undefined || validBiometric(m.biometric));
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
    wrapDek: wrapDek, unlock: unlock, hasBiometric: hasBiometric,
    enrollBiometric: enrollBiometric, unlockBiometric: unlockBiometric, removeBiometric: removeBiometric, encryptData: encryptData, decryptData: decryptData,
    isLockedData: isLockedData, encryptAttachment: encryptAttachment,
    decryptAttachment: decryptAttachment, createVault: createVault };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarAppLock = api;
})(typeof window !== 'undefined' ? window : globalThis);
