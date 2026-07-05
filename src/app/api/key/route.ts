import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const keyPath = path.join(process.cwd(), 'api_key.txt');

export async function GET() {
  console.log('[Backend - Key API] GET request received');
  try {
    const key = await fs.readFile(keyPath, 'utf-8');
    console.log('[Backend - Key API] Key successfully read from file');
    return NextResponse.json({ key: key.trim() });
  } catch (e) {
    console.warn('[Backend - Key API] Failed to read key file, returning empty key', e);
    return NextResponse.json({ key: '' });
  }
}

export async function POST(req: Request) {
  console.log('[Backend - Key API] POST request received');
  try {
    const { key } = await req.json();
    console.log('[Backend - Key API] Key payload received, writing to file');
    await fs.writeFile(keyPath, key, 'utf-8');
    console.log('[Backend - Key API] Key successfully written to file');
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error('[Backend - Key API] Failed to write key to file', e);
    return NextResponse.json({ error: 'Failed to write key' }, { status: 500 });
  }
}
