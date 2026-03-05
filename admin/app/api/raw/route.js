import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import { createReadStream } from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '../ingestor/data/softrestaurant');
const RAW_DIR = path.join(DATA_DIR, 'raw');

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');
    const type = searchParams.get('type'); // 'pdf' or 'xls'

    if (!key || !type) {
        return new NextResponse('Missing parameters', { status: 400 });
    }

    const dateMatch = key.match(/SR_(\d{4}-\d{2}-\d{2})/);
    if (!dateMatch) {
        return new NextResponse('Invalid key format', { status: 400 });
    }

    const businessDate = dateMatch[1];
    const targetDir = path.join(RAW_DIR, businessDate, key);

    // Read directory to find the actual filename (since we preserved the original filename from email)
    let files = [];
    try {
       files = await fs.readdir(targetDir);
    } catch {
       return new NextResponse('Directory not found or inaccessible', { status: 404 });
    }

    const targetFile = files.find(f => f.toLowerCase().endsWith(`.${type}`) || (type === 'xls' && f.toLowerCase().endsWith('.xlsx')));

    if (!targetFile) {
        return new NextResponse('File not found', { status: 404 });
    }

    const filePath = path.join(targetDir, targetFile);
    
    // Instead of serving it as JSON, we should stream it or send standard buffer
    const fileBuffer = await fs.readFile(filePath);

    // Determine content type
    let contentType = 'application/octet-stream';
    if (type === 'pdf') contentType = 'application/pdf';
    else if (type === 'xls') contentType = 'application/vnd.ms-excel';

    // Return the response
    const disposition = type === 'pdf' ? 'inline' : 'attachment';
    return new NextResponse(fileBuffer, {
        headers: {
            'Content-Type': contentType,
        'Content-Disposition': `${disposition}; filename="${targetFile}"`
        }
    });

  } catch (err) {
    console.error('API Error:', err);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
