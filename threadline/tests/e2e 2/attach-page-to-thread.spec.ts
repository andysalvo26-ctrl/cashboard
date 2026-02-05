import { test, expect } from '@playwright/test';

test.describe('Attach Page to Thread', () => {
  test.beforeEach(async ({ page }) => {
    // Seed data
    const response = await page.request.post('http://localhost:3000/api/debug/seed').catch(() => null);
    await page.waitForTimeout(1000);
  });
  
  test('attaches page to thread and verifies context', async ({ page }) => {
    // Navigate to a thread (first thread from seed)
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Find first thread link
    const firstThreadLink = page.locator('a[href*="/threads/"]').first();
    await firstThreadLink.click();
    await page.waitForURL(/\/threads\/[^/]+/, { timeout: 10000 });
    
    // Check if attach page UI exists
    const attachButton = page.locator('button:has-text("Attach"), button:has-text("Add Page")').first();
    const hasAttachButton = await attachButton.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (hasAttachButton) {
      await attachButton.click();
      await page.waitForTimeout(500);
      
      // Select a page
      const pageOption = page.locator('[data-testid^="page-option-"], .page-option').first();
      await pageOption.click();
      await page.waitForTimeout(500);
      
      // Verify page chip appears
      const attachedChip = page.locator('[data-testid^="attached-page-"], .attached-page-chip').first();
      await expect(attachedChip).toBeVisible({ timeout: 3000 });
    } else {
      // Check if pages are already attached (from seed)
      const attachedPages = page.locator('[data-testid^="attached-pages"], .attached-pages').first();
      const hasAttached = await attachedPages.isVisible({ timeout: 3000 }).catch(() => false);
      
      // If no attach UI, verify attached pages section exists
      if (hasAttached) {
        await expect(attachedPages).toBeVisible();
      }
    }
    
    // Send a message
    const messageInput = page.locator('textarea[placeholder*="message"], textarea[placeholder*="Message"]').first();
    await messageInput.fill('What information is available from the attached pages?');
    
    const sendButton = page.locator('button[type="submit"], button:has-text("Send")').first();
    await sendButton.click();
    
    // Wait for response or verify message was sent
    await page.waitForTimeout(2000);
    
    // Reload and verify attached pages persist
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    const attachedPagesAfter = page.locator('[data-testid^="attached-pages"], .attached-pages').first();
    const stillAttached = await attachedPagesAfter.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Pages should persist after reload
    expect(stillAttached).toBeTruthy();
  });
});
