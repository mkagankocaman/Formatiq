import { AuditReportResult, DocumentRules, IssueCategory, IssueSeverity } from '../../types/document';

export const CATEGORY_NAMES: Record<IssueCategory, string> = {
  margins: 'Sayfa Düzeni & Kenar Boşlukları',
  typography: 'Tipografi & Paragraf',
  headings: 'Başlık Hiyerarşisi (H1-H4)',
  page_numbering: 'Sayfa Numaralandırma',
  visuals: 'Tablo & Şekil Formatı',
  content: 'Kelime Hacmi Sınırları'
};

export const SEVERITY_ICONS: Record<IssueSeverity, string> = {
  critical: '❌ KRİTİK',
  warning: '⚠️ UYARI',
  info: 'ℹ️ BİLGİ / MANUEL',
  success: '✅ UYUMLU'
};

export function exportReportAsMarkdown(
  report: AuditReportResult,
  fileName: string,
  rules?: DocumentRules | null,
  fileDetails?: any
): void {
  const dateFormatted = new Date().toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const complianceStatus =
    report.summaryStats.critical > 0
      ? 'Kritik Sorunlar Mevcut'
      : report.summaryStats.warning > 0
      ? 'Biçim Uyarıları Mevcut'
      : 'Tam Uyumlu';

  let md = `# Formatiq Word (.docx) Format Denetim Raporu\n\n`;
  md += `> **Oluşturulma Tarihi:** ${dateFormatted}\n`;
  md += `> **İncelenen Dosya:** \`${fileName || 'Belge.docx'}\`\n\n`;

  md += `---\n\n`;
  md += `## 📊 Genel Uyum Özeti\n\n`;
  md += `- **Genel Durum:** **${complianceStatus}**\n`;
  md += `- **Toplam Kontrol Sayısı:** ${report.summaryStats.total}\n`;
  md += `- **❌ Kritik Hatalar:** ${report.summaryStats.critical}\n`;
  md += `- **⚠️ Biçim Uyarıları:** ${report.summaryStats.warning}\n`;
  md += `- **ℹ️ Manuel Kontrol (Bilgi):** ${report.summaryStats.info}\n`;
  md += `- **✅ Tam Uyumlu Kurallar:** ${report.summaryStats.success}\n\n`;

  if (fileDetails && rules) {
    md += `### 📄 Tespit Edilen Belge Parametreleri\n\n`;
    md += `| Parametre | Tespit Edilen Değer | İstenen Kural |\n`;
    md += `| :--- | :--- | :--- |\n`;
    md += `| **Yazı Tipi** | ${
      fileDetails.detectedFontFamily || 'Algılanamadı'
    } | ${
      rules?.typography?.allowed_font_families?.join(', ') || 'Standart'
    } |\n`;
    md += `| **Ana Metin Puntosu** | ${
      fileDetails.detectedFontSizePt
        ? `${fileDetails.detectedFontSizePt} pt`
        : 'Algılanamadı'
    } | ${
      rules?.typography?.body_text?.size_pt?.exact
        ? `${rules.typography.body_text.size_pt.exact} pt`
        : 'Belirtilmedi'
    } |\n`;
    md += `| **Satır Aralığı** | ${
      fileDetails.detectedLineSpacing
        ? `${fileDetails.detectedLineSpacing} satır`
        : 'Algılanamadı'
    } | ${
      rules?.typography?.body_text?.line_spacing_value?.exact
        ? `${rules.typography.body_text.line_spacing_value.exact} satır`
        : 'Belirtilmedi'
    } |\n`;
    md += `| **Kenar Boşlukları (Sol/Sağ)** | Sol: ${
      fileDetails.detectedMarginsMm?.left ?? '—'
    } mm / Sağ: ${fileDetails.detectedMarginsMm?.right ?? '—'} mm | Sol: ${
      rules?.page_setup?.margins_mm?.left?.exact ?? '—'
    } mm / Sağ: ${rules?.page_setup?.margins_mm?.right?.exact ?? '—'} mm |\n`;
    md += `| **Kenar Boşlukları (Üst/Alt)** | Üst: ${
      fileDetails.detectedMarginsMm?.top ?? '—'
    } mm / Alt: ${fileDetails.detectedMarginsMm?.bottom ?? '—'} mm | Üst: ${
      rules?.page_setup?.margins_mm?.top?.exact ?? '—'
    } mm / Alt: ${rules?.page_setup?.margins_mm?.bottom?.exact ?? '—'} mm |\n`;
    md += `| **İlk Satır Girintisi** | ${
      fileDetails.detectedFirstLineIndentCm !== undefined
        ? `${fileDetails.detectedFirstLineIndentCm} cm`
        : '—'
    } | ${
      rules?.typography?.body_text?.first_line_indent_cm?.exact !== undefined
        ? `${rules.typography.body_text.first_line_indent_cm.exact} cm`
        : 'Belirtilmedi'
    } |\n`;
    md += `| **Toplam Kelime Sayısı** | ${(
      fileDetails.totalWordCount || 0
    ).toLocaleString('tr-TR')} kelime | — |\n`;
    md += `| **Tespit Edilen Başlıklar** | ${
      fileDetails.detectedHeadingsCount || 0
    } adet | — |\n\n`;
  }

  md += `---\n\n`;
  md += `## 🔍 Detaylı Denetim Maddeleri\n\n`;

  const groupedIssues: Record<string, typeof report.issues> = {};
  report.issues.forEach((issue) => {
    const cat = CATEGORY_NAMES[issue.category] || issue.category;
    if (!groupedIssues[cat]) groupedIssues[cat] = [];
    groupedIssues[cat].push(issue);
  });

  Object.entries(groupedIssues).forEach(([category, issues]) => {
    md += `### ${category}\n\n`;
    issues.forEach((issue, idx) => {
      const icon = SEVERITY_ICONS[issue.severity] || '•';
      md += `#### ${idx + 1}. ${issue.title} [${icon}]\n\n`;
      md += `${issue.description}\n\n`;

      if (issue.severity !== 'success') {
        md += `- **Beklenen Kural:** \`${issue.ruleExpected}\`\n`;
        md += `- **Belgede Bulunan:** \`${issue.actualValue}\`\n`;
        if (issue.location) {
          md += `- **Konum:** ${issue.location}\n`;
        }
        if (issue.fixInstructions) {
          md += `\n> **💡 Word'de Düzeltme Adımı:**  \n> ${issue.fixInstructions.replace(
            /\n/g,
            '\n> '
          )}\n\n`;
        }
      }
      md += `\n`;
    });
  });

  md += `---\n\n`;
  md += `*Bu rapor [Formatiq](https://formatiq.app) Word Biçimlendirme ve Denetleme Sistemi tarafından yerel olarak üretilmiştir.*\n`;

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const cleanName = (fileName || 'belge').replace(/\.docx$/i, '');
  a.download = `${cleanName}_Denetim_Raporu.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const exportMarkdownReport = exportReportAsMarkdown;
