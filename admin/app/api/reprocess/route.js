import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);
const INGESTOR_DIR = path.resolve(process.cwd(), '../ingestor');

export async function POST(request) {
  try {
    const body = await request.json();
    const { uniqueKey, all } = body;

    if (!uniqueKey && !all) {
      return NextResponse.json({ success: false, error: 'Provide uniqueKey or { all: true }' }, { status: 400 });
    }

    const arg = all ? '--all' : uniqueKey;
    const cmd = `node reprocess.js ${arg}`;

    console.log(`[Reprocess API] Running: ${cmd}`);

    const { stdout, stderr } = await execAsync(cmd, {
      cwd: INGESTOR_DIR,
      timeout: all ? 300000 : 30000, // 5min for all, 30s for single
      env: { ...process.env, NODE_ENV: 'production' }
    });

    if (stderr) {
      console.warn('[Reprocess API] stderr:', stderr);
    }

    let result;
    try {
      // Find the JSON payload by locating the first { and last }
      // This defends against packages like dotenv logging to stdout
      const jsonStart = stdout.indexOf('{');
      const jsonEnd = stdout.lastIndexOf('}');
      if (jsonStart === -1 || jsonEnd === -1) throw new Error('No JSON output found');
      
      const jsonString = stdout.substring(jsonStart, jsonEnd + 1);
      result = JSON.parse(jsonString);
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid output from reprocess script', raw: stdout }, { status: 500 });
    }

    return NextResponse.json(result);

  } catch (err) {
    console.error('[Reprocess API] Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

