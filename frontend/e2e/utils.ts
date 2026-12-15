import { type Page, expect } from '@playwright/test';

/** เข้าสู่ระบบด้วยบัญชี demo แล้วรอจนแดชบอร์ดพร้อม */
export async function signIn(
  page: Page,
  email = 'admin@demo.com',
  password = 'demo1234',
) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('dashboard-page')).toBeVisible();
}
