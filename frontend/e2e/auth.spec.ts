import { expect, test } from '@playwright/test';

test.describe('Authentication', () => {
  test('แสดงฟอร์มเข้าสู่ระบบที่ /login', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByTestId('login-page')).toBeVisible();
    await expect(page.getByTestId('login-form')).toBeVisible();
  });

  test('เข้าสู่ระบบสำเร็จ → ไปแดชบอร์ด + เห็น sidebar', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email').fill('admin@demo.com');
    await page.getByTestId('login-password').fill('demo1234');
    await page.getByTestId('login-submit').click();

    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('sidebar')).toBeVisible();
    await expect(page.getByTestId('user-menu-trigger')).toBeVisible();
  });

  test('รหัสผ่านผิด → แสดงข้อความ error', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email').fill('admin@demo.com');
    await page.getByTestId('login-password').fill('รหัสผิด-password');
    await page.getByTestId('login-submit').click();

    await expect(page.getByTestId('login-error')).toBeVisible();
  });

  test('ยังไม่ล็อกอิน → เข้า /assets แล้วถูก redirect ไป /login', async ({ page }) => {
    await page.goto('/assets');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByTestId('login-form')).toBeVisible();
  });
});
