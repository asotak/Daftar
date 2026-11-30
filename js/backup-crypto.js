/* Client-side encrypted backup envelope for Daftar.
 * PBKDF2-SHA-256 -> AES-256-GCM. No network, storage, or UI side effects.
 */
(function (root) {
  'use strict';

  var FORMAT = 'daftar-encrypted-backup';
  var VERSION = 1;
  var DEFAULT_ITERATIONS = 310000;
  var MIN_ITERATIONS = 100000;
  var MAX_ITERATIONS = 2000000;
  var MAX_PLAINTEXT_BYTES = 50 * 1024 * 1024;

  function cryptoApi() {
    var c = root.crypto;
    if (c && c.subtle && typeof c.getRandomValues === 'function') return c;
    if (typeof require === 'function') {
      try {
        var nodeCrypto = require('node:crypto').webcrypto;
        if (nodeCrypto && nodeCrypto.subtle) return nodeCrypto;
      } catch (ignored) {}
    }
    throw new Error('webcrypto-unavailable');
  }

  function encoder() {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder();
    throw new Error('text-encoder-unavailable');
  }

  function decoder() {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8', { fatal: true });
    throw new Error('text-decoder-unavailable');
  }

  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + 0x8000, bytes.length)));
    }
    if (typeof btoa === 'function') return btoa(binary);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    throw new Error('base64-encoder-unavailable');
  }

  function base64ToBytes(value) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) {
      throw new Error('invalid-base64');
    }
    var binary;
    if (typeof atob === 'function') binary = atob(value);
    else if (typeof Buffer !== 'undefined') binary = Buffer.from(value, 'base64').toString('binary');
    else throw new Error('base64-decoder-unavailable');
    var out = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    if (bytesToBase64(out) !== value) throw new Error('invalid-base64');
    return out;
  }

  function validateBackup(value) {
    if (root.DaftarBackupPayload) return root.DaftarBackupPayload.validatePayload(value);
    if (typeof require === 'function') {
      try { return require('./backup-payload').validatePayload(value); } catch (ignored) {}
    }
    return !!value && typeof value === 'object' && !Array.isArray(value) &&
      Array.isArray(value.cases) && value.cases.length <= 10000 &&
      value.cases.every(function (record) {
        return !!record && typeof record === 'object' && !Array.isArray(record) &&
          typeof record.id === 'string' && record.id.length > 0 &&
          (!record.parties || Array.isArray(record.parties)) &&
          (!record.sessions || Array.isArray(record.sessions)) &&
          (!record.deadlines || Array.isArray(record.deadlines)) &&
          (!record.notes || Array.isArray(record.notes));
      });
  }

  function validatePassword(password) {
    if (typeof password !== 'string' || Array.from(password).length < 12) {
      throw new Error('password-too-short');
    }
  }

  function additionalData(iterations) {
    return encoder().encode(FORMAT + '|v' + VERSION + '|PBKDF2-SHA-256|' + iterations + '|AES-256-GCM');
  }

  async function derive(password, salt, iterations, usage) {
    var c = cryptoApi();
    var material = await c.subtle.importKey(
      'raw', encoder().encode(password), 'PBKDF2', false, ['deriveKey']
    );
    return c.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      [usage]
    );
  }

  async function encryptBackup(backup, password, options) {
    validatePassword(password);
    var value = typeof backup === 'string' ? JSON.parse(backup) : backup;
    if (!validateBackup(value)) throw new Error('invalid-backup-payload');
    var plain = encoder().encode(JSON.stringify(value));
    if (plain.length > MAX_PLAINTEXT_BYTES) throw new Error('backup-too-large');

    options = options || {};
    var iterations = options.iterations == null ? DEFAULT_ITERATIONS : options.iterations;
    if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
      throw new Error('invalid-kdf-iterations');
    }

    var c = cryptoApi();
    var salt = c.getRandomValues(new Uint8Array(16));
    var iv = c.getRandomValues(new Uint8Array(12));
    var key = await derive(password, salt, iterations, 'encrypt');
    var encrypted = await c.subtle.encrypt(
      { name: 'AES-GCM', iv: iv, additionalData: additionalData(iterations), tagLength: 128 },
      key,
      plain
    );

    return JSON.stringify({
      format: FORMAT,
      version: VERSION,
      kdf: 'PBKDF2-SHA-256',
      iterations: iterations,
      cipher: 'AES-256-GCM',
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(encrypted))
    });
  }

  async function decryptBackup(envelopeText, password) {
    validatePassword(password);
    if (typeof envelopeText !== 'string' || envelopeText.length > Math.ceil(MAX_PLAINTEXT_BYTES * 1.5)) {
      throw new Error('invalid-encrypted-backup');
    }
    var envelope;
    try { envelope = JSON.parse(envelopeText); }
    catch (error) { throw new Error('invalid-encrypted-backup'); }

    if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
        envelope.format !== FORMAT || envelope.version !== VERSION ||
        envelope.kdf !== 'PBKDF2-SHA-256' || envelope.cipher !== 'AES-256-GCM' ||
        !Number.isInteger(envelope.iterations) ||
        envelope.iterations < MIN_ITERATIONS || envelope.iterations > MAX_ITERATIONS) {
      throw new Error('unsupported-encrypted-backup');
    }

    var salt = base64ToBytes(envelope.salt);
    var iv = base64ToBytes(envelope.iv);
    var ciphertext = base64ToBytes(envelope.ciphertext);
    if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16 ||
        ciphertext.length > MAX_PLAINTEXT_BYTES + 16) {
      throw new Error('invalid-encrypted-backup');
    }

    try {
      var c = cryptoApi();
      var key = await derive(password, salt, envelope.iterations, 'decrypt');
      var plain = await c.subtle.decrypt(
        { name: 'AES-GCM', iv: iv, additionalData: additionalData(envelope.iterations), tagLength: 128 },
        key,
        ciphertext
      );
      if (plain.byteLength > MAX_PLAINTEXT_BYTES) throw new Error('backup-too-large');
      var decoded = decoder().decode(new Uint8Array(plain));
      var backup = JSON.parse(decoded);
      if (!validateBackup(backup)) throw new Error('invalid-backup-payload');
      return backup;
    } catch (error) {
      if (error && error.message === 'invalid-backup-payload') throw error;
      throw new Error('decryption-failed');
    }
  }

  function validateEncryptedBackup(envelopeText) {
    if (typeof envelopeText !== 'string' || envelopeText.length > Math.ceil(MAX_PLAINTEXT_BYTES * 1.5)) return false;
    try {
      var envelope = JSON.parse(envelopeText);
      if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
          envelope.format !== FORMAT || envelope.version !== VERSION ||
          envelope.kdf !== 'PBKDF2-SHA-256' || envelope.cipher !== 'AES-256-GCM' ||
          !Number.isInteger(envelope.iterations) ||
          envelope.iterations < MIN_ITERATIONS || envelope.iterations > MAX_ITERATIONS) return false;
      var salt = base64ToBytes(envelope.salt), iv = base64ToBytes(envelope.iv), ciphertext = base64ToBytes(envelope.ciphertext);
      return salt.length === 16 && iv.length === 12 &&
        ciphertext.length >= 16 && ciphertext.length <= MAX_PLAINTEXT_BYTES + 16;
    } catch (error) { return false; }
  }

  var api = {
    FORMAT: FORMAT,
    VERSION: VERSION,
    DEFAULT_ITERATIONS: DEFAULT_ITERATIONS,
    validateBackup: validateBackup,
    validateEncryptedBackup: validateEncryptedBackup,
    encryptBackup: encryptBackup,
    decryptBackup: decryptBackup
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarBackupCrypto = api;
})(typeof window !== 'undefined' ? window : globalThis);
