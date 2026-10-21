import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AuditReportResult, InstituteRules } from '../../types/thesis';
import { CATEGORY_NAMES } from './markdownReportExporter';

export function exportReportAsPdf(
  report: AuditReportResult,
  fileName: string,
  institute?: InstituteRules | null,
  fileDetails?: any
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let currentY = 18;

  // Header Banner
  doc.setFillColor(30, 41, 59); // Slate-800
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Formatiq — Tez Format Denetim Raporu', margin, 12);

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
  doc.text(`Tarih: ${dateStr}  |  Dosya: ${fileName || 'Tez_Belgesi.docx'}`, margin, 20);

  currentY = 36;

  // University & Institute Box
  const uniName =
    institute?.institute_metadata?.university || report.universityName || 'Belirtilmedi';
  const instName =
    institute?.institute_metadata?.institute || report.instituteName || 'Belirtilmedi';
  const versionYear = institute?.institute_metadata?.version_year
    ? `(${institute.institute_metadata.version_year} Kılavuzu)`
    : '';

  doc.setFillColor(248, 250, 252); // Slate-50
  doc.setDrawColor(226, 232, 240); // Slate-200
  doc.roundedRect(margin, currentY, pageWidth - margin * 2, 20, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42); // Slate-900
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Hedef Enstitü: ${uniName}`, margin + 4, currentY + 7);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105); // Slate-600
  doc.text(`${instName} ${versionYear}`, margin + 4, currentY + 14);

  // Compliance Status Badge in Box (Non-numerical per User Directive)
  const isCritical = report.summaryStats.critical > 0;
  const isWarning = report.summaryStats.warning > 0;
  const statusLabel = isCritical
    ? 'Kritik Sorunlar'
    : isWarning
    ? 'Biçim Uyarıları'
    : 'Tam Uyumlu';
  const statusColor: [number, number, number] = isCritical
    ? [239, 68, 68]
    : isWarning
    ? [249, 115, 22]
    : [16, 185, 129];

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

  // Parameter Comparison Summary if available
  if (fileDetails) {
    const tableBody = [
      [
        'Yazi Tipi (Font)',
        fileDetails.detectedFontFamily || 'Belirtilmedi',
        institute?.typography?.allowed_font_families?.join(', ') || 'Standart'
      ],
      [
        'Punto',
        fileDetails.detectedFontSizePt ? `${fileDetails.detectedFontSizePt} pt` : 'Belirtilmedi',
        institute?.typography?.body_text?.size_pt?.exact
          ? `${institute.typography.body_text.size_pt.exact} pt`
          : '12 pt'
      ],
      [
        'Satir Araligi',
        fileDetails.detectedLineSpacing
          ? `${fileDetails.detectedLineSpacing} satir`
          : 'Belirtilmedi',
        institute?.typography?.body_text?.line_spacing_value?.exact
          ? `${institute.typography.body_text.line_spacing_value.exact} satir`
          : '1.5 satir'
      ],
      [
        'Kenar Bosluklari (Sol / Sag)',
        `${fileDetails.detectedMarginsMm?.left ?? '-'} mm / ${
          fileDetails.detectedMarginsMm?.right ?? '-'
        } mm`,
        `${institute?.page_setup?.margins_mm?.left?.exact ?? 30} mm / ${
          institute?.page_setup?.margins_mm?.right?.exact ?? 25
        } mm`
      ],
      [
        'Kenar Bosluklari (Ust / Alt)',
        `${fileDetails.detectedMarginsMm?.top ?? '-'} mm / ${
          fileDetails.detectedMarginsMm?.bottom ?? '-'
        } mm`,
        `${institute?.page_setup?.margins_mm?.top?.exact ?? 30} mm / ${
          institute?.page_setup?.margins_mm?.bottom?.exact ?? 25
        } mm`
      ],
      [
        'Ilk Satir Girintisi',
        fileDetails.detectedFirstLineIndentCm !== undefined
          ? `${fileDetails.detectedFirstLineIndentCm} cm`
          : '-',
        `${institute?.typography?.body_text?.first_line_indent_cm?.exact ?? 1.0} cm`
      ]
    ];

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: [['Temel Parametre', 'Belgenizde Algilanan', 'Kilavuz Kurali']],
      body: tableBody,
      theme: 'striped',
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59]
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;
  }

  // Check if we need page break
  if (currentY > pageHeight - 40) {
    doc.addPage();
    currentY = 20;
  }

  // Issues Detailed Table
  const issueRows = report.issues.map((issue, idx) => {
    const sevLabel =
      issue.severity === 'critical'
        ? 'Kritik'
        : issue.severity === 'warning'
        ? 'Uyari'
        : issue.severity === 'info'
        ? 'Bilgi'
        : 'Uyumlu';
    const catLabel = CATEGORY_NAMES[issue.category] || issue.category;
    const details =
      issue.severity === 'success'
        ? issue.description
        : `${issue.description}\n[Beklenen: ${issue.ruleExpected} | Mevcut: ${issue.actualValue}]\nWord Cozumu: ${
            issue.fixInstructions || '-'
          }`;

    return [(idx + 1).toString(), sevLabel, catLabel, issue.title, details];
  });

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Detayli Format Denetim Bulgulari', margin, currentY);
  currentY += 4;

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [['#', 'Durum', 'Kategori', 'Baslik', 'Aciklama ve Duzeltme Talimati']],
    body: issueRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42]
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 32 },
      3: { cellWidth: 42, fontStyle: 'bold' },
      4: { cellWidth: 'auto' }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const val = data.cell.raw;
        if (val === 'Kritik') {
          data.cell.styles.textColor = [220, 38, 38];
        } else if (val === 'Uyari') {
          data.cell.styles.textColor = [217, 119, 6];
        } else if (val === 'Bilgi') {
          data.cell.styles.textColor = [2, 132, 199];
        } else {
          data.cell.styles.textColor = [22, 163, 74];
        }
      }
    }
  });

  currentY = (doc as any).lastAutoTable.finalY + 8;

  // AI Feedback section if exists
  if (report.aiFeedback) {
    if (currentY > pageHeight - 50) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(109, 40, 217);
    doc.text('Yapay Zeka Destekli Akademik Degerlendirme', margin, currentY);
    currentY += 6;

    const aiRows = [
      ['Genel Akademik Ozet', report.aiFeedback.overallSummary],
      ['Yapisal Duzen', report.aiFeedback.structureEvaluation],
      ['Akademik Dil & Uslup', report.aiFeedback.academicToneEvaluation],
      ['Kaynakca & Atif Uyumu', report.aiFeedback.bibliographyFeedback]
    ];

    if (report.aiFeedback.suggestedImprovements?.length) {
      aiRows.push([
        'Onerilen Iyilestirmeler',
        report.aiFeedback.suggestedImprovements.join('\n• ')
      ]);
    }

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: [['Degerlendirme Alani', 'Akademik Gorus & Oneriler']],
      body: aiRows,
      theme: 'grid',
      headStyles: {
        fillColor: [109, 40, 217],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59]
      },
      columnStyles: {
        0: { cellWidth: 45, fontStyle: 'bold' },
        1: { cellWidth: 'auto' }
      }
    });
  }

  // Footer on all pages
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Sayfa ${i} / ${totalPages}  •  Formatiq Tez Format Denetim ve Otomasyon Sistemi`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  // Save PDF
  const cleanName = (fileName || 'tez').replace(/\.docx$/i, '').replace(/\.txt$/i, '');
  doc.save(`${cleanName}_Format_Denetim_Raporu.pdf`);
}
