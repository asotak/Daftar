/* Explicit one-way Google Drive backup transport boundary.
 * OAuth, Picker and HTTP are injected by the host; this module never performs
 * network requests or persists tokens. Only authenticated encrypted envelopes
 * are accepted for upload/download.
 */
(function (root) {
  'use strict';

  var ENVELOPE_FORMAT = 'daftar-encrypted-backup';
  var ENVELOPE_VERSION = 1;
  var FOLDER_MIME = 'application/vnd.google-apps.folder';
  var BACKUP_MIME = 'application/vnd.daftar.encrypted-backup+json';

  function parseFolderReference(input) {
    if (typeof input !== 'string' || !input.trim()) throw new Error('folder-reference-required');
    var value = input.trim();
    if (/^[A-Za-z0-9_-]{10,200}$/.test(value)) return value;
    var url;
    try { url = new URL(value); } catch (error) { throw new Error('invalid-folder-reference'); }
    if (url.protocol !== 'https:' || !['drive.google.com', 'www.drive.google.com'].includes(url.hostname)) {
      throw new Error('invalid-folder-reference');
    }
    var match = url.pathname.match(/^\/drive\/folders\/([A-Za-z0-9_-]{10,200})\/?$/);
    if (!match && url.pathname === '/open') {
      var id = url.searchParams.get('id');
      if (id && /^[A-Za-z0-9_-]{10,200}$/.test(id)) match = [value, id];
    }
    if (!match) throw new Error('invalid-folder-reference');
    return match[1];
  }

  function validateEnvelope(text) {
    if (typeof text !== 'string' || !text || text.length > 75 * 1024 * 1024) {
      throw new Error('invalid-encrypted-backup');
    }
    var value;
    try { value = JSON.parse(text); } catch (error) { throw new Error('invalid-encrypted-backup'); }
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        value.format !== ENVELOPE_FORMAT || value.version !== ENVELOPE_VERSION ||
        value.kdf !== 'PBKDF2-SHA-256' || value.cipher !== 'AES-256-GCM' ||
        !Number.isInteger(value.iterations) || value.iterations < 100000 || value.iterations > 2000000 ||
        typeof value.salt !== 'string' || typeof value.iv !== 'string' || typeof value.ciphertext !== 'string') {
      throw new Error('invalid-encrypted-backup');
    }
    return value;
  }

  function create(options) {
    options = options || {};
    var drive = options.drive;
    if (!drive || ['getFolder', 'createFile', 'getFile'].some(function (name) {
      return typeof drive[name] !== 'function';
    })) throw new Error('drive-transport-required');

    return {
      parseFolderReference: parseFolderReference,
      uploadEncryptedBackup: async function (folderReference, encryptedText, fileName) {
        var folderId = parseFolderReference(folderReference);
        validateEnvelope(encryptedText);
        var folder = await drive.getFolder(folderId);
        if (!folder || folder.mimeType !== FOLDER_MIME) throw new Error('drive-folder-not-found');
        if (!folder.capabilities || folder.capabilities.canAddChildren !== true) {
          throw new Error('drive-folder-not-writable');
        }
        var name = typeof fileName === 'string' && /^Daftar-backup-[A-Za-z0-9._-]{1,80}\.json$/.test(fileName)
          ? fileName : 'Daftar-backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
        var created = await drive.createFile({
          name: name,
          mimeType: BACKUP_MIME,
          parents: [folderId],
          content: encryptedText
        });
        if (!created || typeof created.id !== 'string' || !created.id) {
          throw new Error('drive-upload-unverified');
        }
        return { id: created.id, name: created.name || name, folderId: folderId };
      },
      downloadEncryptedBackup: async function (fileId) {
        if (typeof fileId !== 'string' || !/^[A-Za-z0-9_-]{10,200}$/.test(fileId)) {
          throw new Error('invalid-drive-file-id');
        }
        var file = await drive.getFile(fileId);
        if (!file || file.mimeType !== BACKUP_MIME || typeof file.content !== 'string') {
          throw new Error('drive-backup-not-found');
        }
        validateEnvelope(file.content);
        return { id: file.id || fileId, name: file.name || 'Daftar encrypted backup', encryptedText: file.content };
      }
    };
  }

  var api = {
    BACKUP_MIME: BACKUP_MIME,
    parseFolderReference: parseFolderReference,
    validateEnvelope: validateEnvelope,
    create: create
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarDriveBackupAdapter = api;
})(typeof window !== 'undefined' ? window : globalThis);
