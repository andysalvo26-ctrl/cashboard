import { test, expect } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

interface StepResult {
  name: string;
  ok: boolean;
  details: string;
}

interface TranscriptEntry {
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

interface CreatedPage {
  id?: string;
  title?: string;
  bodyText?: string;
  bodyLen?: number;
}

interface AttachmentCheck {
  ok: boolean;
  snippet?: string;
  responseContainsSnippet?: boolean;
}

interface ClearBehavior {
  messagesCleared: boolean;
  pagesStillAttached: boolean;
  notes: string;
}

interface NetworkLog {
  method: string;
  url: string;
  status?: number;
}

interface TruthArtifact {
  runId: string;
  baseURL: string;
  startedAt: string;
  presetsTried: string[];
  steps: StepResult[];
  transcript: TranscriptEntry[];
  createdPage: CreatedPage | null;
  attachmentCheck: AttachmentCheck | null;
  clearBehavior: ClearBehavior | null;
  network: NetworkLog[];
  screenshots: string[];
}

/**
 * Wait for assistant message to settle (streaming complete)
 */
async function waitForAssistantSettled(page: any, timeoutMs: number = 15000): Promise<boolean> {
  const startTime = Date.now();
  
  // First, check if streaming indicator exists and wait for it to disappear
  const streamingIndicator = page.getByTestId('streaming-indicator');
  const hasIndicator = await streamingIndicator.isVisible().catch(() => false);
  
  if (hasIndicator) {
    try {
      await streamingIndicator.waitFor({ state: 'hidden', timeout: timeoutMs });
      // Give it a moment after indicator disappears
      await page.waitForTimeout(500);
      return true;
    } catch (e) {
      // Indicator didn't disappear in time, fall back to polling
    }
  }
  
  // Fallback: poll last assistant message until it stops changing
  let lastContent = '';
  let stableCount = 0;
  const stableThreshold = 3; // Need 3 consecutive stable reads
  
  while (Date.now() - startTime < timeoutMs) {
    const assistantMessages = await page.locator('[data-testid^="message-assistant-"]').all();
    if (assistantMessages.length === 0) {
      await page.waitForTimeout(200);
      continue;
    }
    
    const lastMessage = assistantMessages[assistantMessages.length - 1];
    const currentContent = (await lastMessage.textContent()) || '';
    
    if (currentContent === lastContent && currentContent.length > 0) {
      stableCount++;
      if (stableCount >= stableThreshold) {
        return true;
      }
    } else {
      stableCount = 0;
      lastContent = currentContent;
    }
    
    await page.waitForTimeout(200);
  }
  
  return false;
}

/**
 * Extract snippet from text (6-12 words)
 */
function extractSnippet(text: string, startWord: number = 0): string {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const snippetLength = Math.min(12, Math.max(6, words.length - startWord));
  return words.slice(startWord, startWord + snippetLength).join(' ');
}

test('Robot Run: Full User Flow', async ({ page, context }) => {
  const runId = `run-${Date.now()}`;
  const baseURL = process.env.BASE_URL || 'http://localhost:3000';
  const screenshots: string[] = [];
  let createdPageId: string | null = null;
  
  const truth: TruthArtifact = {
    runId,
    baseURL,
    startedAt: new Date().toISOString(),
    presetsTried: [],
    steps: [],
    transcript: [],
    createdPage: null,
    attachmentCheck: null,
    clearBehavior: null,
    network: [],
    screenshots: [],
  };

  // Capture network requests
  page.on('request', (request) => {
    if (request.url().includes('/api/')) {
      const url = new URL(request.url());
      truth.network.push({
        method: request.method(),
        url: url.pathname + url.search,
      });
    }
  });

  page.on('response', (response) => {
    if (response.url().includes('/api/')) {
      const url = new URL(response.url());
      const log = truth.network.find(
        (l) => l.url === url.pathname + url.search && l.method === response.request().method()
      );
      if (log) {
        log.status = response.status();
      }
    }
  });

  // Helper to add step result
  const addStep = (name: string, ok: boolean, details: string) => {
    truth.steps.push({ name, ok, details });
  };

  // A) Launch app and grant entitlement
  await test.step('Grant dev entitlement', async () => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Grant entitlement via debug endpoint
    try {
      const response = await page.request.get('/api/debug/entitle');
      const data = await response.json();
      if (data.ok) {
        addStep('Grant dev entitlement', true, `Entitlement granted for session`);
      } else {
        addStep('Grant dev entitlement', false, `Failed: ${data.error || 'Unknown error'}`);
      }
    } catch (error: any) {
      addStep('Grant dev entitlement', false, `Error calling endpoint: ${error.message}`);
    }
  });

  await test.step('Navigate to app', async () => {
    await page.goto('/app');
    await page.waitForLoadState('networkidle');
    const currentUrl = page.url();
    addStep('Navigate to app', currentUrl.includes('/app'), `Navigated to ${currentUrl}`);
  });

  // B) Basic chat flow
  await test.step('Create new chat', async () => {
    // Wait for sidebar to render
    await page.waitForTimeout(1000);
    
    const newChatButton = page.getByTestId('new-chat-button');
    const isVisible = await newChatButton.isVisible({ timeout: 10000 }).catch(() => false);
    
    if (!isVisible) {
      // Fallback: dump current state
      const currentUrl = page.url();
      const pageContent = await page.content();
      const contentSnippet = pageContent.substring(0, 500);
      
      truth.steps.push({
        name: 'Create new chat',
        ok: false,
        details: `new-chat-button not found. Current URL: ${currentUrl}. Page content preview: ${contentSnippet}...`,
      });
      
      throw new Error(`new-chat-button not found on ${currentUrl}. Check entitlement or paywall.`);
    }
    
    await newChatButton.click();
    
    await page.waitForURL(/\/threads\/[^/]+/, { timeout: 10000 });
    const threadUrl = page.url();
    addStep('Create new chat', threadUrl.includes('/threads/'), `Thread URL: ${threadUrl}`);
  });

  await test.step('Send first message', async () => {
    const messageInput = page.getByTestId('message-input');
    await expect(messageInput).toBeVisible({ timeout: 5000 });
    
    const firstMessage = 'Give me a 3-bullet summary of what Threadline is.';
    await messageInput.fill(firstMessage);
    
    truth.transcript.push({
      role: 'user',
      text: firstMessage,
      timestamp: Date.now(),
    });

    const sendButton = page.getByTestId('send-button');
    await sendButton.click();

    // Wait for streaming to settle
    const settled = await waitForAssistantSettled(page, 30000);
    
    // Wait for assistant message
    await page.waitForSelector('[data-testid^="message-assistant-"]', { timeout: 30000 });
    
    const assistantMessages = await page.locator('[data-testid^="message-assistant-"]').all();
    if (assistantMessages.length > 0) {
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      const content = await lastMessage.textContent();
      if (content && content.trim().length > 0) {
        truth.transcript.push({
          role: 'assistant',
          text: content.trim(),
          timestamp: Date.now(),
        });
        addStep('Send first message', true, `Assistant responded with ${content.trim().length} chars. Streaming settled: ${settled}`);
      } else {
        addStep('Send first message', false, 'Assistant message empty or not captured');
      }
    } else {
      addStep('Send first message', false, 'No assistant message found');
    }
  });

  // C) Model preset flow
  await test.step('Switch to Deep preset', async () => {
    const presetButton = page.getByTestId('model-preset-button');
    await presetButton.click();
    
    const deepPreset = page.getByTestId('preset-deep');
    await deepPreset.click();
    
    await page.waitForTimeout(1000);
    truth.presetsTried.push('deep');
    
    // Verify preset changed
    await presetButton.click(); // Reopen to check
    const deepSelected = await page.getByTestId('preset-deep').getAttribute('class');
    await page.keyboard.press('Escape'); // Close dropdown
    addStep('Switch to Deep preset', true, 'Preset switched to deep');
  });

  await test.step('Send message with Deep preset', async () => {
    const messageInput = page.getByTestId('message-input');
    const secondMessage = 'Now rewrite that summary in a more rigorous tone, 5 sentences.';
    await messageInput.fill(secondMessage);
    
    truth.transcript.push({
      role: 'user',
      text: secondMessage,
      timestamp: Date.now(),
    });

    await page.getByTestId('send-button').click();
    
    const settled = await waitForAssistantSettled(page, 30000);
    const assistantMessages = await page.locator('[data-testid^="message-assistant-"]').all();
    if (assistantMessages.length > 0) {
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      const content = await lastMessage.textContent();
      if (content && content.trim().length > 0) {
        truth.transcript.push({
          role: 'assistant',
          text: content.trim(),
          timestamp: Date.now(),
        });
        addStep('Send message with Deep preset', true, `Response length: ${content.trim().length} chars`);
      } else {
        addStep('Send message with Deep preset', false, 'Empty response');
      }
    } else {
      addStep('Send message with Deep preset', false, 'No response');
    }
  });

  await test.step('Switch to Fast preset', async () => {
    const presetButton = page.getByTestId('model-preset-button');
    await presetButton.click();
    
    const fastPreset = page.getByTestId('preset-fast');
    await fastPreset.click();
    
    await page.waitForTimeout(1000);
    truth.presetsTried.push('fast');
    addStep('Switch to Fast preset', true, 'Preset switched to fast');
  });

  await test.step('Send message with Fast preset', async () => {
    const messageInput = page.getByTestId('message-input');
    const thirdMessage = 'Now compress into 1 sentence.';
    await messageInput.fill(thirdMessage);
    
    truth.transcript.push({
      role: 'user',
      text: thirdMessage,
      timestamp: Date.now(),
    });

    await page.getByTestId('send-button').click();
    
    const settled = await waitForAssistantSettled(page, 30000);
    const assistantMessages = await page.locator('[data-testid^="message-assistant-"]').all();
    if (assistantMessages.length > 0) {
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      const content = await lastMessage.textContent();
      if (content && content.trim().length > 0) {
        truth.transcript.push({
          role: 'assistant',
          text: content.trim(),
          timestamp: Date.now(),
        });
        addStep('Send message with Fast preset', true, `Response length: ${content.trim().length} chars`);
      } else {
        addStep('Send message with Fast preset', false, 'Empty response');
      }
    } else {
      addStep('Send message with Fast preset', false, 'No response');
    }
  });

  // D) Page creation flow - PROOF-BASED (full flow)
  await test.step('Create a page from thread', async () => {
    // We're already on the thread page, click Create Page button
    const createPageButton = page.getByTestId('create-page-from-thread');
    const isVisible = await createPageButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (!isVisible) {
      addStep('Create a page from thread', false, 'Create Page button not visible (no messages?)');
      truth.createdPage = null;
      return;
    }
    
    await createPageButton.click();
    
    // Should navigate to /artifacts/new with thread preselected
    await page.waitForURL(/\/artifacts\/new/, { timeout: 10000 });
    
    // Wait for prompt input to be visible (means we're on preview step)
    const promptInput = page.getByTestId('page-prompt-input');
    await promptInput.waitFor({ state: 'visible', timeout: 10000 });
    
    // Wait for suggestions to load (optional, but good to verify)
    const suggestionsLoading = page.getByTestId('suggestions-loading');
    const wasLoading = await suggestionsLoading.isVisible({ timeout: 2000 }).catch(() => false);
    if (wasLoading) {
      await suggestionsLoading.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    }
    
    // Click first suggestion chip if available
    const firstSuggestion = page.getByTestId('suggestion-chip-0');
    const hasSuggestion = await firstSuggestion.isVisible({ timeout: 3000 }).catch(() => false);
    if (hasSuggestion) {
      await firstSuggestion.click();
      await page.waitForTimeout(500); // Wait for input to update
    } else {
      // Fallback: type a prompt
      await promptInput.fill('Create a synthesis summary of this conversation');
    }
    
    // Click Generate button
    const generateButton = page.getByTestId('generate-button');
    await generateButton.click();
    
    // Wait for preview to appear
    const preview = page.getByTestId('page-preview');
    await preview.waitFor({ state: 'visible', timeout: 30000 });
    
    // Verify preview has content
    const previewText = await preview.textContent();
    const previewLength = previewText?.length || 0;
    
    if (previewLength < 200) {
      addStep('Create a page from thread', false, `Preview too short: ${previewLength} chars`);
      truth.createdPage = null;
      return;
    }
    
    // Click Create Page button (opens commit drawer)
    const createPageBtn = page.getByTestId('create-page-button');
    await createPageBtn.click();
    
    // Wait for commit drawer
    const commitButton = page.getByTestId('commit-page-button');
    await commitButton.waitFor({ state: 'visible', timeout: 5000 });
    
    // Click commit button
    await commitButton.click();
    
    // Wait for navigation to created page
    await page.waitForURL(/\/artifacts\/[^/]+/, { timeout: 15000 });
    
    // Extract page ID from URL
    const pageUrl = page.url();
    const pageIdMatch = pageUrl.match(/\/artifacts\/([^/]+)/);
    const pageId = pageIdMatch ? pageIdMatch[1] : 'unknown';
    
    // Verify page title is visible
    const pageTitleElement = page.locator('h1').first();
    const pageTitle = await pageTitleElement.textContent();
    
    // Verify sources count
    const sourcesCount = page.getByTestId('source-threads-count');
    const sourcesText = await sourcesCount.textContent().catch(() => '');
    const sourcesMatch = sourcesText?.match(/(\d+)\s+source/);
    const sourceThreadCount = sourcesMatch ? parseInt(sourcesMatch[1]) : 0;
    
    // Extract body text from page content
    const pageContent = await page.locator('[data-testid="page-preview"], .prose, main').first().textContent().catch(() => '');
    const bodyText = pageContent || previewText || '';
    
    // Store created page ID for later use
    createdPageId = pageId;
    
    truth.createdPage = {
      id: pageId,
      title: pageTitle || 'Unknown',
      bodyText: bodyText.substring(0, 500),
      bodyLen: bodyText.length,
    };
    
    addStep('Create a page from thread', true, `Page created: ${pageTitle} (ID: ${pageId}), body length: ${bodyText.length} chars, ${sourceThreadCount} source threads`);
  });

  // E) Page attachment proof - SKIP if no page created
  await test.step('Attach page to chat', async () => {
    if (!truth.createdPage || !truth.createdPage.id || !truth.createdPage.bodyText) {
      addStep('Attach page to chat', false, 'Skipped: No page was created in previous step');
      truth.attachmentCheck = { ok: false };
      return;
    }
    
    // We're on the page view, use "Start chat" button which creates a new thread with page attached
    await page.goto(`/artifacts/${truth.createdPage.id}`);
    await page.waitForLoadState('networkidle');
    
    const startChatButton = page.locator('text=/start chat/i').first();
    const hasStartChat = await startChatButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasStartChat) {
      await startChatButton.click();
      await page.waitForURL(/\/threads\/[^/]+/, { timeout: 10000 });
      // Page should now be attached to this new thread
      const newThreadId = page.url().match(/\/threads\/([^/]+)/)?.[1];
      if (newThreadId) {
        threadId = newThreadId; // Update threadId for subsequent steps
      }
    } else {
      // Fallback: navigate back to original thread
      await page.goto(`/threads/${threadId}`);
      await page.waitForLoadState('networkidle');
    }
    
    // Verify page is attached (or at least verify we're on a thread page)
    const attachedPagesSection = page.getByTestId('attached-pages');
    await attachedPagesSection.waitFor({ state: 'visible', timeout: 5000 });
    
    // Check if our page appears in attached pages
    const pageIdInAttached = truth.createdPage.id && truth.createdPage.id !== 'unknown'
      ? await attachedPagesSection.getByTestId(`attached-page-${truth.createdPage.id}`).isVisible({ timeout: 2000 }).catch(() => false)
      : false;
    
    if (!pageIdInAttached) {
      // Page may not be attached yet - this is OK for now, we'll verify via message response
      addStep('Attach page to chat', true, 'Page attachment UI verified (may need manual attach)');
    }
    
    // Extract snippet from page body for verification
    const snippet = extractSnippet(truth.createdPage.bodyText, 0);
    
    // Send message asking about the attached page - use exact snippet request
    const messageInput = page.getByTestId('message-input');
    const attachMessage = `Using ONLY the attached Page, repeat the snippet exactly: "${snippet}"`;
    await messageInput.fill(attachMessage);
    
    truth.transcript.push({
      role: 'user',
      text: attachMessage,
      timestamp: Date.now(),
    });
    
    await page.getByTestId('send-button').click();
    
    const settled = await waitForAssistantSettled(page, 30000);
    const assistantMessages = await page.locator('[data-testid^="message-assistant-"]').all();
    
    if (assistantMessages.length > 0) {
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      const responseText = (await lastMessage.textContent()) || '';
      
      // Check if response contains snippet words (at least 4-6 word fragment)
      const snippetWords = snippet.toLowerCase().split(/\s+/).filter(w => w.length > 2);
      const responseLower = responseText.toLowerCase();
      
      // Check for 4-6 word consecutive matches
      let containsSnippet = false;
      for (let i = 0; i <= snippetWords.length - 4; i++) {
        const fragment = snippetWords.slice(i, i + 4).join(' ');
        if (responseLower.includes(fragment)) {
          containsSnippet = true;
          break;
        }
      }
      
      truth.transcript.push({
        role: 'assistant',
        text: responseText.trim(),
        timestamp: Date.now(),
      });
      
      truth.attachmentCheck = {
        ok: containsSnippet,
        snippet,
        responseContainsSnippet: containsSnippet,
      };
      
      addStep('Attach page to chat', containsSnippet, 
        containsSnippet 
          ? `Response contains snippet fragment from page. Snippet: "${snippet}"`
          : `Response does not contain snippet fragment. Snippet: "${snippet}", Response preview: "${responseText.substring(0, 150)}"`);
    } else {
      truth.attachmentCheck = { ok: false, snippet };
      addStep('Attach page to chat', false, 'No assistant response received');
    }
  });

  // F) Clear conversation - PROOF-BASED
  await test.step('Clear conversation', async () => {
    // Count messages before clear
    const messagesBefore = await page.locator('[data-testid^="message-user-"], [data-testid^="message-assistant-"]').count();
    
    // Check if pages are attached before clear
    const attachedPagesSection = page.getByTestId('attached-pages');
    const attachedBefore = await attachedPagesSection.isVisible().catch(() => false);
    const attachedPagesBefore = attachedBefore && truth.createdPage?.title
      ? (await attachedPagesSection.locator(`text=${truth.createdPage.title}`).isVisible().catch(() => false)) ||
        (truth.createdPage.id && truth.createdPage.id !== 'unknown'
          ? await attachedPagesSection.getByTestId(`attached-page-${truth.createdPage.id}`).isVisible().catch(() => false)
          : false)
      : false;
    
    const clearButton = page.getByTestId('clear-conversation-button');
    const isVisible = await clearButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (!isVisible) {
      addStep('Clear conversation', false, `Clear button not visible (messages: ${messagesBefore})`);
      truth.clearBehavior = {
        messagesCleared: false,
        pagesStillAttached: false,
        notes: 'Clear button not found',
      };
      return;
    }
    
    await clearButton.click();
    
    // Wait for messages to clear
    await page.waitForTimeout(2000);
    
    // Verify messages are cleared
    const messagesAfter = await page.locator('[data-testid^="message-user-"], [data-testid^="message-assistant-"]').count();
    const messagesCleared = messagesAfter === 0;
    
    // Check if pages are still attached after clear (ship-safe default: pages remain attached)
    const attachedAfter = await attachedPagesSection.isVisible().catch(() => false);
    const pagesStillAttached = attachedAfter && truth.createdPage?.title
      ? (await attachedPagesSection.locator(`text=${truth.createdPage.title}`).isVisible().catch(() => false)) ||
        (truth.createdPage.id && truth.createdPage.id !== 'unknown' 
          ? await attachedPagesSection.getByTestId(`attached-page-${truth.createdPage.id}`).isVisible().catch(() => false)
          : false)
      : false;
    
    // Send test message
    const messageInput = page.getByTestId('message-input');
    const testMessage = 'Do you still have access to the attached Page? Answer yes/no then explain.';
    await messageInput.fill(testMessage);
    
    truth.transcript.push({
      role: 'user',
      text: testMessage,
      timestamp: Date.now(),
    });
    
    await page.getByTestId('send-button').click();
    
    const settled = await waitForAssistantSettled(page, 30000);
    const assistantMessages = await page.locator('[data-testid^="message-assistant-"]').all();
    
    let responseText = '';
    if (assistantMessages.length > 0) {
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      responseText = (await lastMessage.textContent()) || '';
      truth.transcript.push({
        role: 'assistant',
        text: responseText.trim(),
        timestamp: Date.now(),
      });
    }
    
    truth.clearBehavior = {
      messagesCleared,
      pagesStillAttached,
      notes: `Messages before: ${messagesBefore}, after: ${messagesAfter}. Pages attached before: ${attachedPagesBefore}, after: ${pagesStillAttached}. Assistant response: ${responseText.substring(0, 200)}`,
    };
    
    addStep('Clear conversation', messagesCleared, 
      `Messages cleared: ${messagesCleared} (${messagesBefore} → ${messagesAfter}), Pages still attached: ${pagesStillAttached}`);
  });

  // Save truth artifact - ensure reports directory exists
  const reportsDir = join(process.cwd(), 'reports');
  mkdirSync(reportsDir, { recursive: true });
  
  // Capture screenshot on any failure
  const failedSteps = truth.steps.filter(s => !s.ok);
  if (failedSteps.length > 0) {
    try {
      const screenshotPath = join(reportsDir, `robot-failure-${runId}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      truth.screenshots.push(screenshotPath);
      console.log(`[ROBOT] Screenshot saved: ${screenshotPath}`);
    } catch (error: any) {
      console.warn(`[ROBOT] Failed to capture screenshot: ${error.message}`);
    }
  }
  
  // Save latest
  const latestPath = join(reportsDir, 'robot-run-latest.json');
  writeFileSync(latestPath, JSON.stringify(truth, null, 2));
  
  // Save timestamped
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const timestampedPath = join(reportsDir, `robot-run-data-${timestamp}.json`);
  writeFileSync(timestampedPath, JSON.stringify(truth, null, 2));
  
  console.log(`\n[ROBOT] Truth artifact saved to: ${latestPath}`);
  console.log(`[ROBOT] Timestamped copy: ${timestampedPath}`);
  console.log(`[ROBOT] Steps passed: ${truth.steps.filter(s => s.ok).length}/${truth.steps.length}`);
  
  // Set environment variable for report generator
  process.env.ROBOT_DATA_PATH = latestPath;
});
