import path from 'path';
import { z } from 'zod';
import { safeRead, safeWrite } from './safe-fs';

const THREADS_FILE = path.join(process.cwd(), 'threads.json');
const MESSAGES_FILE = path.join(process.cwd(), 'messages.json');

export interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number; // Kept for backward compatibility, but not used for sorting
  lastActivityAt: number; // Last time a message was added (used for sorting)
  summary?: string; // Plain-text summary (3-5 sentences, nullable)
  embedding?: number[]; // Vector embedding (nullable, optional)
  attachedPageIds?: string[]; // Array of artifact/page IDs for Flow B
  archived?: boolean; // Soft delete flag (defaults to false)
  modelPreset?: 'fast' | 'balanced' | 'deep'; // Model preset for this thread (affects future messages only)
  model?: string; // DEPRECATED: Legacy field, kept for migration only. Use modelPreset instead.
}

export interface Message {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

interface ThreadsData {
  [threadId: string]: Thread;
}

interface MessagesData {
  [messageId: string]: Message;
}

// Zod schemas for validation
const ThreadSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  lastActivityAt: z.number(),
  summary: z.string().optional(),
  embedding: z.array(z.number()).optional(),
  attachedPageIds: z.array(z.string()).optional(),
  archived: z.boolean().optional(),
  modelPreset: z.enum(['fast', 'balanced', 'deep']).optional(),
  model: z.string().optional(), // Legacy field
}).passthrough(); // Allow extra fields for backward compatibility

const MessageSchema = z.object({
  id: z.string(),
  threadId: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  createdAt: z.number(),
}).passthrough();

const ThreadsDataSchema = z.record(z.string(), ThreadSchema);
const MessagesDataSchema = z.record(z.string(), MessageSchema);

async function readThreads(): Promise<ThreadsData> {
  return safeRead(THREADS_FILE, ThreadsDataSchema, {});
}

async function writeThreads(threads: ThreadsData): Promise<void> {
  await safeWrite(THREADS_FILE, JSON.stringify(threads, null, 2));
}

async function readMessages(): Promise<MessagesData> {
  return safeRead(MESSAGES_FILE, MessagesDataSchema, {});
}

export async function getAllMessages(): Promise<Message[]> {
  const messages = await readMessages();
  return Object.values(messages).sort((a, b) => a.createdAt - b.createdAt);
}

async function writeMessages(messages: MessagesData): Promise<void> {
  await safeWrite(MESSAGES_FILE, JSON.stringify(messages, null, 2));
}

export async function createThread(title?: string, attachedPageIds?: string[], modelPreset?: 'fast' | 'balanced' | 'deep'): Promise<Thread> {
  const threadId = `thread_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = Date.now();
  
  const thread: Thread = {
    id: threadId,
    title: title || 'New chat',
    createdAt: now,
    updatedAt: now, // Kept for backward compatibility
    lastActivityAt: now, // Set on creation
    archived: false, // New threads are not archived
    attachedPageIds: attachedPageIds && attachedPageIds.length > 0 ? attachedPageIds : undefined,
    modelPreset: modelPreset || 'balanced', // Default to balanced
  };

  console.log(`[THREADS] Creating thread:`, { 
    id: threadId, 
    title: thread.title,
    attachedPageIds: thread.attachedPageIds || 'none'
  });

  const threads = await readThreads();
  threads[threadId] = thread;
  await writeThreads(threads);

  return thread;
}

export async function getThread(threadId: string): Promise<Thread | null> {
  const threads = await readThreads();
  return threads[threadId] || null;
}

export async function getAllThreads(includeArchived: boolean = false): Promise<Thread[]> {
  const threads = await readThreads();
  
  // Import migration helper once
  const { mapLegacyModelToPreset } = await import('./ai/model-presets');
  
  // Migration: ensure lastActivityAt, archived, and modelPreset exist for all threads
  let needsMigration = false;
  for (const threadId in threads) {
    const thread = threads[threadId];
    if (!thread.lastActivityAt) {
      // Migrate: use updatedAt if available, otherwise createdAt
      thread.lastActivityAt = thread.updatedAt || thread.createdAt;
      needsMigration = true;
    }
    if (thread.archived === undefined) {
      // Migrate: set archived to false if missing
      thread.archived = false;
      needsMigration = true;
    }
    // Migrate legacy model field to modelPreset
    if (!thread.modelPreset && thread.model) {
      thread.modelPreset = mapLegacyModelToPreset(thread.model);
      // Delete legacy model field (don't re-persist it)
      delete thread.model;
      needsMigration = true;
    }
    // Ensure modelPreset exists (default to balanced)
    if (!thread.modelPreset) {
      thread.modelPreset = 'balanced';
      needsMigration = true;
    }
  }
  
  // Write back if migration was needed
  if (needsMigration) {
    await writeThreads(threads);
  }
  
  // Filter archived threads unless includeArchived is true
  const filtered = includeArchived 
    ? Object.values(threads)
    : Object.values(threads).filter(t => !t.archived);
  
  // Sort by lastActivityAt desc, fallback to createdAt
  return filtered.sort((a, b) => {
    const aTime = a.lastActivityAt || a.createdAt;
    const bTime = b.lastActivityAt || b.createdAt;
    return bTime - aTime;
  });
}

export async function addMessage(
  threadId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<Message> {
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const message: Message = {
    id: messageId,
    threadId,
    role,
    content,
    createdAt: Date.now(),
  };

  console.log(`[THREADS] Adding message to thread ${threadId}:`, { role, contentLength: content.length });

  const messages = await readMessages();
  messages[messageId] = message;
  await writeMessages(messages);

  // Update thread lastActivityAt (message activity)
  const threads = await readThreads();
  if (threads[threadId]) {
    const now = Date.now();
    threads[threadId].lastActivityAt = now;
    threads[threadId].updatedAt = now; // Keep updatedAt for backward compatibility
    await writeThreads(threads);
  }

  return message;
}

export async function getThreadMessages(threadId: string): Promise<Message[]> {
  const messages = await readMessages();
  return Object.values(messages)
    .filter(msg => msg.threadId === threadId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

/**
 * Delete all messages for a thread
 */
export async function clearThreadMessages(threadId: string): Promise<void> {
  const messages = await readMessages();
  const filtered = Object.fromEntries(
    Object.entries(messages).filter(([_, msg]) => msg.threadId !== threadId)
  );
  await writeMessages(filtered);
  console.log(`[THREADS] Cleared all messages for thread ${threadId}`);
}

/**
 * Generate a thread title from the first user message
 * Heuristic: first 6-10 words, strip punctuation, capitalize first letter
 */
export function generateThreadTitle(firstMessage: string): string {
  // Remove punctuation and split into words
  const words = firstMessage
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 0)
    .slice(0, 10); // Take first 10 words max
  
  if (words.length === 0) {
    return 'New chat';
  }
  
  // Take 6-10 words (prefer 8, but adjust based on available words)
  const titleWords = words.slice(0, Math.min(8, words.length));
  const title = titleWords.join(' ');
  
  // Capitalize first letter
  return title.charAt(0).toUpperCase() + title.slice(1).toLowerCase();
}

/**
 * Update thread title
 * Does NOT update lastActivityAt (rename should not affect sorting)
 */
export async function updateThreadTitle(threadId: string, newTitle: string): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) {
    return null;
  }
  
  threads[threadId].title = newTitle.trim() || 'New chat';
  threads[threadId].updatedAt = Date.now(); // Update updatedAt for backward compatibility, but NOT lastActivityAt
  await writeThreads(threads);
  
  return threads[threadId];
}

/**
 * Update thread model preset
 * Does NOT update lastActivityAt (preset change should not affect sorting)
 */
export async function updateThreadPreset(threadId: string, modelPreset: 'fast' | 'balanced' | 'deep' | null): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) {
    return null;
  }
  
  if (modelPreset === null) {
    threads[threadId].modelPreset = 'balanced'; // Default to balanced
  } else {
    threads[threadId].modelPreset = modelPreset;
  }
  // Clean up legacy model field if present
  if (threads[threadId].model) {
    delete threads[threadId].model;
  }
  threads[threadId].updatedAt = Date.now(); // Update updatedAt but NOT lastActivityAt
  await writeThreads(threads);
  
  return threads[threadId];
}

export async function archiveThread(threadId: string): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) {
    return null;
  }
  
  threads[threadId].archived = true;
  threads[threadId].updatedAt = Date.now(); // Update updatedAt but NOT lastActivityAt
  await writeThreads(threads);
  
  return threads[threadId];
}

export async function unarchiveThread(threadId: string): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) {
    return null;
  }
  
  threads[threadId].archived = false;
  threads[threadId].updatedAt = Date.now(); // Update updatedAt but NOT lastActivityAt
  await writeThreads(threads);
  
  return threads[threadId];
}

/**
 * Update thread summary
 */
export async function updateThreadSummary(threadId: string, summary: string | null): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) {
    return null;
  }
  
  if (summary === null) {
    delete threads[threadId].summary;
  } else {
    threads[threadId].summary = summary;
  }
  threads[threadId].updatedAt = Date.now();
  await writeThreads(threads);
  
  return threads[threadId];
}

/**
 * Update thread embedding
 */
export async function updateThreadEmbedding(threadId: string, embedding: number[] | null): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) {
    return null;
  }
  
  if (embedding === null) {
    delete threads[threadId].embedding;
  } else {
    threads[threadId].embedding = embedding;
  }
  threads[threadId].updatedAt = Date.now();
  await writeThreads(threads);
  
  return threads[threadId];
}
