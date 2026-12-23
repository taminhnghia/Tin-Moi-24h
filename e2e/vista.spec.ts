import { test, expect } from '@playwright/test';

test.describe('VISTA24 V4 Smoke E2E', () => {
  test('loads homepage and exposes health endpoint v4.0.0', async ({ page, request }) => {
    const health = await request.get('/api/health');
    expect(health.ok()).toBeTruthy();
    const json = await health.json();
    expect(json.brand).toBe('VISTA24');
    expect(json.version).toBe('4.0.0');

    await page.goto('/');
    await expect(page.locator('body')).toContainText('VISTA24');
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
});
