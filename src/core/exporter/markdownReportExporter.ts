import { AuditReportResult, InstituteRules, IssueCategory, IssueSeverity } from '../../types/thesis';

export const CATEGORY_NAMES: Record<IssueCategory, string> = {
  margins: 'Sayfa Düzeni & Kenar Boşlukları',
  typography: 'Tipografi & Paragraf',
  headings: 'Başlık Hiyerarşisi (H1-H4)',
  page_numbering: 'Sayfa Numaralandırma',
  visuals: 'Tablo & Şekil Formatı',
  content: 'Kelime & Özet Kısıtları',
  bibliography: 'Kaynakça & Atıf Düzeni',
  ai_check: 'Akademik Değerlendirme'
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
  institute?: InstituteRules | null,
  fileDetails?: any
): void {
  const dateFormatted = new Date().toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const uniName =
    institute?.institute_metadata?.university || report.universityName || 'Belirtilmedi';
  const instName =
    institute?.institute_metadata?.institute || report.instituteName || 'Belirtilmedi';
  const versionYear = institute?.institute_metadata?.version_year
    ? `(${institute.institute_metadata.version_year} Kılavuzu)`
    : '';

  const complianceStatus =
    report.summaryStats.critical > 0
      ? 'Kritik Sorunlar Mevcut'
      : report.summaryStats.warning > 0
      ? 'Biçim Uyarıları Mevcut'
      : 'Tam Uyumlu';

  let md = `# Formatiq Tez Format Denetim Raporu\n\n`;
  md += `> **Oluşturulma Tarihi:** ${dateFormatted}\n`;
  md += `> **İncelenen Dosya:** \`${fileName || 'Tez Belgesi.docx'}\`\n`;
  md += `> **Seçilen Enstitü:** ${uniName} — ${instName} ${versionYear}\n\n`;

  md += `---\n\n`;
  md += `## 📊 Genel Uyum Özeti\n\n`;
  md += `- **Genel Durum:** **${complianceStatus}**\n`;
  md += `- **Toplam Kontrol Sayısı:** ${report.summaryStats.total}\n`;
  md += `- **❌ Kritik Hatalar:** ${report.summaryStats.critical}\n`;
  md += `- **⚠️ Biçim Uyarıları:** ${report.summaryStats.warning}\n`;
  md += `- **ℹ️ Manuel Kontrol (Bilgi):** ${report.summaryStats.info}\n`;
  md += `- **✅ Tam Uyumlu Kurallar:** ${report.summaryStats.success}\n\n`;

  if (fileDetails) {
    md += `### 📄 Tespit Edilen Belge Parametreleri\n\n`;
    md += `| Parametre | Tespit Edilen Değer | Kılavuz Beklentisi |\n`;
    md += `| :--- | :--- | :--- |\n`;
    md += `| **Yazı Tipi** | ${
      fileDetails.detectedFontFamily || 'Algılanamadı'
    } | ${
      institute?.typography?.allowed_font_families?.join(', ') || 'Standart'
    } |\n`;
    md += `| **Ana Metin Puntosu** | ${
      fileDetails.detectedFontSizePt
        ? `${fileDetails.detectedFontSizePt} pt`
        : 'Algılanamadı'
    } | ${
      institute?.typography?.body_text?.size_pt?.exact
        ? `${institute.typography.body_text.size_pt.exact} pt`
        : '12 pt'
    } |\n`;
    md += `| **Satır Aralığı** | ${
      fileDetails.detectedLineSpacing
        ? `${fileDetails.detectedLineSpacing} satır`
        : 'Algılanamadı'
    } | ${
      institute?.typography?.body_text?.line_spacing_value?.exact
        ? `${institute.typography.body_text.line_spacing_value.exact} satır`
        : '1.5 satır'
    } |\n`;
    md += `| **Kenar Boşlukları (Sol/Sağ)** | Sol: ${
      fileDetails.detectedMarginsMm?.left ?? '—'
    } mm / Sağ: ${fileDetails.detectedMarginsMm?.right ?? '—'} mm | Sol: ${
      institute?.page_setup?.margins_mm?.left?.exact ?? 30
    } mm / Sağ: ${institute?.page_setup?.margins_mm?.right?.exact ?? 25} mm |\n`;
    md += `| **Kenar Boşlukları (Üst/Alt)** | Üst: ${
      fileDetails.detectedMarginsMm?.top ?? '—'
    } mm / Alt: ${fileDetails.detectedMarginsMm?.bottom ?? '—'} mm | Üst: ${
      institute?.page_setup?.margins_mm?.top?.exact ?? 30
    } mm / Alt: ${institute?.page_setup?.margins_mm?.bottom?.exact ?? 25} mm |\n`;
    md += `| **İlk Satır Girintisi** | ${
      fileDetails.detectedFirstLineIndentCm !== undefined
        ? `${fileDetails.detectedFirstLineIndentCm} cm`
        : '—'
    } | ${
      institute?.typography?.body_text?.first_line_indent_cm?.exact ?? 1.0
    } cm |\n`;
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

  if (report.aiFeedback) {
    md += `---\n\n`;
    md += `## 🤖 Yapay Zeka Destekli Akademik Değerlendirme\n\n`;
    md += `### 1. Genel Akademik Özet\n${report.aiFeedback.overallSummary}\n\n`;
    md += `### 2. Yapısal Bölüm Değerlendirmesi\n${report.aiFeedback.structureEvaluation}\n\n`;
    md += `### 3. Akademik Dil ve Üslup\n${report.aiFeedback.academicToneEvaluation}\n\n`;
    md += `### 4. Kaynakça ve Atıf Değerlendirmesi\n${report.aiFeedback.bibliographyFeedback}\n\n`;

    if (
      report.aiFeedback.suggestedImprovements &&
      report.aiFeedback.suggestedImprovements.length > 0
    ) {
      md += `### 💡 İyileştirme Önerileri\n\n`;
      report.aiFeedback.suggestedImprovements.forEach((imp, i) => {
        md += `${i + 1}. ${imp}\n`;
      });
      md += `\n`;
    }
  }

  md += `---\n\n`;
  md += `*Bu rapor [Formatiq](https://ai.studio) Tez Biçimlendirme ve Denetleme Sistemi tarafından otomatik üretilmiştir.*\n`;

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const cleanName = (fileName || 'tez').replace(/\.docx$/i, '').replace(/\.txt$/i, '');
  a.download = `${cleanName}_Denetim_Raporu.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
