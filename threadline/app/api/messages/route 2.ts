import { NextResponse } from 'next/server';
import { getAllMessages } from '@/lib/threads';

export async function POST(request: Request) {
  try {

    const { messageIds } = await request.json();
    
    if (!Array.isArray(messageIds)) {
      return NextResponse.json(
        { ok: false, error: 'messageIds must be an array' },
        { status: 400 }
      );
    }

    const allMessages = await getAllMessages();
    const requestedMessages = messageIds
      .map((id: string) => allMessages.find(msg => msg.id === id))
      .filter((msg): msg is NonNullable<typeof msg> => msg !== undefined);

    return NextResponse.json({
      ok: true,
      messages: requestedMessages,
    });
  } catch (error: any) {
    console.error('[MESSAGES-API] Error fetching messages:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to fetch messages' },
      { status: 500 }
    );
  }
}
