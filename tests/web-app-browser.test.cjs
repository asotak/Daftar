const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8'
};

function startServer() {
  const server = http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
    catch (_) { res.writeHead(400).end(); return; }
    if (pathname === '/') pathname = '/index.html';
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) {
      res.writeHead(403).end(); return;
    }
    fs.readFile(file, (error, data) => {
      if (error) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, {
        'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => {
    resolve({ server, origin: 'http://127.0.0.1:' + server.address().port });
  }));
}

test('main Daftar web app works over HTTP on desktop and mobile', async t => {
  const { server, origin } = await startServer();
  t.after(() => new Promise(resolve => server.close(resolve)));
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());

  async function openApp(viewport) {
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await context.addInitScript(() => {
      if (sessionStorage.getItem('daftar-browser-test-clean') !== '1') {
        localStorage.clear();
        sessionStorage.setItem('daftar-browser-test-clean', '1');
      }
    });
    const page = await context.newPage();
    page.on('dialog', dialog => dialog.accept());
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.stack || error.message));
    await page.route('https://**/*', route => route.abort());
    const response = await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    await page.locator('#app nav.bar').waitFor({ state: 'visible' });
    await page.waitForFunction(async () => Boolean(await navigator.serviceWorker.getRegistration()), null, { timeout: 15000 });
    const manifest = await page.request.get(origin + '/manifest.webmanifest');
    assert.equal(manifest.status(), 200, 'PWA manifest must be served');
    assert.deepEqual(pageErrors, [], 'main app must not throw browser JavaScript errors');
    return { context, page, pageErrors };
  }

  const desktop = await openApp({ width: 1440, height: 1000 });
  try {
    const { page } = desktop;
    await page.getByRole('heading', { name: 'امروز' }).waitFor();
    const initialDatabase = await page.evaluate(() => JSON.parse(localStorage.getItem('daftar-parvandeh-v1') || 'null'));
    assert.ok(initialDatabase && Array.isArray(initialDatabase.cases));
    assert.equal(initialDatabase.cases.length, 0, 'a fresh install must not create a demo case');

    for (const [tab, heading] of [
      ['people', 'اشخاص'],
      ['sessions', 'تقویم و جلسات'],
      ['deadlines', 'مهلت‌ها و یادآوری‌ها'],
      ['documents', 'اسناد و مدارک'],
      ['finance', 'امور مالی']
    ]) {
      await page.locator('#app nav.bar [data-act="tab"][data-t="' + tab + '"]').click();
      await page.getByRole('heading', { name: heading }).waitFor();
    }
    await page.locator('#app nav.bar [data-act="tab"][data-t="today"]').click();
    await page.getByRole('heading', { name: 'امروز' }).waitFor();

    const nav = await page.locator('#app nav.bar').boundingBox();
    assert.ok(nav && nav.width >= 180 && nav.height >= 700,
      'desktop navigation should be a full-height side rail');

    await page.locator('#app nav.bar [data-act="tab"][data-t="cases"]').click();
    await page.getByRole('heading', { name: 'پرونده‌ها' }).waitFor();
    await page.locator('[data-act="newcase"]').click();
    await page.getByRole('heading', { name: 'پرونده جدید' }).waitFor();
    const title = page.locator('#f-title');
    await title.fill('پرونده آزمایشی مرورگر');
    await title.dispatchEvent('input');
    await page.waitForFunction(() => {
      const db = JSON.parse(localStorage.getItem('daftar-parvandeh-v1') || 'null');
      return db && Array.isArray(db.cases) &&
        db.cases.some(item => item.title === 'پرونده آزمایشی مرورگر');
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#app nav.bar').waitFor({ state: 'visible' });
    await page.locator('#app nav.bar [data-act="tab"][data-t="cases"]').click();
    await page.locator('.case-table-wrap').getByText('پرونده آزمایشی مرورگر', { exact: true }).waitFor();

    await page.locator('#app nav.bar [data-act="tab"][data-t="people"]').click();
    await page.locator('#ws-case').selectOption({ label: 'پرونده آزمایشی مرورگر' });
    await page.locator('#ws-name').fill('شخص آزمایشی');
    await page.locator('[data-act="workspace-add"][data-kind="people"]').click();
    await page.getByText('شخص آزمایشی', { exact: true }).waitFor();

    await page.locator('#app nav.bar [data-act="tab"][data-t="sessions"]').click();
    await page.locator('#ws-case').selectOption({ label: 'پرونده آزمایشی مرورگر' });
    await page.locator('#ws-date').fill('1405/09/11');
    await page.locator('#ws-time').fill('10:30');
    await page.locator('#ws-place').fill('شعبه آزمایشی');
    await page.locator('[data-act="workspace-add"][data-kind="sessions"]').click();
    await page.getByText('شعبه آزمایشی', { exact: true }).waitFor();

    await page.locator('#app nav.bar [data-act="tab"][data-t="deadlines"]').click();
    await page.locator('#ws-case').selectOption({ label: 'پرونده آزمایشی مرورگر' });
    await page.locator('#ws-title').fill('مهلت آزمایشی');
    await page.locator('#ws-start').fill('1405/09/11');
    await page.locator('#ws-end').fill('1405/09/20');
    await page.locator('[data-act="workspace-add"][data-kind="deadlines"]').click();
    await page.getByText('مهلت آزمایشی', { exact: true }).waitFor();

    await page.locator('#app nav.bar [data-act="tab"][data-t="documents"]').click();
    await page.locator('#ws-case').selectOption({ label: 'پرونده آزمایشی مرورگر' });
    await page.locator('#ws-name').fill('سند آزمایشی');
    await page.locator('[data-act="workspace-add"][data-kind="documents"]').click();
    await page.getByText('سند آزمایشی', { exact: true }).waitFor();

    await page.locator('#app nav.bar [data-act="tab"][data-t="finance"]').click();
    await page.locator('#ws-case').selectOption({ label: 'پرونده آزمایشی مرورگر' });
    await page.locator('#ws-amount').fill('250000');
    await page.locator('#ws-date').fill('1405/09/11');
    await page.locator('#ws-note').fill('دریافتی آزمایشی');
    await page.locator('[data-act="workspace-add"][data-kind="finance"]').click();
    await page.getByText('دریافتی آزمایشی', { exact: true }).waitFor();

    await page.locator('#app nav.bar [data-act="tab"][data-t="cases"]').click();
    await page.locator('.case-table-wrap').getByText('پرونده آزمایشی مرورگر', { exact: true }).waitFor();

    // Exercise the real UI's client-side encryption and non-destructive restore preview.
    await page.locator('#app nav.bar [data-act="tab"][data-t="more"]').click();
    await page.getByRole('heading', { name: 'بیشتر' }).waitFor();
    const backupPassword = 'Browser-Test-Password-42613';
    await page.locator('#bk-enc-pass').fill(backupPassword);
    await page.locator('#bk-enc-confirm').fill(backupPassword);
    await page.locator('[data-act="export-encrypted"]').click();
    const downloadLink = page.locator('#bk-encrypted-download');
    await downloadLink.waitFor({ state: 'visible' });
    const downloadPromise = page.waitForEvent('download');
    await downloadLink.click();
    const download = await downloadPromise;
    const encryptedPath = await download.path();
    const encryptedText = fs.readFileSync(encryptedPath, 'utf8');
    const envelope = JSON.parse(encryptedText);
    assert.equal(envelope.format, 'daftar-encrypted-backup');
    assert.equal(envelope.cipher, 'AES-256-GCM');
    assert.ok(!encryptedText.includes('پرونده آزمایشی مرورگر'),
      'downloaded backup must not expose the plaintext case title');

    await page.locator('#bk-enc-in').fill(encryptedText);
    await page.locator('#bk-dec-pass').fill('Wrong-Password-42613');
    await page.locator('[data-act="decrypt-prepare"]').click();
    await page.getByRole('status').filter({ hasText: 'رمز اشتباه است یا فایل پشتیبان آسیب دیده است' }).waitFor();
    await page.locator('#bk-enc-in').waitFor();
    await page.locator('#bk-dec-pass').fill(backupPassword);
    await page.locator('[data-act="decrypt-prepare"]').click();
    const restoreNotice = page.getByRole('status');
    await restoreNotice.filter({ hasText: 'رمزگشایی موفق بود' }).waitFor();
    await page.getByRole('button', { name: 'تأیید جایگزینی' }).waitFor();
    await page.getByRole('button', { name: 'انصراف' }).click();
    await page.locator('#app nav.bar [data-act="tab"][data-t="cases"]').click();
    await page.locator('.case-table-wrap').getByText('پرونده آزمایشی مرورگر', { exact: true }).waitFor();
    assert.deepEqual(desktop.pageErrors, [], 'desktop backup/restore flow must remain free of JavaScript errors');
  } finally {
    await desktop.context.close();
  }

  const mobile = await openApp({ width: 390, height: 844 });
  try {
    const { page } = mobile;
    await page.getByRole('heading', { name: 'امروز' }).waitFor();
    const nav = await page.locator('#app nav.bar').boundingBox();
    assert.ok(nav && nav.y > 700 && nav.height < 120,
      'mobile navigation should remain a bottom bar');
    for (const [tab, heading] of [
      ['people', 'اشخاص'],
      ['sessions', 'تقویم و جلسات'],
      ['deadlines', 'مهلت‌ها و یادآوری‌ها'],
      ['documents', 'اسناد و مدارک'],
      ['finance', 'امور مالی']
    ]) {
      await page.locator('[data-act="mobile-menu-toggle"]').click();
      await page.locator('.mobile-menu-backdrop.is-open').waitFor();
      await page.locator('.mobile-side-menu [data-act="tab"][data-t="' + tab + '"]').click();
      await page.getByRole('heading', { name: heading }).waitFor();
      await page.locator('.mobile-menu-backdrop').waitFor({ state: 'hidden' });
    }
    await page.locator('#app nav.bar [data-act="tab"][data-t="cases"]').click();
    await page.getByRole('heading', { name: 'پرونده‌ها' }).waitFor();
    assert.deepEqual(mobile.pageErrors, [], 'mobile flow must remain free of JavaScript errors');
  } finally {
    await mobile.context.close();
  }
});
