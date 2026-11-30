/* Google Drive v3 client for Daftar's private appDataFolder.
 * Requires an in-memory token provider. Only encrypted Daftar envelopes pass.
 */
(function (root) {
  'use strict';
  var API = 'https://www.googleapis.com/drive/v3';
  var UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
  var MIME = 'application/vnd.daftar.encrypted-backup+json';
  var PREFIX = 'Daftar-backup-';
  function create(options) {
    options = options || {};
    if (typeof options.getAccessToken !== 'function') throw new Error('drive-token-provider-required');
    var fetcher = options.fetch || root.fetch;
    if (typeof fetcher !== 'function') throw new Error('drive-fetch-unavailable');
    var validate = options.validateEnvelope;
    if (typeof validate !== 'function') throw new Error('drive-envelope-validator-required');

    async function request(url, init) {
      var token = options.getAccessToken();
      var headers = Object.assign({}, init && init.headers || {}, { Authorization: 'Bearer ' + token });
      var response;
      try {
        response = await fetcher(url, Object.assign({}, init || {}, { headers: headers }));
      } catch (networkError) {
        var detail = networkError && typeof networkError.message === 'string'
          ? networkError.message.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) : '';
        throw new Error('google-drive-network-error' + (detail ? '|' + detail : ''));
      }
      if (!response || !response.ok) {
        var status = response && response.status;
        var reason = '';
        var apiMessage = '';
        if (response && typeof response.text === 'function') {
          try {
            var bodyText = await response.text();
            var payload = JSON.parse(bodyText);
            var apiError = payload && payload.error;
            var apiReason = apiError && Array.isArray(apiError.errors) && apiError.errors[0] && apiError.errors[0].reason;
            if (typeof apiReason === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(apiReason)) reason = apiReason;
            apiMessage = apiError && typeof apiError.message === 'string' ? apiError.message : '';
            apiMessage = apiMessage.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
          } catch (ignored) {}
        } else if (response && typeof response.json === 'function') {
          try {
            var fallbackPayload = await response.json();
            var fallbackError = fallbackPayload && fallbackPayload.error;
            var fallbackReason = fallbackError && Array.isArray(fallbackError.errors) && fallbackError.errors[0] && fallbackError.errors[0].reason;
            if (typeof fallbackReason === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(fallbackReason)) reason = fallbackReason;
            apiMessage = fallbackError && typeof fallbackError.message === 'string' ? fallbackError.message : '';
            apiMessage = apiMessage.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
          } catch (ignored) {}
        }
        if (status === 401) throw new Error('google-token-expired-reauthorize');
        throw new Error('google-drive-request-failed-' + (status || 'unknown') + (reason ? '-' + reason : '') + (apiMessage ? '|' + apiMessage : ''));
      }
      return response;
    }
    async function listBackups() {
      var q = "name contains '" + PREFIX + "' and trashed = false";
      var url = API + '/files?spaces=appDataFolder&q=' + encodeURIComponent(q) +
        '&pageSize=100&orderBy=createdTime%20desc&fields=' +
        encodeURIComponent('files(id,name,mimeType,size,createdTime,modifiedTime,appProperties),nextPageToken');
      var response = await request(url);
      var data = await response.json();
      return (data.files || []).filter(function (file) {
        return file.mimeType === MIME && file.appProperties && file.appProperties.daftarBackup === '1';
      });
    }
    async function createBackup(encryptedText, fileName) {
      validate(encryptedText);
      var safeName = typeof fileName === 'string' && /^Daftar-backup-[A-Za-z0-9._-]{1,80}\.json$/.test(fileName)
        ? fileName : PREFIX + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
      var boundary = 'daftar_' + Math.random().toString(36).slice(2);
      var metadata = { name: safeName, mimeType: MIME, parents: ['appDataFolder'], appProperties: { daftarBackup: '1', format: '1' } };
      // Match Google's documented multipart framing exactly. The final delimiter
      // is preceded by CRLF and is not followed by an extra line ending.
      var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
        JSON.stringify(metadata) + '\r\n--' + boundary + '\r\nContent-Type: ' + MIME +
        '\r\n\r\n' + encryptedText + '\r\n--' + boundary + '--';
      var response = await request(UPLOAD_API + '/files?uploadType=multipart&fields=' +
        encodeURIComponent('id,name,mimeType,createdTime,modifiedTime'), {
          method: 'POST',
          headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
          body: body
        });
      var file = await response.json();
      if (!file || typeof file.id !== 'string' || file.mimeType !== MIME) throw new Error('google-drive-upload-unverified');
      return file;
    }
    async function getBackup(fileId) {
      if (typeof fileId !== 'string' || !/^[A-Za-z0-9_-]{10,200}$/.test(fileId)) throw new Error('invalid-drive-file-id');
      var metaResponse = await request(API + '/files/' + encodeURIComponent(fileId) + '?fields=' +
        encodeURIComponent('id,name,mimeType,appProperties,trashed,parents'));
      var meta = await metaResponse.json();
      if (!meta || meta.mimeType !== MIME || meta.trashed ||
          !meta.appProperties || meta.appProperties.daftarBackup !== '1' ||
          !Array.isArray(meta.parents) || meta.parents.indexOf('appDataFolder') < 0 ||
          typeof meta.name !== 'string' || meta.name.indexOf(PREFIX) !== 0) throw new Error('google-drive-backup-not-found');
      var contentResponse = await request(API + '/files/' + encodeURIComponent(fileId) + '?alt=media');
      var encryptedText = await contentResponse.text();
      validate(encryptedText);
      return { id: meta.id, name: meta.name, mimeType: meta.mimeType, encryptedText: encryptedText };
    }
    return { listBackups: listBackups, createBackup: createBackup, getBackup: getBackup };
  }
  var api = { MIME: MIME, PREFIX: PREFIX, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarGoogleDriveClient = api;
})(typeof window !== 'undefined' ? window : globalThis);
