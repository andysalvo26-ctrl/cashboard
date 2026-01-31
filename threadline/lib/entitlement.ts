import { promises as fs } from 'fs';
import path from 'path';

const SESSIONS_FILE = path.join(process.cwd(), 'sessions.json');

export interface EntitlementRecord {
  stripeSessionId: string;
  subscriptionId: string;
  customerId?: string;
  timestamp: number;
}

interface SessionsData {
  [browserSessionId: string]: EntitlementRecord;
}

async function readSessions(): Promise<SessionsData> {
  try {
    const data = await fs.readFile(SESSIONS_FILE, 'utf-8');
    return JSON.parse(data) as SessionsData;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return {};
    }
    throw error;
  }
}

async function writeSessions(sessions: SessionsData): Promise<void> {
  await fs.writeFile(SESSIONS_FILE, JSON.stringify(sessions, null, 2), 'utf-8');
}

export async function persistEntitlement(
  browserSessionId: string,
  stripeSessionId: string,
  subscriptionId: string,
  customerId?: string
): Promise<void> {
  const record: EntitlementRecord = {
    stripeSessionId,
    subscriptionId,
    customerId,
    timestamp: Date.now(),
  };

  const sessionPrefix = browserSessionId.substring(0, 6);
  console.log(`[ENTITLEMENT:${sessionPrefix}] Writing entitlement record:`, { 
    stripeSessionId, 
    subscriptionId, 
    customerId: customerId || 'not provided',
    timestamp: record.timestamp 
  });

  const sessions = await readSessions();
  sessions[browserSessionId] = record;
  await writeSessions(sessions);
  
  console.log(`[ENTITLEMENT:${sessionPrefix}] Entitlement persisted successfully`);
}

export async function getEntitlement(browserSessionId: string): Promise<EntitlementRecord | null> {
  const sessionPrefix = browserSessionId.substring(0, 6);
  
  try {
    const sessions = await readSessions();
    const record = sessions[browserSessionId];
    
    if (!record) {
      console.log(`[ENTITLEMENT:${sessionPrefix}] No entitlement record found for session`);
      return null;
    }

    console.log(`[ENTITLEMENT:${sessionPrefix}] Read entitlement record:`, { 
      stripeSessionId: record.stripeSessionId, 
      subscriptionId: record.subscriptionId,
      customerId: record.customerId || 'not provided',
      timestamp: record.timestamp 
    });
    return record;
  } catch (error: any) {
    console.error(`[ENTITLEMENT:${sessionPrefix}] Error reading sessions:`, error.message);
    throw error;
  }
}
