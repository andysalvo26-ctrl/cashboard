import { NextResponse } from 'next/server';
import { generateThreadBundles } from '@/lib/thread-bundles';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const maxBundles = parseInt(searchParams.get('maxBundles') || '5', 10);
    const bundles = await generateThreadBundles(maxBundles);
    return NextResponse.json({ ok: true, bundles });
  } catch (error: any) {
    console.error('[THREAD-BUNDLES-API] Error generating bundles:', error.message);
    // Return empty array instead of 500 - bundles are optional
    return NextResponse.json({ ok: true, bundles: [] });
  }
}
