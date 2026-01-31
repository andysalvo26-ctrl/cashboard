import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test('loads dashboard and verifies UI elements', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Verify dashboard renders
    await expect(page.getByTestId('new-chat-button')).toBeVisible();
    await expect(page.getByTestId('create-page-button')).toBeVisible();
    
    // Verify search input exists (in sidebar or main area)
    const searchInput = page.locator('input[type="text"][placeholder*="Search"], textarea[placeholder*="Start a conversation"]').first();
    await expect(searchInput).toBeVisible();
  });
  
  test('keyboard shortcuts work', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Cmd/Ctrl+K should focus search
    const isMac = process.platform === 'darwin';
    const modifier = isMac ? 'Meta' : 'Control';
    
    await page.keyboard.press(`${modifier}+KeyK`);
    await page.waitForTimeout(100);
    
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    expect(['INPUT', 'TEXTAREA']).toContain(focused);
    
    // Cmd/Ctrl+N should create new chat
    await page.keyboard.press(`${modifier}+KeyN`);
    await page.waitForTimeout(500);
    
    // Should navigate to a thread page
    const url = page.url();
    expect(url).toMatch(/\/threads\/[^/]+/);
  });
  
  test('Esc closes modals/drawers', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Open create page (might open a drawer)
    await page.getByTestId('create-page-button').click();
    await page.waitForTimeout(500);
    
    // Press Esc
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    
    // Drawer should be closed (no-op if no drawer was open)
    const drawer = page.locator('[role="dialog"], .fixed.inset-0').first();
    const isVisible = await drawer.isVisible().catch(() => false);
    
    // If drawer was visible, it should be closed now
    if (isVisible) {
      await expect(drawer).not.toBeVisible();
    }
  });
});
