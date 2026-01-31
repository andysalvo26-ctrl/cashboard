import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const THREADS_FILE = path.join(process.cwd(), 'threads.json');
const MESSAGES_FILE = path.join(process.cwd(), 'messages.json');
const ARTIFACTS_FILE = path.join(process.cwd(), 'artifacts.json');
const ARTIFACT_ITEMS_FILE = path.join(process.cwd(), 'artifact_items.json');

export async function POST() {
  try {
    const files = [THREADS_FILE, MESSAGES_FILE, ARTIFACTS_FILE, ARTIFACT_ITEMS_FILE];
    
    for (const file of files) {
      try {
        await fs.unlink(file);
      } catch (error: any) {
        // Ignore if file doesn't exist
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
    
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[V3-SETTINGS-RESET-API] Error:', error);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to reset data' },
      { status: 500 }
    );
  }
}
