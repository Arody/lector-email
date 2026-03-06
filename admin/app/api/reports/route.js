import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// Get the absolute path to the data folder from the ingestor
const DATA_DIR = path.resolve(process.cwd(), '../ingestor/data/softrestaurant');
const PARSED_DIR = path.join(DATA_DIR, 'parsed');
const RAW_DIR = path.join(DATA_DIR, 'raw');

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
      const dateFrom = searchParams.get('dateFrom');
      const dateTo = searchParams.get('dateTo');
    const exportMode = searchParams.get('export') === 'true';

    const reports = [];

    // Helper to read directory safely
    const safeReadDir = async (dirPath) => {
        try {
            return await fs.readdir(dirPath, { withFileTypes: true });
        } catch (e) {
            return [];
        }
    };

    const rootEntries = await safeReadDir(PARSED_DIR);
    
    // Sort directories descending (newest dates first)
    const dateDirs = rootEntries
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
        .sort()
        .reverse();

    for (const dateFolder of dateDirs) {
        // Apply date range filter
        if (dateFrom && dateFolder < dateFrom) continue;
        if (dateTo && dateFolder > dateTo) continue;

        const dateFolderPath = path.join(PARSED_DIR, dateFolder);
        const files = await safeReadDir(dateFolderPath);
        
        for (const file of files) {
           if (file.isFile() && file.name.endsWith('.json')) {
               const filePath = path.join(dateFolderPath, file.name);
               try {
                  const content = await fs.readFile(filePath, 'utf8');
                  const parsed = JSON.parse(content);
                  
                 // Check raw files completeness
                 const rawDirPath = path.join(RAW_DIR, dateFolder, parsed.uniqueKey);
                 let hasPdf = false, hasXls = false;
                 try {
                   const rawFiles = await fs.readdir(rawDirPath);
                   hasPdf = rawFiles.some(f => f.toLowerCase().endsWith('.pdf'));
                   hasXls = rawFiles.some(f => f.toLowerCase().endsWith('.xls') || f.toLowerCase().endsWith('.xlsx'));
                 } catch { }

                  // For the list view, we don't need the FULL products list to save bandwidth.
                  const summary = {
                      uniqueKey: parsed.uniqueKey,
                      meta: parsed.meta,
                      businessDate: parsed.businessDate,
                      period: parsed.period,
                      totals: parsed.totals,
                    metrics: parsed.metrics,
                    servicios: parsed.servicios,
                    caja: parsed.caja,
                    productsSold: exportMode ? parsed.productsSold : undefined,
                    email: parsed.email,
                    hasRawFiles: { pdf: hasPdf, xls: hasXls }
                  };
                  reports.push(summary);
               } catch (e) {
                  console.error("Error reading JSON:", file.name, e);
               }
           }
        }
    }

    return NextResponse.json({ success: true, count: reports.length, data: reports });
  } catch (err) {
    console.error('API Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
