import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'store.json');

export async function GET() {
  try {
    const data = await fs.readFile(DB_PATH, 'utf8');
    return NextResponse.json({ data });
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      return NextResponse.json({ data: null });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { data } = await req.json();
    await fs.writeFile(DB_PATH, data, 'utf8');
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
