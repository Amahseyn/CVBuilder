import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { level, message, data } = body;

    const timestamp = new Date().toISOString();
    let logStr = `[${timestamp}] [Frontend -> Terminal] [${level.toUpperCase()}] ${message}`;

    if (data) {
      logStr += ` | Data: ${JSON.stringify(data)}`;
    }

    if (level === 'error') {
      console.error(logStr);
    } else if (level === 'warn') {
      console.warn(logStr);
    } else {
      console.log(logStr);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Failed to process log from frontend:', err);
    return NextResponse.json({ error: 'Failed to process log' }, { status: 500 });
  }
}
