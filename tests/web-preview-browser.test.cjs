const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

test('web preview works in desktop and mobile Chromium', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.goto('file://' + path.resolve('web-preview.html'));
    await page.waitForLoadState('domcontentloaded');

    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.equal(await page.locator('#dashboard').isVisible(), true);
    assert.equal(await page.locator('.sidebar').isVisible(), true);
    const avatar = page.locator('.avatar img');
    assert.equal(await avatar.count(), 1);
    assert.ok(await avatar.evaluate(img => img.complete && img.naturalWidth > 0), 'profile image must decode');

    await page.locator('#sideNav [data-page="cases"]').click();
    assert.equal(await page.locator('#cases').isVisible(), true);
    await page.getByText('مطالبه وجه و خسارت تأخیر', { exact: true }).first().click();
    assert.equal(await page.locator('#caseDetail').isVisible(), true);
    await page.locator('#caseNav [data-tab="timeline"]').click();
    assert.match(await page.locator('#caseTab').innerText(), /تایم‌لاین پرونده/);

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator('.sidebar').isVisible(), false);
    assert.equal(await page.locator('.mobile-nav').isVisible(), true);
    await page.locator('.mobile-nav [data-page="cases"]').click();
    assert.equal(await page.locator('#cases').isVisible(), true);
    assert.ok(await page.locator('body').evaluate(el => el.scrollWidth <= window.innerWidth + 1), 'mobile layout must not overflow horizontally');
  } finally {
    await browser.close();
  }
});
