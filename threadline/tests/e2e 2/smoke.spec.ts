import { test, expect } from '@playwright/test';

test('homepage loads and renders', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  
  // Verify stable element exists
  await expect(page.getByTestId('new-chat-button')).toBeVisible({ timeout: 10000 });
});
