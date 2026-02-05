/**
 * Utility functions for thread creation actions
 * Shared between page view and post-create modal
 */

export interface CreateThreadResult {
  ok: boolean;
  thread?: { id: string };
  error?: string;
}

/**
 * Create a new thread with optional page attachment
 */
export async function createThreadWithPage(
  pageId?: string
): Promise<CreateThreadResult> {
  try {
    const response = await fetch('/api/threads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(pageId ? { attachedPageIds: [pageId] } : {}),
      }),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('[THREAD-ACTIONS] Error creating thread:', error);
    return {
      ok: false,
      error: 'Failed to create thread. Please try again.',
    };
  }
}

/**
 * Create a new blank thread
 */
export async function createBlankThread(): Promise<CreateThreadResult> {
  return createThreadWithPage(undefined);
}
