import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

export async function generateDashboardPDF(reports, dateRange) {
  // Config
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  let cursorY = 15;
  const pageWidth = doc.internal.pageSize.width; // 215.9 mm

  // Header
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('REPORTE DE VENTAS CONSOLIDADO', pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 7;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  let dateText = 'Histórico Total';
  if (dateRange && (dateRange.from || dateRange.to)) {
    dateText = `Periodo: ${dateRange.from || 'Inicio'} al ${dateRange.to || 'Hoy'}`;
  }
  doc.text(dateText, pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 12;

  // Global Totals Calculation
  const stats = reports.reduce((acc, r) => {
    acc.netSale += (r.totals?.netSale || 0);
    acc.grossSale += (r.totals?.grossSale || 0);
    acc.tax += (r.totals?.tax || 0);
    acc.discounts += (r.totals?.discounts || 0);
    acc.comensales += (r.metrics?.comensales || 0);
    return acc;
  }, { netSale: 0, grossSale: 0, tax: 0, discounts: 0, comensales: 0 });

  // Draw Financial Cards
  const cardsParams = [
    { title: 'Venta Neta', val: stats.netSale, color: [240, 248, 255] }, // AliceBlue
    { title: 'Venta Bruta', val: stats.grossSale, color: [240, 255, 240] }, // Honeydew
    { title: 'Impuestos', val: stats.tax, color: [255, 245, 238] }, // Seashell
    { title: 'Descuentos (-)', val: stats.discounts, color: [255, 240, 245] }, // LavenderBlush
  ];

  const cardWidth = 40;
  const cardHeight = 20;
  const gap = 8;
  // Center the 4 cards
  const startX = (pageWidth - (cardWidth * 4 + gap * 3)) / 2;

  cardsParams.forEach((card, i) => {
    const x = startX + (cardWidth + gap) * i;
    doc.setFillColor(card.color[0], card.color[1], card.color[2]);
    doc.rect(x, cursorY, cardWidth, cardHeight, 'F');
    // Draw Border
    doc.setDrawColor(220, 220, 220);
    doc.rect(x, cursorY, cardWidth, cardHeight, 'S');

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(card.title, x + cardWidth / 2, cursorY + 6, { align: 'center' });
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text(`$${card.val.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, x + cardWidth / 2, cursorY + 14, { align: 'center' });
  });

  cursorY += cardHeight + 15;

  // Add Comensales Context
  if (stats.comensales > 0) {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(120, 120, 120);
      doc.text(`Comensales atendidos: ${stats.comensales}`, pageWidth / 2, cursorY - 5, { align: 'center' });
  }


  // --- PRODUCTS AGGREGATION ---
  // We need to flatten and sum up all sold products across matching reports.
  const aggregatedProducts = {};

  reports.forEach(report => {
    const sold = report.productsSold;
    if (!sold) return;

    // Is it New format (groups) or Legacy (array)?
    if (sold.groups && Array.isArray(sold.groups)) {
      sold.groups.forEach(group => {
        group.items.forEach(item => {
          const key = item.name.toUpperCase().trim();
          if (!aggregatedProducts[key]) {
              aggregatedProducts[key] = { group: group.name, name: item.name, qty: 0, total: 0 };
          }
          aggregatedProducts[key].qty += (item.qty || 0);
          aggregatedProducts[key].total += (item.total || 0);
        });
      });
    } else if (Array.isArray(sold)) {
       // Legacy flat array
       sold.forEach(item => {
          const key = item.name.toUpperCase().trim();
          if (!aggregatedProducts[key]) {
              aggregatedProducts[key] = { group: item.group || 'Sin Grupo', name: item.name, qty: 0, total: 0 };
          }
           aggregatedProducts[key].qty += (item.qty || 0);
           aggregatedProducts[key].total += (item.amount || 0);
       });
    }
  });

  // Convert to array and sort by Total Descending
  let productList = Object.values(aggregatedProducts);
  productList.sort((a, b) => b.total - a.total);

  // Group by "Group Name" for table visual sections
  const groupMap = {};
  productList.forEach(p => {
     if (!groupMap[p.group]) groupMap[p.group] = [];
     groupMap[p.group].push(p);
  });

  const tableRows = [];
  
  // Sort groups alphabetically (Alimentos, Bebidas, etc)
  Object.keys(groupMap).sort().forEach(groupName => {
      const items = groupMap[groupName];
      // Title row for group (Colspan 3)
      tableRows.push([{ 
          content: groupName.toUpperCase(), 
          colSpan: 3, 
          styles: { fontStyle: 'bold', fillColor: [240, 240, 240], halign: 'center', textColor: [50, 50, 50] } 
      }]);

      // Items inside this group
      let gQty = 0;
      let gTotal = 0;
      items.forEach(prod => {
          gQty += prod.qty;
          gTotal += prod.total;
          tableRows.push([
              prod.name,
              prod.qty.toString(),
              `$${prod.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`
          ]);
      });

      // Subtotals (footer) for group
       tableRows.push([{ 
            content: `Subtotal ${groupName}`, 
            styles: { fontStyle: 'bold', halign: 'right', textColor: [100, 100, 100] } 
        }, {
            content: gQty.toString(),
            styles: { fontStyle: 'bold', halign: 'right', textColor: [100, 100, 100] }
        }, {
            content: `$${gTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`,
            styles: { fontStyle: 'bold', halign: 'right', textColor: [100, 100, 100] }
        }]);
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('Desglose Consolidado de Productos', startX, cursorY);
  
  autoTable(doc, {
      startY: cursorY + 5,
      head: [['Producto', 'Cantidad', 'Importe Acumulado']],
      body: tableRows,
      theme: 'grid',
      headStyles: { fillColor: [40, 40, 40], textColor: 255 },
      styles: { fontSize: 9, cellPadding: 2, valign: 'middle' },
      columnStyles: {
          0: { cellWidth: 'auto' }, 
          1: { cellWidth: 30, halign: 'right' },
          2: { cellWidth: 40, halign: 'right' }
      }
  });

  doc.save(`Reporte_Historico_Kadmiel${dateRange.from ? `_Desde_${dateRange.from}` : ''}.pdf`);
}
