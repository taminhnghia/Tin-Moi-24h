import { test, expect } from '@playwright/test';

test.describe('VISTA24 V6.0 Smoke E2E', () => {
  test('loads homepage, verifies GSC meta tag in initial HTML, and exposes health v6.0.0-rc.5', async ({ page, request }) => {
    const health = await request.get('/api/health');
    expect(health.ok()).toBeTruthy();
    expect(health.headers()['permissions-policy']).toContain('camera=()');
    const json = await health.json();
    expect(json.brand).toBe('VISTA24');
    expect(json.version).toBe('6.0.0-rc.5');

    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap: https://vista24.asia/sitemap.xml');

    const missingApi = await request.get('/api/does-not-exist-v56');
    expect(missingApi.status()).toBe(404);
    expect(missingApi.headers()['content-type'] || '').toContain('application/json');

    const rawHtml = await (await request.get('/')).text();
    expect(rawHtml).toContain('google-site-verification');
    expect(rawHtml).toContain('zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws');

    await page.goto('/');
    await expect(page.locator('body')).toContainText('VISTA24');
  });

  test('serves valid ads.txt, sitemap index, categories sitemap, and rss.xml', async ({ request }) => {
    const adsTxt = await request.get('/ads.txt');
    expect(adsTxt.status()).toBe(200);
    expect(adsTxt.headers()['content-type'] || '').toContain('text/plain');
    expect(await adsTxt.text()).toContain('pub-3643806559525282');

    const sitemapIndex = await request.get('/sitemap.xml');
    expect(sitemapIndex.status()).toBe(200);
    expect(await sitemapIndex.text()).toContain('<sitemapindex');

    const smCat = await request.get('/sitemap-categories.xml');
    expect(smCat.status()).toBe(200);
    expect(await smCat.text()).toContain('/chuyen-muc/phap-luat');

    const rss = await request.get('/rss.xml');
    expect(rss.status()).toBe(200);
    expect(rss.headers()['x-vista-feed-cache']).toMatch(/hit|stale-while-revalidate|empty-degraded/);

    const newsSm = await request.get('/sitemap-news.xml');
    expect(newsSm.status()).toBe(200);
    expect(newsSm.headers()['x-vista-feed-cache']).toMatch(/hit|stale-while-revalidate|empty-degraded/);
    expect(await newsSm.text()).toContain('sitemap-news/0.9');

    const ready = await request.get('/api/ready');
    expect([200, 503]).toContain(ready.status());
    expect(ready.headers()['x-request-id']).toBeTruthy();
    const readyBody = await ready.json();
    expect(typeof readyBody.ready).toBe('boolean');
    expect(readyBody.checks).toBeTruthy();
    expect(Array.isArray(readyBody.blockers)).toBeTruthy();
    if (ready.status() === 503) {
      expect(readyBody.ready).toBe(false);
    }
  });

  test('renders V5.0 public routes (/media-kit, /intelligence, /original, /developers) cleanly', async ({ page }) => {
    await page.goto('/media-kit');
    await expect(page.locator('body')).toContainText(/Media Kit|Quảng cáo/i);

    await page.goto('/intelligence');
    await expect(page.locator('body')).toContainText(/Intelligence/i);

    await page.goto('/original');
    await expect(page.locator('body')).toContainText(/Original/i);

    await page.goto('/developers');
    await expect(page.locator('body')).toContainText(/Membership|Data API/i);
  });

  test('opens Command Palette with keyboard shortcut', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Control+K');
    const palette = page.getByRole('dialog', { name: 'Bảng điều hướng nhanh' });
    await expect(palette).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
  });

  test('renders cleanly across mobile and tablet viewports without horizontal overflow', async ({ page }) => {
    for (const vp of [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page.locator('body')).toContainText('VISTA24');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBeFalsy();
    }
  });
});

