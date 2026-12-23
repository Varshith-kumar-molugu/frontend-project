import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTableToPdf(options: {
  filename: string;
  title: string;
  subtitle?: string;
  metadata?: { label: string; value: string }[];
  headers: string[];
  rows: (string | number)[][];
  footerNote?: string;
}): void {
  const doc = new jsPDF({ orientation: options.headers.length > 6 ? 'landscape' : 'portrait' });

  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Management', 14, 11);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(options.title, 14, 18);

  let yPos = 32;
  doc.setTextColor(15, 23, 42);

  if (options.subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(options.subtitle, 14, yPos);
    yPos += 7;
  }

  if (options.metadata && options.metadata.length > 0) {
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    options.metadata.forEach((item, index) => {
      const col = index % 2;
      const x = col === 0 ? 14 : 110;
      doc.setFont('helvetica', 'bold');
      doc.text(`${item.label}:`, x, yPos);
      doc.setFont('helvetica', 'normal');
      doc.text(item.value, x + 34, yPos);
      if (col === 1 || index === options.metadata!.length - 1) {
        yPos += 6;
      }
    });
    yPos += 3;
  }

  autoTable(doc, {
    startY: yPos,
    head: [options.headers],
    body: options.rows.map((r) => r.map((c) => String(c ?? ''))),
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  if (options.footerNote) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? yPos + 20;
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(options.footerNote, 14, finalY + 10);
  }

  const outName = options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`;
  doc.save(outName);
}
