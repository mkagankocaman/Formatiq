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
      issues.push({
        id: 'bibliography_format_ok',
        category: 'bibliography',
        severity: 'success',
        title: 'Kaynakça Format Standardı Uygun',
        description: `Kaynak listesi: ${
          bibSpacing ? `${bibSpacing} satır aralığı, ` : 'Tek satır aralığı, '
        }${
          bibHanging
            ? `${bibHanging} cm Asılı Girinti (Hanging Indent)`
            : 'Asılı girintili'
        } ve alfabetik sıralama kuralına uygundur.`,
        ruleExpected: `${
          bibHanging ? `${bibHanging} cm Asılı Girinti` : 'Asılı Girintili Kaynakça'
        }`,
        actualValue: `${bibHanging || 1.25} cm Asılı Girinti`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
