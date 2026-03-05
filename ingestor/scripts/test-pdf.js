const fs = require('fs/promises');
const path = require('path');
const pdfParser = require('../src/services/parser/pdf');

async function testPdf() {
  const filePath = path.resolve(__dirname, '../../corte_caja_Turno_14_Empresa_1.pdf');
  const buffer = await fs.readFile(filePath);
  
  try {
    const data = await pdfParser.parse(buffer);
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
      console.error(err);
  }
}

testPdf();
