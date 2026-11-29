import { DocumentRules, AuditIssue, DocumentAnalysisState } from '../../types/document';

export function checkContentConstraints(
  state: DocumentAnalysisState,
  rules: DocumentRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const constraints = rules.content_constraints;
  const fileInfo = state.fileInfo;
  const totalWords = fileInfo.totalWordCount || 0;

  if (!constraints?.total_words) return issues;

  const minWords = constraints.total_words.min;
  const maxWords = constraints.total_words.max;

  if (minWords !== null && minWords !== undefined || maxWords !== null && maxWords !== undefined) {
    const isBelowMin = minWords != null && totalWords < minWords;
    const isAboveMax = maxWords != null && totalWords > maxWords;

    const expectedRangeLabel =
      minWords != null && maxWords != null
        ? `${minWords.toLocaleString('tr-TR')} - ${maxWords.toLocaleString('tr-TR')} kelime`
        : minWords != null
        ? `En az ${minWords.toLocaleString('tr-TR')} kelime`
        : `En fazla ${maxWords!.toLocaleString('tr-TR')} kelime`;

    if (isBelowMin || isAboveMax) {
      issues.push({
        id: 'total_words_range_diff',
        category: 'content',
        severity: 'warning',
        title: 'Toplam Kelime Sınırı Uyuşmazlığı',
        description: `Belge toplam kelime hacmi belirlenen (${expectedRangeLabel}) aralığında olmalıdır. Algılanan metin: ${totalWords.toLocaleString(
          'tr-TR'
        )} kelime.`,
        ruleExpected: expectedRangeLabel,
        actualValue: `${totalWords.toLocaleString('tr-TR')} kelime`,
        fixInstructions: `Belgenin kelime hacmini belirlenen kural aralığına (${expectedRangeLabel}) göre düzenleyin.`
      });
    } else {
      issues.push({
        id: 'total_words_range_ok',
        category: 'content',
        severity: 'success',
        title: 'Toplam Kelime Sayısı Kurala Uygun',
        description: `Belgenin toplam kelime hacmi (${totalWords.toLocaleString(
          'tr-TR'
        )} kelime) belirlenen limitler (${expectedRangeLabel}) dahilindedir.`,
        ruleExpected: expectedRangeLabel,
        actualValue: `${totalWords.toLocaleString('tr-TR')} kelime`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
