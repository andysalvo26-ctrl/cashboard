#!/usr/bin/env node

/**
 * Robot smoke test for model presets (Fast/Balanced/Deep)
 * Tests: create thread per preset, send non-stream message, send stream message
 * Verifies: no temperature/parameter errors, all presets work
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

async function fetchJSON(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`HTTP ${response.status}: ${text}`);
  }

  return response.json();
}

async function testPreset(preset, testName) {
  console.log(`\n[TEST] ${testName} - Preset: ${preset}`);
  
  try {
    // Create thread with preset
    const createResult = await fetchJSON(`${BASE_URL}/api/threads`, {
      method: 'POST',
      body: JSON.stringify({ modelPreset: preset }),
    });

    if (!createResult.ok || !createResult.thread) {
      throw new Error('Failed to create thread');
    }

    const threadId = createResult.thread.id;
    console.log(`  ✓ Created thread ${threadId}`);

    // Test non-stream message
    console.log(`  [NON-STREAM] Sending message...`);
    const nonStreamResult = await fetchJSON(`${BASE_URL}/api/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content: 'Say "test passed" if you can read this.',
        role: 'user',
      }),
    });

    if (!nonStreamResult.ok || !nonStreamResult.messages || nonStreamResult.messages.length < 2) {
      throw new Error('Non-stream message failed');
    }

    const assistantMsg = nonStreamResult.messages.find(m => m.role === 'assistant');
    if (!assistantMsg || !assistantMsg.content) {
      throw new Error('No assistant response in non-stream');
    }

    console.log(`  ✓ Non-stream: ${assistantMsg.content.substring(0, 50)}...`);

    // Test stream message
    console.log(`  [STREAM] Sending message...`);
    const streamResponse = await fetch(`${BASE_URL}/api/threads/${threadId}/messages/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content: 'Say "stream test passed" if you can read this.',
      }),
    });

    if (!streamResponse.ok) {
      const text = await streamResponse.text();
      throw new Error(`Stream HTTP ${streamResponse.status}: ${text}`);
    }

    const reader = streamResponse.body.getReader();
    const decoder = new TextDecoder();
    let streamContent = '';
    let eventCount = 0;
    let hasError = false;
    let hasDone = false;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            const eventType = line.substring(7).trim();
            if (eventType === 'error') {
              hasError = true;
            } else if (eventType === 'done') {
              hasDone = true;
            }
            eventCount++;
          } else if (line.startsWith('data: ')) {
            const data = line.substring(6).trim();
            if (data && !data.startsWith('{')) {
              // Token data
              try {
                const parsed = JSON.parse(data);
                if (parsed.token) {
                  streamContent += parsed.token;
                }
              } catch (e) {
                // Ignore parse errors for non-JSON data
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    if (hasError) {
      throw new Error('Stream returned error event');
    }

    if (!hasDone && streamContent.length === 0) {
      throw new Error('Stream completed without content or done event');
    }

    console.log(`  ✓ Stream: received ${eventCount} events, ${streamContent.length} chars`);

    return { preset, threadId, nonStreamOk: true, streamOk: true };

  } catch (error) {
    console.error(`  ❌ FAILED: ${error.message}`);
    return { preset, threadId: null, nonStreamOk: false, streamOk: false, error: error.message };
  }
}

async function main() {
  console.log('[ROBOT] Starting preset smoke tests...\n');
  console.log(`[ROBOT] Base URL: ${BASE_URL}`);

  const presets = ['fast', 'balanced', 'deep'];
  const results = [];

  for (const preset of presets) {
    const result = await testPreset(preset, `Preset: ${preset}`);
    results.push(result);
  }

  console.log('\n[ROBOT] Test Summary:');
  console.log('─'.repeat(60));
  
  let allPassed = true;
  for (const result of results) {
    const status = (result.nonStreamOk && result.streamOk) ? 'PASS' : 'FAIL';
    const icon = status === 'PASS' ? '✓' : '✗';
    console.log(`${icon} ${result.preset.padEnd(10)} | Non-stream: ${result.nonStreamOk ? 'OK' : 'FAIL'} | Stream: ${result.streamOk ? 'OK' : 'FAIL'}`);
    if (result.error) {
      console.log(`    Error: ${result.error}`);
    }
    if (!result.nonStreamOk || !result.streamOk) {
      allPassed = false;
    }
  }

  console.log('─'.repeat(60));

  if (allPassed) {
    console.log('\n[ROBOT] ✅ All preset tests passed!');
    process.exit(0);
  } else {
    console.log('\n[ROBOT] ❌ Some preset tests failed');
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('\n[ROBOT] ❌ Fatal error:', error.message);
  console.error(error.stack);
  process.exit(1);
});
