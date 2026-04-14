import { test, expect } from '@playwright/test';

test('login page loads', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // Wait for the login section to be active
  await expect(page.locator('#loginSection')).toHaveClass(/active/);
  
  // Take a screenshot
  await page.screenshot({ path: 'login.png' });
  
  // Check that key elements are visible
  await expect(page.locator('h1')).toHaveText('UMURAGE E-ACADEMY');
  await expect(page.locator('#email')).toBeVisible();
  await expect(page.locator('#password')).toBeVisible();
  await expect(page.locator('#loginActionBtn')).toBeVisible();
});