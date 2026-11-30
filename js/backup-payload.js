/* Versioned backup payloads including binary case attachments.
 * Legacy backups without attachments remain valid and restore as zero attachments.
 */
(function (root) {
  'use strict';
  var FORMAT = 'daftar-backup-payload';
  var VERSION = 2;
  var MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 32 * 1024 * 1024;
  var MAX_FILES = 5000;
  var TYPES = [
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'text/plain', 'text/rtf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];
  function fail(code) { throw new Error(code); }
  function validCaseData(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value) &&
      Array.isArray(value.cases) && value.cases.length <= 10000 &&
      value.cases.every(function (c) {
        return c && typeof c === 'object' && !Array.isArray(c) &&
          typeof c.id === 'string' && c.id.length > 0 &&
          (!c.parties || Array.isArray(c.parties)) &&
          (!c.sessions || Array.isArray(c.sessions)) &&
          (!c.deadlines || Array.isArray(c.deadlines)) &&
          (!c.notes || Array.isArray(c.notes));
      });
  }
  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + 0x8000, bytes.length)));
    }
    if (typeof btoa === 'function') return btoa(binary);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    fail('backup-base64-unavailable');
  }
  function base64ToBytes(value) {
    if (typeof value !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) fail('backup-invalid-attachment-data');
    var binary = typeof atob === 'function' ? atob(value) :
      (typeof Buffer !== 'undefined' ? Buffer.from(value, 'base64').toString('binary') : null);
    if (binary === null) fail('backup-base64-unavailable');
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    if (bytesToBase64(bytes) !== value) fail('backup-invalid-attachment-data');
    return bytes;
  }
  function blobBytes(blob) {
    if (blob && typeof blob.arrayBuffer === 'function') return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    if (typeof FileReader === 'undefined') return Promise.reject(new Error('backup-file-read-unavailable'));
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(new Uint8Array(reader.result)); };
      reader.onerror = function () { reject(new Error('backup-file-read-failed')); };
      reader.readAsArrayBuffer(blob);
    });
  }
  function validatePayload(value) {
    if (!validCaseData(value)) return false;
    if (value.backupFormat === undefined) return !Array.isArray(value.attachments) || value.attachments.length === 0;
    if (value.backupFormat !== FORMAT || value.backupVersion !== VERSION ||
        !Array.isArray(value.attachments) || value.attachments.length > MAX_FILES) return false;
    var ids = Object.create(null), cases = Object.create(null), total = 0;
    value.cases.forEach(function (c) { cases[c.id] = true; });
    return value.attachments.every(function (a) {
      if (!a || typeof a !== 'object' || Array.isArray(a) ||
          typeof a.id !== 'string' || !/^[A-Za-z0-9._:-]{1,160}$/.test(a.id) || ids[a.id] ||
          typeof a.caseId !== 'string' || !cases[a.caseId] ||
          typeof a.name !== 'string' || !a.name.trim() || a.name.length > 240 ||
          (a.title !== undefined && (typeof a.title !== 'string' || a.title.length > 160)) ||
          typeof a.type !== 'string' || TYPES.indexOf(a.type) < 0 ||
          (a.documentKind !== undefined && (typeof a.documentKind !== 'string' || a.documentKind.length > 80)) ||
          !Number.isSafeInteger(a.size) || a.size < 1 || a.size > MAX_ATTACHMENT_BYTES ||
          !Number.isFinite(a.createdAt) || typeof a.data !== 'string') return false;
      ids[a.id] = true;
      total += a.size;
      if (total > MAX_TOTAL_BYTES) return false;
      try { return base64ToBytes(a.data).byteLength === a.size; } catch (e) { return false; }
    });
  }
  async function create(database, attachmentStore) {
    if (!validCaseData(database)) fail('invalid-backup-payload');
    if (!attachmentStore || typeof attachmentStore.listByCase !== 'function' || typeof attachmentStore.get !== 'function') {
      fail('backup-attachment-store-required');
    }
    var attachments = [], total = 0;
    for (var i = 0; i < database.cases.length; i++) {
      var listed = await attachmentStore.listByCase(database.cases[i].id);
      for (var j = 0; j < listed.length; j++) {
        if (attachments.length >= MAX_FILES) fail('backup-attachment-count-limit');
        var record = await attachmentStore.get(listed[j].id);
        if (!record || record.caseId !== database.cases[i].id || !record.blob) fail('backup-attachment-missing');
        if (record.size > MAX_ATTACHMENT_BYTES || TYPES.indexOf(record.type) < 0) fail('backup-attachment-invalid');
        total += record.size;
        if (total > MAX_TOTAL_BYTES) fail('backup-attachments-too-large');
        var bytes = await blobBytes(record.blob);
        if (bytes.byteLength !== record.size) fail('backup-attachment-size-mismatch');
        attachments.push({
          id: record.id, caseId: record.caseId, name: record.name, title: record.title || '',
          type: record.type, size: record.size, createdAt: record.createdAt,
          documentKind: typeof record.documentKind === 'string' ? record.documentKind.slice(0, 80) : '',
          data: bytesToBase64(bytes)
        });
      }
    }
    var payload = JSON.parse(JSON.stringify(database));
    payload.backupFormat = FORMAT;
    payload.backupVersion = VERSION;
    payload.attachments = attachments;
    if (!validatePayload(payload)) fail('backup-payload-validation-failed');
    return payload;
  }
  function decode(value) {
    if (!validatePayload(value)) fail('invalid-backup-payload');
    var database = JSON.parse(JSON.stringify(value));
    var attachments = (value.attachments || []).map(function (a) {
      var bytes = base64ToBytes(a.data);
      return {
        id: a.id, caseId: a.caseId, name: a.name, title: a.title || '', type: a.type,
        size: a.size, createdAt: a.createdAt, documentKind: a.documentKind || '',
        blob: new Blob([bytes], { type: a.type })
      };
    });
    delete database.backupFormat;
    delete database.backupVersion;
    delete database.attachments;
    return { database: database, attachments: attachments };
  }
  var api = {
    FORMAT: FORMAT, VERSION: VERSION,
    limits: { maxAttachmentBytes: MAX_ATTACHMENT_BYTES, maxTotalBytes: MAX_TOTAL_BYTES, maxFiles: MAX_FILES },
    validCaseData: validCaseData, validatePayload: validatePayload,
    create: create, decode: decode
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarBackupPayload = api;
})(typeof window !== 'undefined' ? window : globalThis);
