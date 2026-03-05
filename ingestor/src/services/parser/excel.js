const xlsx = require('xlsx');

class ExcelParserService {
  parse(buffer) {
    return new Promise((resolve, reject) => {
      try {
        const workbook = xlsx.read(buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // Convert to array of arrays (AOA) to easily inspect layout
        const jsonAOA = xlsx.utils.sheet_to_json(sheet, { header: 1 });
        
        const productsSold = [];
        let currentGroup = '';

        // Excel rows usually contain groups (e.g. "BEBIDAS") 
        // and then columns like SKU, PRODUCTO, CANTIDAD, PRECIO U., IMPORTE
        // Let's implement a heuristic parser
        
        // Find header row. Usually contains "CANTIDAD" or "CANT"
        let startRowIndex = -1;
        let cantColIndex = -1;
        let amountColIndex = -1;
        let nameColIndex = -1;
        
        for (let i = 0; i < Math.min(30, jsonAOA.length); i++) {
           const row = jsonAOA[i] || [];
           const rowUpper = row.map(v => typeof v === 'string' ? v.toUpperCase() : String(v).toUpperCase());
           
           cantColIndex = rowUpper.findIndex(c => c && (String(c).includes('CANT') || c === 'C.'));
           amountColIndex = rowUpper.findIndex(c => c && (String(c).includes('IMPORTE') || c === 'TOTAL'));
           nameColIndex = rowUpper.findIndex(c => c && (String(c).includes('PRODUCTO') || String(c).includes('DESCRIP')));
           
           if (nameColIndex !== -1 && cantColIndex !== -1 && amountColIndex !== -1) {
               startRowIndex = i + 1;
               break;
           }
        }

        if (startRowIndex === -1) {
            console.warn("[ExcelParser] No se pudo encontrar encabezados de tabla de productos en excel.");
            return resolve([]);
        }

        for (let i = startRowIndex; i < jsonAOA.length; i++) {
            const row = jsonAOA[i];
            if (!row || row.length === 0) continue;
            
            // Check if it's a group row (often merged or has data in first column but no CANT or IMPORTE)
            const cantVal = row[cantColIndex];
            const amountVal = row[amountColIndex];
            const nameVal = row[nameColIndex];
            
            if (nameVal && !cantVal && !amountVal) {
                // Posible grupo
                currentGroup = String(nameVal).trim();
                continue;
            }
            
            if (nameVal && cantVal !== undefined && amountVal !== undefined) {
                // Product Row
                const qty = parseFloat(cantVal) || 0;
                const amount = parseFloat(amountVal) || 0;
                const nameStr = String(nameVal).trim();
                
                if ((qty > 0 || amount > 0) && !nameStr.toUpperCase().includes('TOTAL')) {
                   productsSold.push({
                       group: currentGroup,
                       sku: '', // SoftRestaurant doesn't always show SKU here
                       name: nameStr,
                       qty: qty,
                       price: qty ? Number((amount / qty).toFixed(2)) : 0,
                       amount: amount
                   });
                }
            }
        }
        
        resolve(productsSold);
      } catch (err) {
        reject(err);
      }
    });
  }
}

module.exports = new ExcelParserService();
