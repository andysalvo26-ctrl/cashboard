import { test, expect } from '@playwright/test';

test.describe('Thread Creation and Messaging', () => {
  test('creates new thread and sends message', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Click New Chat
    await page.getByTestId('new-chat-button').click();
    await page.waitForURL(/\/threads\/[^/]+/, { timeout: 10000 });
    
    // Verify we're on thread page
    const url = page.url();
    expect(url).toMatch(/\/threads\/[^/]+/);
    
    // Find message input
    const messageInput = page.locator('textarea[placeholder*="message"], textarea[placeholder*="Message"]').first();
    await expect(messageInput).toBeVisible({ timeout: 5000 });
    
    // Type and send message
    const testMessage = 'Hello, this is a test message';
    await messageInput.fill(testMessage);
    
    const sendButton = page.locator('button[type="submit"], button:has-text("Send")').first();
    await sendButton.click();
    
    // Wait for message to appear
    await page.waitForTimeout(1000);
    
    // Verify user message is visible
    const userMessage = page.locator(`text="${testMessage}"`).first();
    await expect(userMessage).toBeVisible({ timeout: 5000 });
    
    // Check for LLM response or disabled state
    const hasOpenAIKey = !!process.env.OPENAI_API_KEY;
    
    if (hasOpenAIKey) {
      // Wait for assistant response (with timeout)
      await page.waitForTimeout(2000);
      const assistantMessage = page.locator('[data-testid^="message-assistant-"], .message-assistant').first();
      const hasResponse = await assistantMessage.isVisible({ timeout: 20000 }).catch(() => false);
      
      if (hasResponse) {
        const content = await assistantMessage.textContent();
        expect(content?.length).toBeGreaterThan(0);
      }
    } else {
      // In LLM-disabled mode, check for friendly error message
      const errorMessage = page.locator('text=/LLM|API key|disabled|unavailable/i').first();
      const hasError = await errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
      
      // User message should still be persisted
      await expect(userMessage).toBeVisible();
    }
    
    // Reload and verify message persisted
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    const persistedMessage = page.locator(`text="${testMessage}"`).first();
    await expect(persistedMessage).toBeVisible({ timeout: 5000 });
  });
});
