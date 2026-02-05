import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';

/**
 * Clear all data for the authenticated user.
 * 
 * Deletion order (FK-safe):
 * 1. messages (references threads)
 * 2. thread_sources (references threads and sources)
 * 3. source_threads (references sources and threads)
 * 4. sources
 * 5. threads
 * 
 * RLS policies ensure we can only delete our own rows.
 */
export async function POST() {
  try {
    // Require authentication
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const supabase = await createClient();
    const userId = user.id;
    
    // Track deletion counts for dev logging
    const counts: Record<string, number> = {};

    // 1. Delete messages (FK → threads)
    const { data: deletedMessages, error: msgError } = await supabase
      .from('messages')
      .delete()
      .eq('user_id', userId)
      .select('id');
    
    if (msgError) {
      console.error('[RESET] Error deleting messages:', msgError);
      throw msgError;
    }
    counts.messages = deletedMessages?.length || 0;

    // 2. Delete thread_sources (FK → threads, sources)
    const { data: deletedThreadSources, error: tsError } = await supabase
      .from('thread_sources')
      .delete()
      .eq('user_id', userId)
      .select('id');
    
    if (tsError) {
      console.error('[RESET] Error deleting thread_sources:', tsError);
      throw tsError;
    }
    counts.thread_sources = deletedThreadSources?.length || 0;

    // 3. Delete source_threads (FK → sources, threads)
    const { data: deletedSourceThreads, error: stError } = await supabase
      .from('source_threads')
      .delete()
      .eq('user_id', userId)
      .select('id');
    
    if (stError) {
      console.error('[RESET] Error deleting source_threads:', stError);
      throw stError;
    }
    counts.source_threads = deletedSourceThreads?.length || 0;

    // 4. Delete sources
    const { data: deletedSources, error: srcError } = await supabase
      .from('sources')
      .delete()
      .eq('user_id', userId)
      .select('id');
    
    if (srcError) {
      console.error('[RESET] Error deleting sources:', srcError);
      throw srcError;
    }
    counts.sources = deletedSources?.length || 0;

    // 5. Delete threads
    const { data: deletedThreads, error: thrError } = await supabase
      .from('threads')
      .delete()
      .eq('user_id', userId)
      .select('id');
    
    if (thrError) {
      console.error('[RESET] Error deleting threads:', thrError);
      throw thrError;
    }
    counts.threads = deletedThreads?.length || 0;

    // Dev-only logging
    if (process.env.NODE_ENV !== 'production') {
      console.log('[RESET] Data cleared for user:', userId);
      console.log('[RESET] Deleted counts:', counts);
    }

    return NextResponse.json({ 
      ok: true,
      // Include counts in dev only
      ...(process.env.NODE_ENV !== 'production' ? { deleted: counts } : {}),
    });
  } catch (error: any) {
    console.error('[RESET] Error:', error);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to reset data' },
      { status: 500 }
    );
  }
}
