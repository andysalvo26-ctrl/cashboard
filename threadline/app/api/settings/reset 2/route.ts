import { NextResponse } from 'next/server';
import { unlink } from 'fs/promises';
import path from 'path';

/**
 * Reset all local data stores
 * Deletes threads.json, messages.json, artifacts.json, artifact_items.json
 */
export async function POST() {
  try {
    const filesToDelete = [
      path.join(process.cwd(), 'threads.json'),
      path.join(process.cwd(), 'messages.json'),
      path.join(process.cwd(), 'artifacts.json'),
      path.join(process.cwd(), 'artifact_items.json'),
    ];

    // Delete files (ignore errors if they don't exist)
    const deletePromises = filesToDelete.map(file =>
      unlink(file).catch(() => {
        // File doesn't exist, that's fine
      })
    );

    await Promise.all(deletePromises);

    console.log('[SETTINGS-RESET] All local data files deleted');

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[SETTINGS-RESET] Error resetting data:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to reset data' },
      { status: 500 }
    );
  }
}
