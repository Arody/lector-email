const fs = require('fs/promises');
const path = require('path');
const pdfParser = require('../src/services/parser/pdf');
const excelParser = require('../src/services/parser/excel');
const storage = require('../src/services/storage');
const crypto = require('crypto');

async function runLocalTest() {
  await storage.init();
  
  const pdfPath = path.resolve(__dirname, '../../corte_caja_Turno_14_Empresa_1.pdf');
  const xlsPath = path.resolve(__dirname, '../../productosvendidos_1_14.xls');
  
  const pdfBuffer = await fs.readFile(pdfPath);
  const xlsBuffer = await fs.readFile(xlsPath);
  
  const parsedData = await pdfParser.parse(pdfBuffer);
  const productsSold = await excelParser.parse(xlsBuffer);

  const businessDate = parsedData.businessDate || new Date().toISOString().split('T')[0];
  const messageId = 'LOCAL_TEST_MSG_ID_123';
  const hash = crypto.createHash('md5').update(messageId).digest('hex').substr(0, 6);
  const caja = (parsedData.meta.caja || 'Desconocida').replace(/[\s\/\\:]/g, '_');
  const turno = (parsedData.meta.turno || '0').replace(/[\s\/\\:]/g, '_');
  const uniqueKey = `SR_${businessDate}_T${turno}_${caja}_${hash}`;

  const savedPdfPath = await storage.saveRawFile(businessDate, uniqueKey, 'corte_caja.pdf', pdfBuffer);
  const savedXlsPath = await storage.saveRawFile(businessDate, uniqueKey, 'productos.xls', xlsBuffer);

  const finalJson = {
    uniqueKey,
    email: { messageId, receivedAt: new Date().toISOString() },
    ...parsedData,
    productsSold,
    files: { pdfPath: savedPdfPath, xlsPath: savedXlsPath }
  };

  await storage.saveParsedJson(businessDate, uniqueKey, finalJson);
  console.log('Generado reporte exitosamente en:', uniqueKey);
}

runLocalTest().catch(console.error);
