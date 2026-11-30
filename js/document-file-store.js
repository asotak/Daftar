/* Binary attachment store for Daftar.
 * Uses a dedicated IndexedDB database; never serializes file bytes into localStorage.
 * Optional adapter injection keeps the contract testable without browser globals.
 */
(function (root) {
  'use strict';

  var DB_NAME = 'daftar-attachments';
  var DB_VERSION = 1;
  var STORE_NAME = 'attachments';
  var MAX_FILE_BYTES = 20 * 1024 * 1024;
  var MAX_CASE_FILES = 500;
  var MAX_TOTAL_FILES = 5000;
  var MAX_TOTAL_BYTES = 32 * 1024 * 1024;
  var ALLOWED_TYPES = [
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'text/plain', 'text/rtf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];

  function fail(code) { throw new Error(code); }
  function validId(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 160 &&
      /^[A-Za-z0-9._:-]+$/.test(value);
  }
  function safeName(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 240) fail('attachment-invalid-name');
    return value.trim().split('/').join('_').split('\\').join('_').replace(/[\x00-\x1f\x7f]/g, '_');
  }
  function safeTitle(value) {
    if (value == null) return '';
    if (typeof value !== 'string' || value.length > 160) fail('attachment-invalid-title');
    return value.trim();
  }
  function normalizeFile(file) {
    if (!file || typeof file.size !== 'number' || typeof file.type !== 'string') fail('attachment-invalid-file');
    if (!Number.isFinite(file.size) || file.size < 1 || file.size > MAX_FILE_BYTES) fail('attachment-file-size-limit');
    var type = file.type.toLowerCase();
    if (ALLOWED_TYPES.indexOf(type) < 0) fail('attachment-file-type-not-allowed');
    if (typeof Blob === 'undefined' || !(file instanceof Blob)) fail('attachment-blob-unavailable');
    return { name: safeName(file.name || 'document'), type: type, size: file.size };
  }

  function create(options) {
    options = options || {};
    var factory = options.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null);
    var adapter = options.adapter || null;
    var dbName = options.dbName || DB_NAME;
    var opening = null;

    function open() {
      if (adapter) return Promise.resolve(null);
      if (!factory) return Promise.reject(new Error('attachment-indexeddb-unavailable'));
      if (opening) return opening;
      opening = new Promise(function (resolve, reject) {
        var request;
        try { request = factory.open(dbName, DB_VERSION); }
        catch (error) { reject(error); return; }
        request.onupgradeneeded = function () {
          var db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            var store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('caseId', 'caseId', { unique: false });
          }
        };
        request.onsuccess = function () {
          var db = request.result;
          db.onversionchange = function () { db.close(); opening = null; };
          resolve(db);
        };
        request.onerror = function () { opening = null; reject(request.error || new Error('attachment-db-open-failed')); };
        request.onblocked = function () { opening = null; reject(new Error('attachment-db-open-blocked')); };
      }).catch(function (error) { opening = null; throw error; });
      return opening;
    }

    function run(mode, action) {
      return open().then(function (db) {
        if (adapter) return action(null, adapter);
        return new Promise(function (resolve, reject) {
          var tx, req, value, settled = false;
          try {
            tx = db.transaction(STORE_NAME, mode);
            req = action(tx.objectStore(STORE_NAME), null);
          } catch (error) { reject(error); return; }
          if (req && typeof req === 'object') {
            req.onsuccess = function () { value = req.result; };
            req.onerror = function () { if (!settled) { settled = true; reject(req.error || new Error('attachment-db-request-failed')); } };
          }
          tx.oncomplete = function () { if (!settled) { settled = true; resolve(value); } };
          tx.onerror = tx.onabort = function () { if (!settled) { settled = true; reject(tx.error || new Error('attachment-db-transaction-failed')); } };
        });
      });
    }

    function list(caseId) {
      if (!validId(caseId)) return Promise.reject(new Error('attachment-invalid-case-id'));
      return run('readonly', function (store, memory) {
        if (adapter) return memory.listByCase(caseId);
        return store.index('caseId').getAll(caseId);
      }).then(function (records) {
        return (records || []).map(function (record) {
          return {
            id: record.id, caseId: record.caseId, name: record.name, title: record.title || '',
            type: record.type, size: record.size, createdAt: record.createdAt,
            documentKind: record.documentKind || ''
          };
        }).sort(function (a, b) { return a.createdAt - b.createdAt; });
      });
    }

    function listAll() {
      return run('readonly', function (store, memory) {
        if (adapter) return memory.listAll();
        return store.getAll();
      }).then(function (records) {
        return (records || []).map(function (record) {
          return {
            id: record.id, caseId: record.caseId, name: record.name, title: record.title || '',
            type: record.type, size: record.size, createdAt: record.createdAt,
            blob: record.blob, documentKind: record.documentKind || ''
          };
        });
      });
    }
    function replaceAll(records) {
      if (!Array.isArray(records) || records.length > 5000) return Promise.reject(new Error('attachment-restore-invalid-list'));
      var ids = Object.create(null), perCase = Object.create(null);
      try {
        records.forEach(function (record) {
          if (!record || !validId(record.id) || !validId(record.caseId) || ids[record.id] ||
              typeof record.name !== 'string' || !record.name.trim() || record.name.length > 240 ||
              (record.title !== undefined && (typeof record.title !== 'string' || record.title.length > 160)) ||
              ALLOWED_TYPES.indexOf(record.type) < 0 ||
              !Number.isSafeInteger(record.size) || record.size < 1 || record.size > MAX_FILE_BYTES ||
              !Number.isFinite(record.createdAt) || typeof Blob === 'undefined' ||
              !(record.blob instanceof Blob) || record.blob.size !== record.size ||
              record.blob.type !== record.type) fail('attachment-restore-invalid-record');
          ids[record.id] = true;
          perCase[record.caseId] = (perCase[record.caseId] || 0) + 1;
          if (perCase[record.caseId] > MAX_CASE_FILES) fail('attachment-case-count-limit');
        });
      } catch (error) { return Promise.reject(error); }
      return run('readwrite', function (store, memory) {
        if (adapter) return memory.replaceAll(records);
        store.clear();
        records.forEach(function (record) {
          store.put({
            id: record.id, caseId: record.caseId, name: safeName(record.name), title: safeTitle(record.title),
            type: record.type, size: record.size, createdAt: record.createdAt,
            blob: record.blob, documentKind: typeof record.documentKind === 'string' ? record.documentKind.slice(0, 80) : ''
          });
        });
        return null;
      }).then(function () { return true; });
    }

    return {
      add: function (caseId, file, metadata) {
        if (!validId(caseId)) return Promise.reject(new Error('attachment-invalid-case-id'));
        var info;
        try { info = normalizeFile(file); } catch (error) { return Promise.reject(error); }
        metadata = metadata || {};
        var id = metadata.id || ('att-' + Date.now().toString(36) + '-' +
          Math.random().toString(36).slice(2, 10));
        if (!validId(id)) return Promise.reject(new Error('attachment-invalid-id'));
        return Promise.all([list(caseId), listAll()]).then(function (groups) {
          var items = groups[0], all = groups[1];
          if (items.length >= MAX_CASE_FILES) fail('attachment-case-count-limit');
          if (all.length >= MAX_TOTAL_FILES) fail('attachment-total-count-limit');
          var totalBytes = all.reduce(function (sum, record) { return sum + record.size; }, 0);
          if (totalBytes + info.size > MAX_TOTAL_BYTES) fail('attachment-total-size-limit');
          var record = {
            id: id, caseId: caseId, name: info.name, title: safeTitle(metadata.title), type: info.type,
            size: info.size, createdAt: Date.now(), blob: file,
            documentKind: typeof metadata.documentKind === 'string' ? metadata.documentKind.slice(0, 80) : ''
          };
          return run('readwrite', function (store, memory) {
            if (adapter) return memory.add(record);
            return store.add(record);
          }).then(function () {
            return {
              id: record.id, caseId: record.caseId, name: record.name, title: record.title,
              type: record.type, size: record.size, createdAt: record.createdAt
            };
          });
        });
      },
      get: function (id) {
        if (!validId(id)) return Promise.reject(new Error('attachment-invalid-id'));
        return run('readonly', function (store, memory) {
          if (adapter) return memory.get(id);
          return store.get(id);
        }).then(function (record) {
          if (!record) return null;
          return {
            id: record.id, caseId: record.caseId, name: record.name, title: record.title || '',
            type: record.type, size: record.size, createdAt: record.createdAt,
            blob: record.blob, documentKind: record.documentKind || ''
          };
        });
      },
      listByCase: list,
      listAll: listAll,
      updateTitle: function (id, caseId, title) {
        if (!validId(id) || !validId(caseId)) return Promise.reject(new Error('attachment-invalid-id'));
        var clean;
        try { clean = safeTitle(title); } catch (error) { return Promise.reject(error); }
        return this.get(id).then(function (record) {
          if (!record || record.caseId !== caseId) return false;
          record.title = clean;
          return run('readwrite', function (store, memory) {
            if (adapter) {
              var records = memory.listAll();
              records = records.map(function (item) { return item.id === id ? record : item; });
              return memory.replaceAll(records);
            }
            return store.put(record);
          }).then(function () { return true; });
        });
      },
      replaceAll: replaceAll,
      remove: function (id, caseId) {
        if (!validId(id) || !validId(caseId)) return Promise.reject(new Error('attachment-invalid-id'));
        return this.get(id).then(function (record) {
          if (!record || record.caseId !== caseId) return false;
          return run('readwrite', function (store, memory) {
            if (adapter) return memory.remove(id);
            return store.delete(id);
          }).then(function () { return true; });
        });
      },
      close: function () {
        if (!opening) return Promise.resolve();
        return opening.then(function (db) { if (db) db.close(); opening = null; });
      }
    };
  }

  var api = {
    create: create,
    limits: { maxFileBytes: MAX_FILE_BYTES, maxCaseFiles: MAX_CASE_FILES, maxTotalFiles: MAX_TOTAL_FILES, maxTotalBytes: MAX_TOTAL_BYTES },
    allowedTypes: ALLOWED_TYPES.slice()
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarDocumentFileStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
