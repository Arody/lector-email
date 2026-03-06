import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '../ingestor/data/softrestaurant');
const PARSED_DIR = path.join(DATA_DIR, 'parsed');
const RAW_DIR = path.join(DATA_DIR, 'raw');

// Helper to safely read dir
const safeReadDir = async (dirPath) => {
    try { return await fs.readdir(dirPath, { withFileTypes: true }); }
    catch { return []; }
};

export async function DELETE(request, { params }) {
  try {
    const { uniqueKey } = await params;
    console.log(`[API] Deleting report (global search): ${uniqueKey}`);

    if (!uniqueKey.startsWith('SR_')) {
        return NextResponse.json({ success: false, error: 'Invalid uniqueKey format' }, { status: 400 });
    }

    let deletedParsed = false;
    let deletedRaw = false;

    // Search and delete parsed file across all date folders
    const parsedDates = await safeReadDir(PARSED_DIR);
    for (const d of parsedDates) {
        if (!d.isDirectory()) continue;
        const testPath = path.join(PARSED_DIR, d.name, `${uniqueKey}.json`);
        try {
            await fs.unlink(testPath);
            deletedParsed = true;
            console.log(`[Delete] Deleted parsed file: ${testPath}`);
            break;
        } catch (e) { }
    }

    // Search and delete raw folder across all date folders
    const rawDates = await safeReadDir(RAW_DIR);
    for (const d of rawDates) {
        if (!d.isDirectory()) continue;
        const testFolder = path.join(RAW_DIR, d.name, uniqueKey);
        try {
            const stat = await fs.stat(testFolder);
            if (stat.isDirectory()) {
                await fs.rm(testFolder, { recursive: true, force: true });
                deletedRaw = true;
                console.log(`[Delete] Deleted raw folder: ${testFolder}`);
                break;
            }
        } catch (e) { }
    }

    if (!deletedParsed && !deletedRaw) {
        return NextResponse.json({ success: false, error: 'Report not found or already deleted' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Report deleted successfully' });

  } catch (err) {
    console.error('API Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
