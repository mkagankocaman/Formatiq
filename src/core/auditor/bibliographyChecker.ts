import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkBibliography(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const bibliography = rules.bibliography_formatting;

  const fileInfo = state.fileInfo;
  const bibCount = fileInfo.bibliography?.count ?? 0;

  if (bibliography) {
    const bibHanging = bibliography.hanging_indent_cm?.exact;
    const bibSpacing = bibliography.line_spacing?.exact;

    if (bibCount === 0) {
      issues.push({
        id: 'bibliography_missing_error',
        category: 'bibliography',
        severity: 'critical',
        title: 'Kaynakça Bölümü Bulunamadı',
        description: `${rules.institute_metadata.university} tez yazım standartlarına göre tezin sonunda "KAYNAKÇA" (veya REFERENCES) ana bölümü zorunludur.`,
        ruleExpected: 'KAYNAKÇA Ana Bölümü Mevcut',
        actualValue: 'Kaynakça Bulunamadı',
        location: 'Belge Sonu',
        fixInstructions: "Word'de: Tezinizin sonuna 1. Düzey 'KAYNAKÇA' başlığı açarak atıf yapılan tüm eserleri ekleyin."
      });
    } else {
      const detectedBib = fileInfo.bibliography;
      let hasFormatViolation = false;

      // 1. Asılı Girinti (Hanging Indent) Kontrolü
      if (bibHanging !== null && bibHanging !== undefined) {
        const actualHanging = detectedBib?.hangingIndentCm ?? 0;
        if (Math.abs(actualHanging - bibHanging) > 0.15) {
          hasFormatViolation = true;
          issues.push({
            id: 'bib_hanging_indent_diff',
            category: 'bibliography',
            severity: 'warning',
            title: 'Kaynakça Asılı Girinti Uyuşmazlığı',
            description: `Kaynakça maddeleri ${bibHanging} cm asılı girinti (hanging indent) ile yazılmalıdır. Algılanan: ${actualHanging} cm.`,
            ruleExpected: `${bibHanging} cm Asılı Girinti`,
            actualValue: `${actualHanging} cm`,
            location: 'Kaynakça Paragrafları',
            fixInstructions: `Word'de kaynakça paragraflarını seçip Paragraf Ayarları > Özel: Asılı > Değer: ${bibHanging} cm yapın.`
          });
        }
      }

      // 2. Satır Aralığı (Line Spacing) Kontrolü
      if (bibSpacing !== null && bibSpacing !== undefined) {
        const actualSpacing = detectedBib?.lineSpacing ?? 1.0;
        if (Math.abs(actualSpacing - bibSpacing) > 0.05) {
          hasFormatViolation = true;
          issues.push({
            id: 'bib_line_spacing_diff',
            category: 'bibliography',
            severity: 'warning',
            title: 'Kaynakça Satır Aralığı Uyuşmazlığı',
            description: `Kaynakça maddeleri ${bibSpacing} satır aralığı ile yazılmalıdır. Algılanan: ${actualSpacing} satır.`,
            ruleExpected: `${bibSpacing} Satır Aralığı`,
            actualValue: `${actualSpacing} Satır Aralığı`,
            location: 'Kaynakça Paragrafları',
            fixInstructions: `Word'de kaynakça paragraflarının satır aralığını ${bibSpacing} yapın.`
          });
        }
      }

      // 3. Hizalama Kontrolü
      const allowedAlign = bibliography.alignment?.allowed;
      if (allowedAlign && allowedAlign.length > 0 && detectedBib?.alignment) {
        const actualAlign = detectedBib.alignment;
        const isAlignOk = allowedAlign.some(
          (a) => a.toLowerCase() === actualAlign.toLowerCase() || (a === 'justified' && actualAlign === 'both')
        );
        if (!isAlignOk) {
          hasFormatViolation = true;
          issues.push({
            id: 'bib_alignment_diff',
            category: 'bibliography',
            severity: 'warning',
            title: 'Kaynakça Hizalama Uyuşmazlığı',
            description: `Kaynakça maddeleri ${allowedAlign.join('/')} hizalanmalıdır. Algılanan: ${actualAlign}.`,
            ruleExpected: allowedAlign.join('/'),
            actualValue: actualAlign,
            location: 'Kaynakça Paragrafları',
            fixInstructions: `Word'de kaynakça paragraflarını ${allowedAlign[0]} olarak hizalayın.`
          });
        }
      }

      if (!hasFormatViolation) {
        issues.push({
          id: 'bibliography_format_ok',
          category: 'bibliography',
          severity: 'success',
          title: 'Kaynakça Format Standardı Uygun',
          description: `Kaynak listesi (${bibCount} kaynak)${
            bibSpacing ? `: ${bibSpacing} satır aralığı, ` : ' '
          }${
            bibHanging ? `${bibHanging} cm Asılı Girinti ` : ''
          }kılavuz standartlarına uygundur.`,
          ruleExpected: `${bibHanging ? `${bibHanging} cm Asılı Girinti` : 'Kılavuza Uygun Kaynakça'}`,
          actualValue: `${detectedBib?.hangingIndentCm ?? bibHanging ?? 1.25} cm Asılı Girinti`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  return issues;
}
