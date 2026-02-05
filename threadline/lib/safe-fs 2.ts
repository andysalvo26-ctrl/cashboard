import { promises as fs } from 'fs';
import path from 'path';
import { z } from 'zod';

// Simple in-process mutex per file
const mutexes = new Map<string, Promise<void>>();

/**
 * Atomic write: write to temp file then rename (atomic on most filesystems)
 */
async function atomicWrite(filePath: string, content: string): Promise<void> {
  const tempPath = `${filePath}.tmp.${Date.now()}.${Math.random().toString(36).substr(2, 9)}`;
  
  try {
    // Write to temp file
    await fs.writeFile(tempPath, content, 'utf-8');
    // Atomic rename
    await fs.rename(tempPath, filePath);
  } catch (error) {
    // Clean up temp file on error
    try {
      await fs.unlink(tempPath);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

/**
 * Get or create mutex for a file
 */
function getMutex(filePath: string): Promise<void> {
  let mutex = mutexes.get(filePath);
  if (!mutex) {
    mutex = Promise.resolve();
    mutexes.set(filePath, mutex);
  }
  return mutex;
}

/**
 * Set mutex for a file (used to chain operations)
 */
function setMutex(filePath: string, promise: Promise<void>): void {
  mutexes.set(filePath, promise);
}

/**
 * Safe read with Zod validation and fallback
 */
export async function safeRead<T>(
  filePath: string,
  schema: z.ZodSchema<T>,
  fallback: T
): Promise<T> {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(data);
    const validated = schema.parse(parsed);
    return validated;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      // File doesn't exist - return fallback
      return fallback;
    }
    
    // JSON parse error or validation error - file is corrupted
    if (error instanceof SyntaxError || error instanceof z.ZodError) {
      console.error(`[SAFE-FS] Corrupted file detected: ${filePath}`, error);
      
      // Move corrupted file to backup
      const backupPath = `${filePath}.corrupt.${Date.now()}`;
      try {
        await fs.rename(filePath, backupPath);
        console.warn(`[SAFE-FS] Moved corrupted file to: ${backupPath}`);
      } catch (renameError) {
        console.error(`[SAFE-FS] Failed to move corrupted file:`, renameError);
      }
      
      return fallback;
    }
    
    throw error;
  }
}

/**
 * Safe write with mutex and atomic operation
 */
export async function safeWrite(filePath: string, content: string): Promise<void> {
  // Wait for any pending operations on this file
  const currentMutex = getMutex(filePath);
  await currentMutex;
  
  // Create new mutex for this operation
  const writePromise = (async () => {
    try {
      await atomicWrite(filePath, content);
    } catch (error) {
      console.error(`[SAFE-FS] Write failed for ${filePath}:`, error);
      throw error;
    }
  })();
  
  setMutex(filePath, writePromise);
  await writePromise;
}
