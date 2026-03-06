/**
 * Reprocess script — re-parses raw PDF + XLS files and regenerates the parsed JSON.
 * Usage:
 *   node reprocess.js <uniqueKey>        — reprocess a single report
 *   node reprocess.js --all              — reprocess ALL reports
 *
 * Output: JSON to stdout with { success, results[] } or { success, error }
 */
const fs = require('fs/promises');
const path = require('path');
const pdfParser = require('./src/services/parser/pdf');
const excelParser = require('./src/services/parser/excel');

const DATA_DIR = path.resolve(__dirname, 'data/softrestaurant');
const RAW_DIR = path.join(DATA_DIR, 'raw');
const PARSED_DIR = path.join(DATA_DIR, 'parsed');

async function reprocessOne(uniqueKey) {
  const dateMatch = uniqueKey.match(/SR_(\d{4}-\d{2}-\d{2})/);
  if (!dateMatch) throw new Error(`Invalid uniqueKey format: ${uniqueKey}`);

  const businessDate = dateMatch[1];
  const rawDir = path.join(RAW_DIR, businessDate, uniqueKey);

  // Find PDF and XLS files in the raw directory
  let files;
  try {
    files = await fs.readdir(rawDir);
  } catch {
    return { uniqueKey, status: 'skipped', reason: `Raw directory not found: ${rawDir}` };
  }

  const pdfFile = files.find(f => f.toLowerCase().endsWith('.pdf'));
  const xlsFile = files.find(f => f.toLowerCase().endsWith('.xls') || f.toLowerCase().endsWith('.xlsx'));

  if (!pdfFile || !xlsFile) {
    return { uniqueKey, status: 'skipped', reason: 'Missing PDF or XLS file' };
  }

  // Read raw files
  const pdfBuffer = await fs.readFile(path.join(rawDir, pdfFile));
  const xlsBuffer = await fs.readFile(path.join(rawDir, xlsFile));

  // Re-parse
  const parsedPdf = await pdfParser.parse(pdfBuffer);
  const parsedXls = await excelParser.parse(xlsBuffer);

  // Read existing JSON to preserve email metadata
  const parsedJsonPath = path.join(PARSED_DIR, businessDate, `${uniqueKey}.json`);
  let existingData = {};
  try {
    const existing = await fs.readFile(parsedJsonPath, 'utf8');
    existingData = JSON.parse(existing);
  } catch {
    // No existing JSON, that's fine
  }

  // Build new JSON
  const newJson = {
    uniqueKey,
    email: existingData.email || { messageId: 'manual', receivedAt: new Date().toISOString() },
    ...parsedPdf,
    productsSold: parsedXls,
    files: {
      pdfPath: path.join(rawDir, pdfFile),
      xlsPath: path.join(rawDir, xlsFile)
    }
  };

  const trueDate = newJson.businessDate || businessDate;
  let finalUniqueKey = uniqueKey;

  // If businessDate changed (e.g. manual upload on a different day), fix it
  if (trueDate !== businessDate) {
    finalUniqueKey = uniqueKey.replace(businessDate, trueDate);
    newJson.uniqueKey = finalUniqueKey;

    const newRawDir = path.join(RAW_DIR, trueDate, finalUniqueKey);
    try {
      await fs.mkdir(path.dirname(newRawDir), { recursive: true });
      await fs.rename(rawDir, newRawDir);
      newJson.files.pdfPath = path.join(newRawDir, pdfFile);
      newJson.files.xlsPath = path.join(newRawDir, xlsFile);
    } catch (e) {
      console.warn(`[Reprocess] Failed to move raw dir from ${rawDir} to ${newRawDir}`, e);
    }

    try { await fs.unlink(parsedJsonPath); } catch {}
  }

  // Save new JSON
  const outDir = path.join(PARSED_DIR, trueDate);
  await fs.mkdir(outDir, { recursive: true });
  
  const newPath = path.join(outDir, `${finalUniqueKey}.json`);
  await fs.writeFile(newPath, JSON.stringify(newJson, null, 2));

  return { uniqueKey: finalUniqueKey, businessDate: trueDate, status: 'ok' };
}

async function reprocessAll() {
  const results = [];
  const dateDirs = await fs.readdir(RAW_DIR, { withFileTypes: true });

  for (const dateDir of dateDirs) {
    if (!dateDir.isDirectory()) continue;
    const datePath = path.join(RAW_DIR, dateDir.name);
    const keyDirs = await fs.readdir(datePath, { withFileTypes: true });

    for (const keyDir of keyDirs) {
      if (!keyDir.isDirectory()) continue;
      try {
        const result = await reprocessOne(keyDir.name);
        results.push(result);
      } catch (err) {
        results.push({ uniqueKey: keyDir.name, status: 'error', error: err.message });
      }
    }
  }

  return results;
}

// Main
(async () => {
  const arg = process.argv[2];

  if (!arg) {
    console.log(JSON.stringify({ success: false, error: 'Usage: node reprocess.js <uniqueKey> | --all' }));
    process.exit(1);
  }

  try {
    if (arg === '--all') {
      const results = await reprocessAll();
      const ok = results.filter(r => r.status === 'ok').length;
      const skipped = results.filter(r => r.status === 'skipped').length;
      const fail = results.filter(r => r.status === 'error').length;
      console.log(JSON.stringify({ success: true, processed: ok, skipped, errors: fail, results }));
    } else {
      const result = await reprocessOne(arg);
      console.log(JSON.stringify({ success: true, result }));
    }
  } catch (err) {
    console.log(JSON.stringify({ success: false, error: err.message }));
    process.exit(1);
  }
})();
