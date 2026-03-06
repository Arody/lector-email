import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import crypto from 'crypto';

const execAsync = promisify(exec);
const DATA_DIR = path.resolve(process.cwd(), '../ingestor/data/softrestaurant');
const RAW_DIR = path.join(DATA_DIR, 'raw');
const INGESTOR_DIR = path.resolve(process.cwd(), '../ingestor');

export async function POST(request) {
  try {
    const formData = await request.formData();
    const pdfFile = formData.get('pdf');
    const xlsFile = formData.get('xls');
    const existingKey = formData.get('uniqueKey'); // optional — to replace files on existing report

    if (!pdfFile && !xlsFile) {
      return NextResponse.json({ success: false, error: 'Debe subir al menos un archivo (PDF o XLS)' }, { status: 400 });
    }

    let uniqueKey = existingKey;
    let businessDate;

    if (existingKey) {
      // Replace files on existing report
      const dateMatch = existingKey.match(/SR_(\d{4}-\d{2}-\d{2})/);
      if (!dateMatch) {
        return NextResponse.json({ success: false, error: 'uniqueKey inválido' }, { status: 400 });
      }
      businessDate = dateMatch[1];
    } else {
      // New upload — need both files
      if (!pdfFile || !xlsFile) {
        return NextResponse.json({ success: false, error: 'Para crear un reporte nuevo, debe subir PDF y XLS' }, { status: 400 });
      }
      // Generate a temporary uniqueKey (will be updated after parsing)
      businessDate = new Date().toISOString().split('T')[0];
      const hash = crypto.randomBytes(3).toString('hex');
      uniqueKey = `SR_${businessDate}_Tmanual_UPLOAD_${hash}`;
    }

    const rawDir = path.join(RAW_DIR, businessDate, uniqueKey);
    await fs.mkdir(rawDir, { recursive: true });

    // Save uploaded files
    if (pdfFile && pdfFile.size > 0) {
      const pdfBuffer = Buffer.from(await pdfFile.arrayBuffer());
      const pdfName = pdfFile.name || 'corte_caja_manual.pdf';
      // Remove old PDFs first
      const existing = await fs.readdir(rawDir).catch(() => []);
      for (const f of existing) {
        if (f.toLowerCase().endsWith('.pdf')) await fs.unlink(path.join(rawDir, f));
      }
      await fs.writeFile(path.join(rawDir, pdfName), pdfBuffer);
    }

    if (xlsFile && xlsFile.size > 0) {
      const xlsBuffer = Buffer.from(await xlsFile.arrayBuffer());
      const xlsName = xlsFile.name || 'productosvendidos_manual.xls';
      // Remove old XLS files first
      const existing = await fs.readdir(rawDir).catch(() => []);
      for (const f of existing) {
        if (f.toLowerCase().endsWith('.xls') || f.toLowerCase().endsWith('.xlsx')) {
          await fs.unlink(path.join(rawDir, f));
        }
      }
      await fs.writeFile(path.join(rawDir, xlsName), xlsBuffer);
    }

    // Now reprocess this report
    const cmd = `node reprocess.js ${uniqueKey}`;
    console.log(`[Upload API] Files saved. Running: ${cmd}`);

    const { stdout, stderr } = await execAsync(cmd, {
      cwd: INGESTOR_DIR,
      timeout: 30000,
      env: { ...process.env, NODE_ENV: 'production' }
    });

    if (stderr) console.warn('[Upload API] stderr:', stderr);

    let parsedStdout;
    try {
      const jsonStart = stdout.indexOf('{');
      const jsonEnd = stdout.lastIndexOf('}');
      if (jsonStart === -1 || jsonEnd === -1) throw new Error('No JSON output found');
      
      const jsonString = stdout.substring(jsonStart, jsonEnd + 1);
      parsedStdout = JSON.parse(jsonString);
    } catch {
      return NextResponse.json({ success: false, error: 'Error al procesar archivos', raw: stdout }, { status: 500 });
    }

    if (!parsedStdout.success) {
      return NextResponse.json({ success: false, error: parsedStdout.error || 'Error interno en reprocess.js' }, { status: 500 });
    }

    if (parsedStdout.result?.status === 'skipped') {
       return NextResponse.json({ success: false, error: parsedStdout.result.reason || 'Archivos incompletos o no encontrados' }, { status: 400 });
    }

    return NextResponse.json({ success: true, ...parsedStdout.result });

  } catch (err) {
    console.error('[Upload API] Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
