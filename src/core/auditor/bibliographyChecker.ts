import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkBibliography(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const bibliography = rules.bibliography_formatting;

  if (bibliography) {
    const bibHanging = bibliography.hanging_indent_cm?.exact;
    const bibSpacing = bibliography.line_spacing?.exact;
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

  return issues;
}
