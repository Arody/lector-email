const fs = require('fs/promises');
const path = require('path');
const excelParser = require('../src/services/parser/excel');

async function testExcel() {
  const filePath = path.resolve(__dirname, '../../productosvendidos_1_14.xls');
  const buffer = await fs.readFile(filePath);
  
  try {
    const products = await excelParser.parse(buffer);
    console.log(`Encontrados ${products.length} productos.`);
    console.log(JSON.stringify(products.slice(0, 10), null, 2));
    if (products.length > 10) console.log('... (truncated)');
  } catch (err) {
      console.error(err);
  }
}

testExcel();
