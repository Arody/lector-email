import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import { spawn } from 'child_process';
import path from 'path';

const INGESTOR_DIR = path.resolve(process.cwd(), '../ingestor');
const PROGRESS_FILE = path.resolve(INGESTOR_DIR, 'data/softrestaurant/index/backfill_progress.json');

// Track child process globally
let backfillProcess = null;

async function getProgress() {
  try {
    const data = await fs.readFile(PROGRESS_FILE, 'utf8');
    return JSON.parse(data);
  } catch {
    return { status: 'idle', total: 0, processed: 0, skipped: 0, errors: 0 };
  }
}

// GET: Check backfill progress
export async function GET() {
  const progress = await getProgress();
  return NextResponse.json({ success: true, data: progress });
}

// POST: Start backfill
export async function POST(req) {
  const progress = await getProgress();

  if (progress.status === 'processing' || progress.status === 'searching' || progress.status === 'connecting') {
    return NextResponse.json({ success: false, error: 'Backfill ya está en ejecución', data: progress }, { status: 409 });
  }

  let startDate = null;
  let endDate = null;
  try {
    const body = await req.json();
    startDate = body.startDate;
    endDate = body.endDate;
  } catch (e) {
    // Ignorar si no hay body
  }

  // Prevent bundler from tracing this as a module dependency
  const runnerScript = ['src', 'backfill-runner.js'].join('/');
  const args = [runnerScript];
  if (startDate) {
    args.push('--start', startDate);
  }
  if (endDate) {
    args.push('--end', endDate);
  }

  // Spawn the backfill runner as a detached child process
  const child = spawn('node', args, {
    cwd: INGESTOR_DIR,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NODE_ENV: 'production' }
  });

  // Log output for debugging
  child.stdout.on('data', (data) => {
    process.stdout.write(`[Backfill] ${data}`);
  });
  child.stderr.on('data', (data) => {
    process.stderr.write(`[Backfill Error] ${data}`);
  });

  child.unref(); // Don't keep the admin process alive for this

  backfillProcess = child;

  return NextResponse.json({ success: true, message: 'Backfill iniciado', pid: child.pid });
}

// DELETE: Stop backfill
export async function DELETE() {
  const progress = await getProgress();

  if (progress.status !== 'processing' && progress.status !== 'searching') {
    return NextResponse.json({ success: false, error: 'No hay backfill en ejecución' });
  }

  // Write a stop signal
  progress.status = 'stopped';
  await fs.writeFile(PROGRESS_FILE, JSON.stringify(progress, null, 2));

  if (backfillProcess) {
    try { backfillProcess.kill('SIGTERM'); } catch {}
    backfillProcess = null;
  }

  return NextResponse.json({ success: true, message: 'Backfill detenido' });
}
