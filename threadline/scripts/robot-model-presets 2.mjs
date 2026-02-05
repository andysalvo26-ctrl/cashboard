#!/usr/bin/env node

/**
 * Robot test for model preset functionality
 * Tests: create thread with preset, change preset, send message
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

async function main() {
  console.log('[ROBOT] Starting model preset tests...\n');
  
  try {
    // Test 1: Create thread with preset
    console.log('[ROBOT] Test 1: Create thread with "fast" preset');
    const createResult = await fetchJSON(`${BASE_URL}/api/threads`, {
      method: 'POST',
      body: JSON.stringify({ modelPreset: 'fast' }),
    });
    
    if (!createResult.ok || !createResult.thread) {
      throw new Error('Failed to create thread');
    }
    
    const threadId = createResult.thread.id;
    console.log(`[ROBOT] ✓ Created thread ${threadId} with preset: ${createResult.thread.modelPreset}`);
    
    if (createResult.thread.modelPreset !== 'fast') {
      throw new Error(`Expected preset "fast", got "${createResult.thread.modelPreset}"`);
    }
    
    // Test 2: Change preset
    console.log('\n[ROBOT] Test 2: Change preset to "deep"');
    const updateResult = await fetchJSON(`${BASE_URL}/api/threads/${threadId}`, {
      method: 'PATCH',
      body: JSON.stringify({ modelPreset: 'deep' }),
    });
    
    if (!updateResult.ok || !updateResult.thread) {
      throw new Error('Failed to update preset');
    }
    
    console.log(`[ROBOT] ✓ Updated preset to: ${updateResult.thread.modelPreset}`);
    
    if (updateResult.thread.modelPreset !== 'deep') {
      throw new Error(`Expected preset "deep", got "${updateResult.thread.modelPreset}"`);
    }
    
    // Test 3: Send message (non-streaming)
    console.log('\n[ROBOT] Test 3: Send message (should use "deep" preset)');
    const messageResult = await fetchJSON(`${BASE_URL}/api/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ 
        content: 'Say "test passed" if you can read this.',
        role: 'user',
      }),
    });
    
    if (!messageResult.ok || !messageResult.messages) {
      throw new Error('Failed to send message');
    }
    
    console.log(`[ROBOT] ✓ Message sent, received ${messageResult.messages.length} messages`);
    
    // Test 4: Verify preset persists
    console.log('\n[ROBOT] Test 4: Verify preset persists after refresh');
    const getResult = await fetchJSON(`${BASE_URL}/api/threads/${threadId}`);
    
    if (!getResult.ok || !getResult.thread) {
      throw new Error('Failed to get thread');
    }
    
    console.log(`[ROBOT] ✓ Preset persisted: ${getResult.thread.modelPreset}`);
    
    if (getResult.thread.modelPreset !== 'deep') {
      throw new Error(`Expected preset "deep" after refresh, got "${getResult.thread.modelPreset}"`);
    }
    
    // Test 5: Test all presets
    console.log('\n[ROBOT] Test 5: Test all presets');
    const presets = ['fast', 'balanced', 'deep'];
    
    for (const preset of presets) {
      await fetchJSON(`${BASE_URL}/api/threads/${threadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ modelPreset: preset }),
      });
      
      const verifyResult = await fetchJSON(`${BASE_URL}/api/threads/${threadId}`);
      if (verifyResult.thread.modelPreset !== preset) {
        throw new Error(`Preset "${preset}" not set correctly`);
      }
      console.log(`[ROBOT] ✓ Preset "${preset}" works`);
    }
    
    console.log('\n[ROBOT] ✅ All tests passed!');
    process.exit(0);
    
  } catch (error) {
    console.error('\n[ROBOT] ❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

main();
