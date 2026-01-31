import { cookies } from 'next/headers';
import { getUserByToken } from './devStore';

export function getSessionToken(): string | null {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('cashboard_session');
  return sessionCookie?.value || null;
}

export async function requireUser() {
  const token = getSessionToken();
  if (!token) {
    return null;
  }

  const user = await getUserByToken(token);
  return user || null;
}
