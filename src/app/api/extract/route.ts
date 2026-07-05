import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import { promises as fs, existsSync } from 'fs';
import os from 'os';

const SCRIPT_NAME = 'extract_pdf.py';

function getPythonExecutable(): string {
  const condaPython = '/home/a/miniconda3/envs/cvbuilder/bin/python';
  if (existsSync(condaPython)) return condaPython;
  
  const venvPython = path.join(process.cwd(), '.venv/bin/python3');
  if (existsSync(venvPython)) return venvPython;
  
  return 'python3';
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const tempDir = os.tmpdir();
    const tempFilePath = path.join(tempDir, `cv_${Date.now()}.pdf`);
    await fs.writeFile(tempFilePath, buffer);

    const scriptPath = path.join(process.cwd(), SCRIPT_NAME);
    const pythonExecutable = getPythonExecutable();

    return new Promise<NextResponse>((resolve) => {
      const pythonProcess = spawn(pythonExecutable, [scriptPath, tempFilePath]);

      let stdoutData = '';
      let stderrData = '';

      pythonProcess.stdout.on('data', (data) => {
        stdoutData += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderrData += data.toString();
      });

      pythonProcess.on('close', async (code) => {
        await fs.unlink(tempFilePath).catch(() => {});

        if (code !== 0) {
          resolve(NextResponse.json(
            { error: `Python extraction failed: ${stderrData}` },
            { status: 500 }
          ));
          return;
        }

        const trimmed = stdoutData.trim();
        if (!trimmed) {
          resolve(NextResponse.json(
            { error: 'No text could be extracted. The PDF may be image-based.' },
            { status: 422 }
          ));
          return;
        }

        resolve(NextResponse.json({ text: trimmed }));
      });
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to extract text from PDF';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
