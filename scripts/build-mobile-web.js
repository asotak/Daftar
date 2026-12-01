const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'mobile', 'www');

const files = [
  'index.html',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

function copyFile(relative) {
  const source = path.join(root, relative);
  const target = path.join(output, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

function prepareHtml(source) {
  // Native Android bundle should not register the web/PWA service worker.
  return source
    .replace(/<link\\s+rel=["']manifest["'][^>]*>/i, '')
    .replace(/<script>if\\s*\\(\\s*['"]serviceWorker['"]\\s+in\\s+navigator\\s*\\)[\\s\\S]*?register\\(['"]sw\\.js['"]\\)[\\s\\S]*?<\\/script>/i, '');
}

function build() {
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });
  files.forEach(copyFile);
  const jsSource = path.join(root, 'js');
  fs.cpSync(jsSource, path.join(output, 'js'), { recursive: true });
  const htmlPath = path.join(output, 'index.html');
  fs.writeFileSync(htmlPath, prepareHtml(fs.readFileSync(htmlPath, 'utf8')));
  console.log('Prepared Capacitor web assets at mobile/www');
}

if (require.main === module) build();

module.exports = { build, prepareHtml, output };
