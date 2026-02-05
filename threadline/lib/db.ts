/**
 * Supabase Database Access Layer
 * All functions require user_id for multi-tenant isolation
 */

import { createClient } from './supabase/server';

// ==================== TYPES ====================

export interface DbThread {
  id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
  summary: string | null;
  archived: boolean;
}

export interface DbMessage {
  id: string;
  user_id: string;
  thread_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface DbSource {
  id: string;
  user_id: string;
  title: string | null;
  page_draft: any;
  created_at: string;
  updated_at: string;
}

// ==================== THREADS ====================

export async function listThreads(userId: string, includeArchived = false): Promise<DbThread[]> {
  const supabase = await createClient();
  
  let query = supabase
    .from('threads')
    .select('*')
    .eq('user_id', userId)
    .order('last_activity_at', { ascending: false });
  
  if (!includeArchived) {
    query = query.eq('archived', false);
  }
  
  const { data, error } = await query;
  
  if (error) {
    console.error('[DB] Error listing threads:', error);
    throw error;
  }
  
  return data || [];
}

export async function createThread(userId: string, title?: string): Promise<DbThread> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('threads')
    .insert({
      user_id: userId,
      title: title || 'New chat',
      archived: false,
    })
    .select()
    .single();
  
  if (error) {
    console.error('[DB] Error creating thread:', error);
    throw error;
  }
  
  return data;
}

export async function getThread(userId: string, threadId: string): Promise<DbThread | null> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('threads')
    .select('*')
    .eq('id', threadId)
    .eq('user_id', userId)
    .single();
  
  if (error) {
    if (error.code === 'PGRST116') {
      // No rows returned
      return null;
    }
    console.error('[DB] Error getting thread:', error);
    throw error;
  }
  
  return data;
}

export async function updateThread(
  userId: string, 
  threadId: string, 
  updates: Partial<Pick<DbThread, 'title' | 'summary' | 'archived'>>
): Promise<DbThread | null> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('threads')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', threadId)
    .eq('user_id', userId)
    .select()
    .single();
  
  if (error) {
    console.error('[DB] Error updating thread:', error);
    throw error;
  }
  
  return data;
}

/**
 * Update thread summary (for background job)
 */
export async function updateThreadSummary(threadId: string, summary: string): Promise<void> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from('threads')
    .update({
      summary,
      updated_at: new Date().toISOString(),
    })
    .eq('id', threadId);
  
  if (error) {
    console.error('[DB] Error updating thread summary:', error);
    throw error;
  }
}

/**
 * Get thread by ID only (for background jobs that don't have user context)
 */
export async function getThreadById(threadId: string): Promise<DbThread | null> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('threads')
    .select('*')
    .eq('id', threadId)
    .single();
  
  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    console.error('[DB] Error getting thread by ID:', error);
    throw error;
  }
  
  return data;
}

/**
 * Get messages for thread by ID only (for background jobs)
 */
export async function getThreadMessagesById(threadId: string): Promise<DbMessage[]> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true });
  
  if (error) {
    console.error('[DB] Error getting thread messages by ID:', error);
    throw error;
  }
  
  return data || [];
}

export async function touchThreadActivity(userId: string, threadId: string): Promise<void> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from('threads')
    .update({
      last_activity_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', threadId)
    .eq('user_id', userId);
  
  if (error) {
    console.error('[DB] Error touching thread activity:', error);
    // Don't throw - this is not critical
  }
}

/**
 * Returns the most recent thread for this user, or creates one if none exist
 */
export async function ensureFirstThread(userId: string): Promise<DbThread> {
  const threads = await listThreads(userId, false);
  
  if (threads.length > 0) {
    return threads[0]; // Already sorted by last_activity_at desc
  }
  
  // No threads exist, create one
  return await createThread(userId, 'New chat');
}

// ==================== MESSAGES ====================

export async function listMessages(userId: string, threadId: string): Promise<DbMessage[]> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('thread_id', threadId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  
  if (error) {
    console.error('[DB] Error listing messages:', error);
    throw error;
  }
  
  return data || [];
}

export async function addMessage(
  userId: string,
  threadId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<DbMessage> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('messages')
    .insert({
      user_id: userId,
      thread_id: threadId,
      role,
      content,
    })
    .select()
    .single();
  
  if (error) {
    console.error('[DB] Error adding message:', error);
    throw error;
  }
  
  // Touch thread activity
  await touchThreadActivity(userId, threadId);
  
  return data;
}

export async function countMessages(userId: string, threadId: string): Promise<number> {
  const supabase = await createClient();
  
  const { count, error } = await supabase
    .from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('thread_id', threadId)
    .eq('user_id', userId);
  
  if (error) {
    console.error('[DB] Error counting messages:', error);
    throw error;
  }
  
  return count || 0;
}

// ==================== SOURCES ====================

export async function listSources(userId: string): Promise<DbSource[]> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  
  if (error) {
    console.error('[DB] Error listing sources:', error);
    throw error;
  }
  
  return data || [];
}

export async function getSource(userId: string, sourceId: string): Promise<DbSource | null> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .eq('id', sourceId)
    .eq('user_id', userId)
    .single();
  
  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    console.error('[DB] Error getting source:', error);
    throw error;
  }
  
  return data;
}

export async function createSource(
  userId: string,
  title: string,
  pageDraft: any,
  sourceThreadIds?: string[]
): Promise<DbSource> {
  const supabase = await createClient();
  
  // Insert source
  const { data: source, error: sourceError } = await supabase
    .from('sources')
    .insert({
      user_id: userId,
      title,
      page_draft: pageDraft,
    })
    .select()
    .single();
  
  if (sourceError) {
    console.error('[DB] Error creating source:', sourceError);
    throw sourceError;
  }
  
  // Link source to threads if provided
  if (sourceThreadIds && sourceThreadIds.length > 0) {
    const links = sourceThreadIds.map(threadId => ({
      user_id: userId,
      source_id: source.id,
      thread_id: threadId,
    }));
    
    const { error: linkError } = await supabase
      .from('source_threads')
      .insert(links);
    
    if (linkError) {
      console.error('[DB] Error linking source to threads:', linkError);
      // Don't throw - source was created
    }
  }
  
  return source;
}

// ==================== THREAD-SOURCE ATTACHMENTS ====================

export async function attachSourceToThread(
  userId: string,
  threadId: string,
  sourceId: string
): Promise<void> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from('thread_sources')
    .upsert({
      user_id: userId,
      thread_id: threadId,
      source_id: sourceId,
    });
  
  if (error) {
    console.error('[DB] Error attaching source to thread:', error);
    throw error;
  }
}

export async function getAttachedSources(userId: string, threadId: string): Promise<DbSource[]> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('thread_sources')
    .select('source_id, sources(*)')
    .eq('thread_id', threadId)
    .eq('user_id', userId);
  
  if (error) {
    console.error('[DB] Error getting attached sources:', error);
    throw error;
  }
  
  // Extract the sources from the join
  return (data || []).map((row: any) => row.sources).filter(Boolean);
}

// ==================== TITLE GENERATION ====================

export function generateThreadTitle(content: string): string {
  // Simple title generation from first message
  const firstLine = content.split('\n')[0].trim();
  if (firstLine.length <= 50) {
    return firstLine || 'New chat';
  }
  return firstLine.substring(0, 47) + '...';
}
