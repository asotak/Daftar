const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { chromium } = require('playwright');

test('web preview works in desktop and mobile Chromium', async () => {
  const html = fs.readFileSync(path.resolve('web-preview.html'), 'utf8');
  const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(inlineScript, 'preview inline script must exist');
  const syntaxFile = path.join(os.tmpdir(), `daftar-preview-${process.pid}.js`);
  fs.writeFileSync(syntaxFile, inlineScript);
  const syntaxCheck = spawnSync(process.execPath, ['--check', syntaxFile], { encoding: 'utf8' });
  assert.equal(syntaxCheck.status, 0, `preview inline JavaScript syntax error:\n${syntaxCheck.stderr}`);
  new vm.Script(inlineScript, { filename: 'web-preview-inline.js' });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.stack || error.message));
    await page.goto('file://' + path.resolve('web-preview.html'));
    await page.waitForLoadState('domcontentloaded');
    const fixture = { cases: [{
      id: 'browser-test-case-1', title: 'پرونده آزمایشی مرورگر', clientName: 'موکل آزمایشی',
      caseNo: '۱۲۳۴۵', court: 'شعبه آزمایشی', status: 'در جریان',
      state: 'در جریان', created: 1, touched: 1,
      parties: [{ id: 'party-1', role: 'خواهان / شاکی', name: 'موکل آزمایشی' }],
      notes: [{ id: 'note-1', text: 'یادداشت آزمایشی' }],
      sessions: [], deadlines: [], docs: [], payments: [], expenses: [], log: []
    }] };
    await page.evaluate(value => localStorage.setItem('daftar-parvandeh-v1', JSON.stringify(value)), fixture);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    const storedBefore = await page.evaluate(() => localStorage.getItem('daftar-parvandeh-v1'));

    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.equal(await page.locator('#dashboard').isVisible(), true);
    assert.equal(await page.locator('.sidebar').isVisible(), true);
    const avatar = page.locator('.avatar img');
    assert.equal(await avatar.count(), 1);
    await page.waitForFunction(() => {
      const img = document.querySelector('.avatar img');
      return Boolean(img && img.complete && img.naturalWidth > 0);
    }, null, { timeout: 10000 });
    assert.ok(await avatar.evaluate(img => img.naturalWidth > 0), 'profile image must decode');

    await page.locator('#sideNav [data-page="cases"]').click();
    await page.waitForFunction(() => {
      const section = document.getElementById('cases');
      return Boolean(section && !section.classList.contains('hidden'));
    }, null, { timeout: 3000 }).catch(async () => {
      const state = await page.evaluate(() => ({
        sectionClass: document.getElementById('cases')?.className,
        navActive: document.querySelector('#sideNav [data-page="cases"]')?.className,
        pageIds: [...document.querySelectorAll('.page')].map(node => ({ id: node.id, className: node.className }))
      }));
      throw new Error(`cases navigation did not reveal the section; state=${JSON.stringify(state)}; pageErrors=${JSON.stringify(pageErrors)}`);
    });
    assert.equal(await page.locator('#cases').isVisible(), true);
    await page.getByText('پرونده آزمایشی مرورگر', { exact: true }).first().click();
    assert.equal(await page.locator('#caseDetail').isVisible(), true);
    assert.match(await page.locator('.detailhead').innerText(), /موکل آزمایشی/);
    await page.locator('#caseNav [data-tab="timeline"]').click();
    assert.match(await page.locator('#caseTab').innerText(), /تایم‌لاین پرونده/);

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator('.sidebar').isVisible(), false);
    assert.equal(await page.locator('.mobile-nav').isVisible(), true);
    await page.locator('.mobile-nav [data-page="cases"]').click();
    assert.equal(await page.locator('#cases').isVisible(), true);
    assert.ok(await page.locator('body').evaluate(el => el.scrollWidth <= window.innerWidth + 1), 'mobile layout must not overflow horizontally');
    assert.equal(await page.evaluate(() => localStorage.getItem('daftar-parvandeh-v1')), storedBefore, 'preview must not modify application data');
  } finally {
    await browser.close();
  }
});
