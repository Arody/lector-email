import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '../ingestor/data/softrestaurant');
const PARSED_DIR = path.join(DATA_DIR, 'parsed');

export async function GET(request, { params }) {
  try {
    const { uniqueKey } = params;

    // The uniqueKey encodes the businessDate: SR_2024-08-15_T14_DESKTOP-319P9AG_hash
    const dateMatch = uniqueKey.match(/SR_(\d{4}-\d{2}-\d{2})/);
    
    if (!dateMatch) {
       return NextResponse.json({ success: false, error: 'Invalid uniqueKey format' }, { status: 400 });
    }

    const businessDate = dateMatch[1];
    const filePath = path.join(PARSED_DIR, businessDate, `${uniqueKey}.json`);

    try {
        const content = await fs.readFile(filePath, 'utf8');
        const parsed = JSON.parse(content);
        return NextResponse.json({ success: true, data: parsed });
    } catch (e) {
        return NextResponse.json({ success: false, error: 'Report not found' }, { status: 404 });
    }

  } catch (err) {
    console.error('API Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
