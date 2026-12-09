/* نسخه جدید را در هر انتشار افزایش دهید. */
var VERSION = 'v78';
var CACHE = 'daftar-' + VERSION;
var FILES = ['./', './index.html', './js/search-engine.js', './js/global-search.js', './js/conflict-check.js', './js/ics-export.js', './js/ui-polish.js', './js/date-utils.js', './js/case-store.js', './js/case-repository.js', './js/party-repository.js', './js/session-repository.js', './js/document-repository.js', './js/document-file-store.js', './js/note-repository.js', './js/deadline-repository.js', './js/financial-repository.js', './js/calculation-repository.js', './js/case-item-repository.js', './js/backup-payload.js', './js/backup-manager.js', './js/backup-crypto.js', './js/drive-backup-adapter.js', './js/google-drive-auth.js', './js/google-drive-client.js', './js/google-drive-config.js', './js/legal-calculations.js', './js/labor-calculations.js',
    './js/social-insurance-calculations.js', './js/service-award-calculations.js', './js/storage-driver.js', './js/indexeddb-driver.js', './js/storage-migration.js', './manifest.webmanifest', './manifest.webmanifest?v=4', './assets/logo-splash.svg?v=4', './assets/app-icon.svg?v=4', './assets/app-icon-maskable.svg?v=4'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(FILES.map(function (url) {
      return fetch(url, { cache: 'no-cache' }).then(function (response) {
        if (!response.ok) throw new Error('Cache install failed: ' + url + ' (' + response.status + ')');
        return cache.put(url, response);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    var appKeys = keys.filter(function (k) { return /^daftar-v\d+$/.test(k); }).sort();
    var keep = appKeys.slice(-2).concat(CACHE);
    return Promise.all(appKeys.filter(function (k) { return keep.indexOf(k) < 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  var isNavigation = e.request.mode === 'navigate';
  e.respondWith((async function () {
    var cache = await caches.open(CACHE);
    var cached = await cache.match(e.request);
    try {
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 8000);
      var response;
      try { response = await fetch(e.request, { signal: controller.signal }); }
      finally { clearTimeout(timer); }
      if (response && response.ok) {
        var copy = response.clone();
        e.waitUntil(cache.put(e.request, copy).catch(function () {}));
      }
      if (response && response.ok) return response;
      if (cached) return cached;
      if (isNavigation) return (await cache.match('./index.html')) || response;
      return response;
    } catch (err) {
      if (cached) return cached;
      if (isNavigation) return cache.match('./index.html');
      throw err;
    }
  })());
});
