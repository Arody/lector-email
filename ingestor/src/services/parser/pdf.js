const PDFParser = require('pdf2json');
const config = require('../../config');

class PdfParserService {
  parse(buffer) {
    return new Promise((resolve, reject) => {
      const pdfParser = new PDFParser();

      pdfParser.on('pdfParser_dataError', errData => reject(errData.parserError));
      pdfParser.on('pdfParser_dataReady', pdfData => {
        console.log("Keys of pdfData: ", Object.keys(pdfData));
        if (pdfData.formImage) {
           console.log("Keys of formImage: ", Object.keys(pdfData.formImage));
        } else if (pdfData.Pages) {
           console.log("pdfData HAS Pages directly");
        }
        try {
          const result = this.extractData(pdfData);
          resolve(result);
        } catch (e) {
          reject(e);
        }
      });

      pdfParser.parseBuffer(buffer);
    });
  }

  extractData(pdfData) {
    // 1. Flatten all text nodes from all pages
    let allTexts = [];
    const pages = pdfData.formImage?.Pages || pdfData.Pages || [];
    pages.forEach(page => {
      page.Texts.forEach(t => {
        // Decode URI encoded text safely
        let textStr = '';
        try {
            textStr = decodeURIComponent(t.R[0].T);
        } catch (e) {
            textStr = unescape(t.R[0].T);
        }
        allTexts.push({
          x: t.x,
          y: t.y,
          text: textStr.trim()
        });
      });
    });

    // 2. Group by Y coordinate (with a small tolerance since floating points might differ slightly)
    allTexts.sort((a, b) => a.y - b.y || a.x - b.x);
    
    // Group into lines
    const lines = [];
    let currentLine = [];
    let currentY = -1;

    for (const item of allTexts) {
      if (currentY === -1 || Math.abs(item.y - currentY) > 0.5) {
        if (currentLine.length > 0) {
          lines.push(currentLine);
        }
        currentLine = [item];
        currentY = item.y;
      } else {
        currentLine.push(item);
      }
    }
    if (currentLine.length > 0) lines.push(currentLine);

    // Merge line texts
    const textLines = lines.map(line => {
      // sort by X just to be sure
      line.sort((a, b) => a.x - b.x);
      return line.map(l => l.text).join(' ');
    });

    // Now we have logical lines, let's extract data
    const result = {
      period: { from: null, to: null },
      totals: { subtotal: 0, discounts: 0, tax: 0, netSale: 0, grossSale: 0 },
      meta: { sucursal: '', caja: '', turno: '', cajero: '' },
      metrics: { cuentas: 0, comensales: 0, cuentasCanceladas: 0, ticketPromedio: 0, cuentaPromedio: 0 },
      servicios: { comedor: 0, domicilio: 0, rapido: 0 },
      caja: {
        efectivoFinal: 0,
        tarjetas: 0,
        propinasPagadas: 0,
        declaracionTotal: 0,
        faltante: 0,
        sobrante: 0
      },
      payments: []
    };

    // Helper functions for parsing money
    const parseMoney = (str) => {
      if (!str) return 0;
      let cleanStr = str.replace(/[^\d.,-]/g, '').trim();
      if (!cleanStr) return 0;
      const lastComma = cleanStr.lastIndexOf(',');
      const lastDot = cleanStr.lastIndexOf('.');
      if (lastComma > lastDot) cleanStr = cleanStr.replace(/\./g, '').replace(',', '.');
      else cleanStr = cleanStr.replace(/,/g, '');
      return parseFloat(cleanStr) || 0;
    };

    const parseNumber = (str) => {
      if (!str) return 0;
      return parseInt(str.replace(/[^\d-]/g, ''), 10) || 0;
    };

    // Extract DEL and AL
    const delRegex = /DEL:\s*([\d/]+\s+\d{2}:\d{2}:\d{2}\s+[a|p]\.\s*m\.)/i;
    const alRegex = /AL:\s*([\d/]+\s+\d{2}:\d{2}:\d{2}\s+[a|p]\.\s*m\.)/i;

    for (let i = 0; i < textLines.length; i++) {
        const line = textLines[i];
        
        if (line.includes('DEL: ') && line.includes('AL: ')) {
            const delMatch = line.match(delRegex);
            const alMatch = line.match(alRegex);
            if (delMatch) result.period.from = this.parseMexicanDate(delMatch[1]);
            if (alMatch) result.period.to = this.parseMexicanDate(alMatch[1]);
        }

        // Totals mapping
        if (line.includes('SUBTOTAL:')) {
             result.totals.subtotal = parseMoney(line.split(':')[1]) || parseMoney(textLines[i-1]) || parseMoney(textLines[i+1]);
        }
        if (line.includes('VENTA NETA:')) {
            result.totals.netSale = parseMoney(line.split(':')[1]) || parseMoney(textLines[i-1]) || parseMoney(textLines[i+1]);
        }
        if (line.includes('IMPUESTO TOTAL:')) {
            result.totals.tax = parseMoney(line.split(':')[1]) || parseMoney(textLines[i-1]) || parseMoney(textLines[i+1]);
        }
        if (line.includes('VENTA TOTAL') || line.includes('VENTA CON IMP.')) {
            result.totals.grossSale = parseMoney(line.split(':')[1]) || parseMoney(textLines[i+1]) || parseMoney(textLines[i-1]);
        }

      // --- NEW METRICS ---

      // Traffic / Promedios
      if (line.includes('CUENTA PROMEDIO')) {
        result.metrics.cuentaPromedio = parseMoney(textLines[i + 1]) || parseMoney(textLines[i + 2]);
      }
      if (line.includes('TICKET PROMEDIO')) {
        result.metrics.ticketPromedio = parseMoney(textLines[i + 1]) || parseMoney(textLines[i + 2]);
      }
      if (line.includes('Total de cuentas')) {
        const match = line.match(/Total de cuentas\s+(\d+)/);
        if (match) result.metrics.cuentas = parseNumber(match[1]);
      }
      if (line.includes('# De comensales')) {
        result.metrics.comensales = parseNumber(line.split('comensales')[1]) || parseNumber(textLines[i + 1]);
      }
      if (line.includes('Cuentas canceladas')) {
        const match = line.match(/Cuentas canceladas\s+(\d+)/);
        if (match) result.metrics.cuentasCanceladas = parseNumber(match[1]);
      }

      // Servicios
      if (line.includes('COMEDOR:') && !line.includes('VENTAS POR ÁREA')) {
        result.servicios.comedor = parseMoney(line.split('COMEDOR:')[1]);
      }
      if (line.includes('DOMICILIO:')) {
        result.servicios.domicilio = parseMoney(line.split('DOMICILIO:')[1]);
      }
      if (line.includes('RÁPIDO:')) {
        result.servicios.rapido = parseMoney(line.split('RÁPIDO:')[1]);
      }

      // Caja / Flujo
      if (line.includes('EFECTIVO FINAL:')) {
        result.caja.efectivoFinal = parseMoney(line.split('EFECTIVO FINAL:')[1]);
      }
      if (line.includes('-PROPINAS PAGADAS:')) {
        result.caja.propinasPagadas = parseMoney(line.split('-PROPINAS PAGADAS:')[1]);
      }
      // Buscar '+TARJETA:' cerca del resumen de cajero (No confundir con la línea suelta "TARJETA:")
      if (line.includes('+TARJETA:')) {
        result.caja.tarjetas = parseMoney(line.split('+TARJETA:')[1]);
      } else if (line.includes('TARJETA:') && result.caja.tarjetas === 0) {
        // Fallback en "DECLARACIÓN DE CAJERO -> TARJETA:"
        const nextOrCurr = parseMoney(line.split('TARJETA:')[1]);
        if (nextOrCurr > 0) result.caja.tarjetas = nextOrCurr;
      }

      // Declaración / Cuadre
      if (line.includes('SOBRANTE:')) {
        result.caja.sobrante = parseMoney(line.split('(+)')[1] || line.split('SOBRANTE:')[1]);
      }
      if (line.includes('FALTANTE:') && !line.includes('FACTURADO')) {
        result.caja.faltante = parseMoney(line.split('(-)')[1] || line.split('FALTANTE:')[1]);
      }
      // Total cajero
      if (line.includes('TOTAL:') && result.caja.declaracionTotal === 0 && textLines[i - 1]?.includes('OTROS:')) {
        result.caja.declaracionTotal = parseMoney(line.split('TOTAL:')[1]);
      }

        // Meta info
        if (line.startsWith('Sucursal:')) {
            result.meta.sucursal = line.replace('Sucursal:', '').trim() || (textLines[i+1] || '').trim();
        }
        if (line.startsWith('Cajero:')) {
           result.meta.cajero = line.replace('Cajero:', '').trim() || (textLines[i+1] || '').trim();
        }
        if (line.includes('Turno:')) {
           const fullText = (line + ' ' + (textLines[i+1] || '')).replace(/\s+/g, ' ');
           const turnoMatch = fullText.match(/Turno:\s*(\S+)/);
           const cajaMatch = fullText.match(/Caja:\s*([\w\-]+)/);
           
           if (turnoMatch) result.meta.turno = turnoMatch[1];
           if (cajaMatch) result.meta.caja = cajaMatch[1];
        }
    }

    // Mathematical Deductions / Fallbacks for robustness
    if (result.totals.subtotal > 0 && result.totals.netSale > 0) {
        result.totals.discounts = Number((result.totals.subtotal - result.totals.netSale).toFixed(2));
    }

    // El usuario solicita que la Venta Total sea siempre Venta Neta + Impuestos
    if (result.totals.netSale > 0) {
        result.totals.grossSale = Number((result.totals.netSale + result.totals.tax).toFixed(2));
    } else if (result.totals.grossSale === 0 && result.totals.subtotal > 0) {
      result.totals.grossSale = Number((result.totals.subtotal + result.totals.tax).toFixed(2));
    }

    // Business date calculation based on AL date and cutoff hour
    if (result.period.to) {
       result.businessDate = this.calculateBusinessDate(result.period.to, config.cutoffHour);
    }

    return result;
  }

  // Parse softrestaurant datestring: "14/08/2024 11:19:30 p. m."
  parseMexicanDate(dateString) {
      if (!dateString) return null;
      try {
        const parts = dateString.toLowerCase().replace(/\s+/g, ' ').split(' ');
        const [day, month, year] = parts[0].split('/');
        
        let [hours, minutes, seconds] = parts[1].split(':');
        hours = parseInt(hours, 10);
        
        const ampm = parts[2] + (parts[3] ? ' ' + parts[3] : '');
        
        if (ampm.includes('p') && hours < 12) hours += 12;
        if (ampm.includes('a') && hours === 12) hours = 0;

        // return ISO
        return new Date(`${year}-${month}-${day}T${hours.toString().padStart(2, '0')}:${minutes}:${seconds}-06:00`).toISOString();
      } catch (e) {
          console.error("Error parsing date:", dateString, e);
          return null;
      }
  }

  calculateBusinessDate(isoDateStr, cutoffHourStr) {
      if (!isoDateStr) return null;
      
      const date = new Date(isoDateStr);
      const [cutoffH, cutoffM] = cutoffHourStr.split(':').map(Number);
      
      // If hour is less than cutoff, it belongs to previous day
      if (date.getHours() < cutoffH || (date.getHours() === cutoffH && date.getMinutes() < cutoffM)) {
         date.setDate(date.getDate() - 1);
      }
      
      return date.toISOString().split('T')[0];
  }
}

module.exports = new PdfParserService();
