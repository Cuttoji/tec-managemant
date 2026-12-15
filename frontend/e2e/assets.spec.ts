import { expect, test } from '@playwright/test';

import { signIn } from './utils';

test.describe('Navigation & Assets', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('เมนู sidebar แสดงครบสำหรับ ADMIN', async ({ page }) => {
    for (const id of [
      'nav-dashboard',
      'nav-assets',
      'nav-maintenance',
      'nav-locations',
      'nav-users',
      'nav-import',
      'nav-tokens',
    ]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
  });

  test('ไป /assets + ค้นหาครุภัณฑ์ด้วย serial', async ({ page }) => {
    await page.getByTestId('nav-assets').click();
    await expect(page).toHaveURL(/\/assets$/);
    await expect(page.getByTestId('assets-page')).toBeVisible();
    await expect(page.getByTestId('asset-table')).toBeVisible();

    // กรองด้วย serial เดียวที่มีใน seed → เหลือ 1 แถว
    await page.getByTestId('asset-search').fill('BRO-SN-001');
    await expect(page.getByTestId('asset-row')).toHaveCount(1);
  });

  test('กรองประเภทด้วย type filter ได้', async ({ page }) => {
    await page.goto('/assets');
    await expect(page.getByTestId('asset-table')).toBeVisible();

    await page.getByTestId('asset-type-filter').selectOption('PRINTER');
    await expect(page.getByTestId('asset-row').first()).toBeVisible();
  });
});
