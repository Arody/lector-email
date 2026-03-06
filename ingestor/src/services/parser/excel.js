const xlsx = require('xlsx');

class ExcelParserService {
  parse(buffer) {
    return new Promise((resolve, reject) => {
      try {
        const workbook = xlsx.read(buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        // Convert to array of arrays for row-by-row processing
        const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

        const result = {
          header: { title: '', business: '', address: '', date: '' },
          groups: [],
          summary: {
            totalQty: 0,
            totalAmount: 0,
            alimentos: { qty: 0, amount: 0 },
            bebidas: { qty: 0, amount: 0 },
            otros: { qty: 0, amount: 0 }
          }
        };

        // --- Extract report header (rows 0-4) ---
        if (rows[0]) result.header.title = String(rows[0][0] || '').trim();
        if (rows[0] && rows[0][6]) result.header.date = String(rows[0][6]).trim();
        if (rows[1]) result.header.business = String(rows[1][0] || '').trim();
        if (rows[2]) result.header.address = String(rows[2][0] || '').trim();

        // --- Process data rows ---
        let currentGroup = null;
        let i = 4; // Start after header section

        while (i < rows.length) {
          const row = rows[i] || [];

          // Skip empty rows
          if (!row.length || row.every(c => c === '' || c === undefined || c === null)) {
            i++;
            continue;
          }

          // Detect GROUP HEADER: col0 is numeric (group ID), col1 is text (group name),
          // and cols 2-6 are empty
          if (this._isGroupHeaderRow(row)) {
            currentGroup = {
              id: typeof row[0] === 'number' ? row[0] : parseInt(row[0], 10) || 0,
              name: String(row[1] || '').trim(),
              items: [],
              totals: { qty: 0, total: 0 }
            };
            result.groups.push(currentGroup);
            i++;
            // Skip the column headers row (CLAVE, DESCRIPCION, ...)
            if (i < rows.length && this._isColumnHeaderRow(rows[i])) {
              i++;
            }
            continue;
          }

          // Detect GRAND TOTAL row: col0 empty, col1 === "Total", and no group context reset
          // This is the last total row before Alimentos/Bebidas/Otros
          if (this._isGrandTotalRow(row, rows, i)) {
            result.summary.totalQty = this._num(row[2]);
            result.summary.totalAmount = this._num(row[4]) || this._num(row[3]);
            i++;
            continue;
          }

          // Detect CATEGORY SUMMARY rows (Alimentos, Bebidas, Otros)
          if (this._isCategorySummaryRow(row)) {
            const cat = String(row[1]).trim().toLowerCase();
            const qty = this._num(row[2]);
            const amount = this._num(row[3]);
            if (cat === 'alimentos') result.summary.alimentos = { qty, amount };
            else if (cat === 'bebidas') result.summary.bebidas = { qty, amount };
            else if (cat === 'otros') result.summary.otros = { qty, amount };
            i++;
            continue;
          }

          // Detect GROUP TOTAL row: col0 empty, col1 === "Total"
          if (this._isGroupTotalRow(row) && currentGroup) {
            currentGroup.totals.qty = this._num(row[2]);
            currentGroup.totals.total = this._num(row[4]);
            i++;
            continue;
          }

          // Detect COLUMN HEADER row (skip if encountered outside group init)
          if (this._isColumnHeaderRow(row)) {
            i++;
            continue;
          }

          // Otherwise, it's a PRODUCT ROW
          if (currentGroup && row[1] !== undefined && row[1] !== '') {
            const nameStr = String(row[1]).trim();
            // Skip rows labeled "Total"
            if (nameStr.toLowerCase() === 'total') {
              i++;
              continue;
            }

            const qty = this._num(row[2]);
            const price = this._num(row[3]);
            const total = this._num(row[4]);
            const pctGroup = this._num(row[5]);
            const pctTotal = this._num(row[6]);

            if (qty > 0 || total > 0) {
              currentGroup.items.push({
                clave: typeof row[0] === 'number' ? row[0] : parseInt(row[0], 10) || 0,
                name: nameStr,
                qty,
                price,
                total,
                pctGroup: Number((pctGroup * 100).toFixed(2)),
                pctTotal: Number((pctTotal * 100).toFixed(2))
              });
            }
          }

          i++;
        }

        resolve(result);
      } catch (err) {
        reject(err);
      }
    });
  }

  // --- Detection helpers ---

  _isGroupHeaderRow(row) {
    // Col 0 is a number (group ID), col 1 is a non-empty string (group name),
    // and columns 2+ are empty
    const col0 = row[0];
    const col1 = row[1];
    const isCol0Numeric = typeof col0 === 'number' || (typeof col0 === 'string' && /^\d+$/.test(col0.trim()));
    const isCol1Text = col1 !== undefined && col1 !== '' && typeof col1 === 'string';
    const restEmpty = (row[2] === undefined || row[2] === '') &&
      (row[3] === undefined || row[3] === '') &&
      (row[4] === undefined || row[4] === '');

    return isCol0Numeric && isCol1Text && restEmpty;
  }

  _isColumnHeaderRow(row) {
    if (!row) return false;
    const text = String(row[1] || '').toUpperCase();
    return text.includes('DESCRIPCION') || text.includes('PRODUCTO');
  }

  _isGroupTotalRow(row) {
    return (row[0] === '' || row[0] === undefined || row[0] === null) &&
      String(row[1] || '').trim().toLowerCase() === 'total';
  }

  _isGrandTotalRow(row, allRows, currentIndex) {
    // Grand total is a "Total" row where the NEXT non-empty row is a category summary
    // (Alimentos/Bebidas/Otros with EMPTY col0), NOT a group header (which has numeric col0).
    if (!this._isGroupTotalRow(row)) return false;
    for (let j = currentIndex + 1; j < Math.min(currentIndex + 4, allRows.length); j++) {
      const nextRow = allRows[j] || [];
      if (!nextRow.length || nextRow.every(c => c === '' || c === undefined || c === null)) continue;
      // Check: is this row a category summary (empty col0 + "alimentos"/"bebidas"/"otros")?
      const col0Empty = nextRow[0] === '' || nextRow[0] === undefined || nextRow[0] === null;
      const nextCol1 = String(nextRow[1] || '').trim().toLowerCase();
      if (col0Empty && (nextCol1 === 'alimentos' || nextCol1 === 'bebidas')) return true;
      // If next non-empty row is NOT a category summary, this is just a group total
      return false;
    }
    return false;
  }

  _isCategorySummaryRow(row) {
    const col1 = String(row[1] || '').trim().toLowerCase();
    return (col1 === 'alimentos' || col1 === 'bebidas' || col1 === 'otros') &&
      (row[0] === '' || row[0] === undefined || row[0] === null);
  }

  _num(val) {
    if (val === undefined || val === null || val === '') return 0;
    return parseFloat(val) || 0;
  }
}

module.exports = new ExcelParserService();
