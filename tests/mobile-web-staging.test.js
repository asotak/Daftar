const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { build, prepareHtml, output } = require('../scripts/build-mobile-web');

test('mobile staging removes PWA manifest and service worker registration only', () => {
  const source = '<head><link rel="manifest" href="manifest.webmanifest"><script>if(\'serviceWorker\' in navigator){window.addEventListener(\'load\',function(){navigator.serviceWorker.register(\'sw.js\').catch(function(){});});}</script></head>';
  const transformed = prepareHtml(source);
  assert.doesNotMatch(transformed, /rel="manifest"/);
  assert.doesNotMatch(transformed, /serviceWorker\.register/);
  assert.match(transformed, /<head>/);
});

test('mobile staging includes the current web app, legal engines and native bridge', () => {
  build();
  const expected = [
    'index.html', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'assets/logo-splash.svg', 'assets/app-icon.svg', 'assets/app-icon-maskable.svg',
    'js/google-drive-auth.js', 'js/document-file-store.js', 'js/backup-crypto.js', 'js/app-lock.js',
    'js/google-drive-native-plugin.js', 'js/legal-calculations.js',
    'js/labor-calculations.js', 'js/social-insurance-calculations.js',
    'js/service-award-calculations.js'
  ];
  for (const relative of expected) assert.ok(fs.existsSync(path.join(output, relative)), relative);
  const stagedHtml = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
  assert.doesNotMatch(stagedHtml, /manifest\.webmanifest/);
  assert.doesNotMatch(stagedHtml, /serviceWorker\.register/);
  assert.match(stagedHtml, /google-drive-native-plugin\.js/);
  assert.match(stagedHtml, /SAMISA/);
});

test('staged legal calculation engines are byte-for-byte identical to web sources', () => {
  for (const relative of [
    'js/legal-calculations.js', 'js/labor-calculations.js',
    'js/social-insurance-calculations.js', 'js/service-award-calculations.js'
  ]) {
    assert.equal(
      fs.readFileSync(path.join(output, relative), 'utf8'),
      fs.readFileSync(path.join(__dirname, '..', relative), 'utf8'),
      relative
    );
  }
});
