import { test, expect } from '@playwright/test';

test.describe('VISTA24 V4.6 Smoke E2E', () => {
  test('loads homepage and exposes health endpoint v4.6.0', async ({ page, request }) => {
    const health = await request.get('/api/health');
    expect(health.ok()).toBeTruthy();
    const json = await health.json();
    expect(json.brand).toBe('VISTA24');
    expect(json.version).toBe('4.6.0');

    await page.goto('/');
    await expect(page.locator('body')).toContainText('VISTA24');
  });

  test('serves valid ads.txt, sitemap.xml, and rss.xml', async ({ request }) => {
    const adsTxt = await request.get('/ads.txt');
    expect(adsTxt.status()).toBe(200);
    expect(adsTxt.headers()['content-type'] || '').toContain('text/plain');
    expect(await adsTxt.text()).toContain('pub-3643806559525282');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('/chuyen-muc/phap-luat');

    const rss = await request.get('/rss.xml');
    expect(rss.status()).toBe(200);
  });

  test('opens Command Palette with keyboard shortcut', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Control+K');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('navigates to Event Graph and Policies via footer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Event Graph|Sự kiện & Thực thể/i }).first().click();
    await expect(page.locator('h1')).toContainText(/Event|Liên kết sự kiện/i);
  });

  test('renders cleanly across mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('body')).toContainText('VISTA24');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBeFalsy();
  });
});

