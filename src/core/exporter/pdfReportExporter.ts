import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AuditReportResult, DocumentRules } from '../../types/document';

export function exportReportAsPdf(
  report: AuditReportResult,
  fileName: string,
  rules?: DocumentRules | null,
  fileDetails?: any
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let currentY = 18;

  // Header Banner
  doc.setFillColor(30, 41, 59); // Slate-800
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Formatiq — Word (.docx) Format Denetim Raporu', margin, 12);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225); // Slate-300
  const dateStr = new Date().toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  doc.text(`Tarih: ${dateStr}  |  Dosya: ${fileName || 'Belge.docx'}`, margin, 20);

  currentY = 36;

  // Status Summary Card
  const isCritical = report.summaryStats.critical > 0;
  const isWarning = report.summaryStats.warning > 0;
  const statusLabel = isCritical
    ? 'Kritik Sorunlar'
    : isWarning
    ? 'Bicim Uyarilari'
    : 'Tam Uyumlu';
  const statusColor: [number, number, number] = isCritical
    ? [239, 68, 68]
    : isWarning
    ? [249, 115, 22]
    : [16, 185, 129];

  doc.setFillColor(248, 250, 252); // Slate-50
  doc.setDrawColor(226, 232, 240); // Slate-200
  doc.roundedRect(margin, currentY, pageWidth - margin * 2, 20, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42); // Slate-900
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Denetim Durumu', margin + 4, currentY + 8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Toplam ${report.summaryStats.total} kural maddesi denetlendi.`, margin + 4, currentY + 14);

  doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
  doc.roundedRect(pageWidth - margin - 42, currentY + 3.5, 38, 13, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(statusLabel, pageWidth - margin - 23, currentY + 12, {
    align: 'center'
  });

  currentY += 26;

  // Stats Summary Table
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [['Toplam Kontrol', 'Kritik Sorunlar', 'Bicim Uyarilari', 'Manuel Kontrol', 'Tam Uyumlu']],
    body: [
      [
        `${report.summaryStats.total} Madde`,
        `${report.summaryStats.critical} Adet`,
        `${report.summaryStats.warning} Adet`,
        `${report.summaryStats.info} Adet`,
        `${report.summaryStats.success} Adet`
      ]
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [51, 65, 85],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 8.5,
      halign: 'center',
      textColor: [15, 23, 42]
    }
  });

  currentY = (doc as any).lastAutoTable.finalY + 8;

  // Comparison Metrics Table
  if (fileDetails && rules) {
    const tableBody = [
      [
        'Yazi Tipi (Font)',
        fileDetails.detectedFontFamily || 'Belirtilmedi',
        rules.typography?.allowed_font_families?.join(', ') || 'Standart'
      ],
      [
        'Punto',
        fileDetails.detectedFontSizePt ? `${fileDetails.detectedFontSizePt} pt` : 'Belirtilmedi',
        rules.typography?.body_text?.size_pt?.exact
          ? `${rules.typography.body_text.size_pt.exact} pt`
          : 'Belirtilmedi'
      ],
      [
        'Satir Araligi',
        fileDetails.detectedLineSpacing ? `${fileDetails.detectedLineSpacing}` : 'Belirtilmedi',
        rules.typography?.body_text?.line_spacing_value?.exact
          ? `${rules.typography.body_text.line_spacing_value.exact}`
          : 'Belirtilmedi'
      ],
      [
        'Kenar Bosluklari (Sol/Sag)',
        `${fileDetails.detectedMarginsMm?.left ?? '—'} mm / ${fileDetails.detectedMarginsMm?.right ?? '—'} mm`,
        `${rules.page_setup?.margins_mm?.left?.exact ?? '—'} mm / ${rules.page_setup?.margins_mm?.right?.exact ?? '—'} mm`
      ],
      [
        'Kenar Bosluklari (Ust/Alt)',
        `${fileDetails.detectedMarginsMm?.top ?? '—'} mm / ${fileDetails.detectedMarginsMm?.bottom ?? '—'} mm`,
        `${rules.page_setup?.margins_mm?.top?.exact ?? '—'} mm / ${rules.page_setup?.margins_mm?.bottom?.exact ?? '—'} mm`
      ],
      [
        'Ilk Satir Girintisi',
        fileDetails.detectedFirstLineIndentCm !== undefined
          ? `${fileDetails.detectedFirstLineIndentCm} cm`
          : 'Belirtilmedi',
        rules.typography?.body_text?.first_line_indent_cm?.exact !== undefined
          ? `${rules.typography.body_text.first_line_indent_cm.exact} cm`
          : 'Belirtilmedi'
      ],
      [
        'Toplam Kelime Hacmi',
        `${(fileDetails.totalWordCount || 0).toLocaleString('tr-TR')} kelime`,
        '—'
      ]
    ];

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: [['Parametre', 'Belgede Algilanan', 'Istenen Kural']],
      body: tableBody,
      theme: 'striped',
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: [255, 255, 255],
        fontSize: 8.5
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [15, 23, 42]
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;
  }

  // Detailed Issues Table
  if (report.issues.length > 0) {
    const issueRows = report.issues.map((issue) => [
      issue.severity === 'critical'
        ? 'Kritik'
        : issue.severity === 'warning'
        ? 'Uyari'
        : issue.severity === 'info'
        ? 'Bilgi'
        : 'Uyumlu',
      issue.title,
      issue.ruleExpected,
      issue.actualValue
    ]);

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: [['Durum', 'Kural Basligi', 'Beklenen Deger', 'Mevcut Deger']],
      body: issueRows,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontSize: 8.5
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [15, 23, 42]
      }
    });
  }

  const cleanName = (fileName || 'belge').replace(/\.docx$/i, '');
  doc.save(`${cleanName}_Denetim_Raporu.pdf`);
}

export const exportPdfReport = exportReportAsPdf;
