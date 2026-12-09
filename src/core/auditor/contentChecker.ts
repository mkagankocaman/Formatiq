import { DocumentRules, AuditIssue, DocumentAnalysisState } from '../../types/document';
import { AuditLocale, resolveLocaleUnitLabel } from './distributionFormatter';

export function checkContentConstraints(
  state: DocumentAnalysisState,
  rules: DocumentRules,
  locale: AuditLocale = 'tr'
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const constraints = rules.content_constraints;
  const fileInfo = state.fileInfo;
  const totalWords = fileInfo.totalWordCount || 0;
  const isEn = locale === 'en';
  const numberLocale = isEn ? 'en-US' : 'tr-TR';
  const wordUnit = resolveLocaleUnitLabel('word', locale);

  if (!constraints?.total_words) return issues;

  const minWords = constraints.total_words.min;
  const maxWords = constraints.total_words.max;

  if (
    (minWords !== null && minWords !== undefined) ||
    (maxWords !== null && maxWords !== undefined)
  ) {
    const isBelowMin = minWords != null && totalWords < minWords;
    const isAboveMax = maxWords != null && totalWords > maxWords;

    const expectedRangeLabel =
      minWords != null && maxWords != null
        ? `${minWords.toLocaleString(numberLocale)} - ${maxWords.toLocaleString(numberLocale)} ${wordUnit}`
        : minWords != null
        ? isEn
          ? `At least ${minWords.toLocaleString(numberLocale)} ${wordUnit}`
          : `En az ${minWords.toLocaleString(numberLocale)} ${wordUnit}`
        : isEn
        ? `At most ${maxWords!.toLocaleString(numberLocale)} ${wordUnit}`
        : `En fazla ${maxWords!.toLocaleString(numberLocale)} ${wordUnit}`;

    const totalWordsFormatted = `${totalWords.toLocaleString(numberLocale)} ${wordUnit}`;

    if (isBelowMin || isAboveMax) {
      issues.push({
        id: 'total_words_range_diff',
        category: 'content',
        severity: 'warning',
        title: isEn ? 'Total Word Count Out of Range' : 'Toplam Kelime Sınırı Uyuşmazlığı',
        description: isEn
          ? `The document's total word count must be within the specified range (${expectedRangeLabel}). Detected: ${totalWordsFormatted}.`
          : `Belge toplam kelime hacmi belirlenen (${expectedRangeLabel}) aralığında olmalıdır. Algılanan metin: ${totalWordsFormatted}.`,
        ruleExpected: expectedRangeLabel,
        actualValue: totalWordsFormatted,
        fixInstructions: isEn
          ? `Adjust the document word count to fall within the specified range (${expectedRangeLabel}).`
          : `Belgenin kelime hacmini belirlenen kural aralığına (${expectedRangeLabel}) göre düzenleyin.`,
      });
    } else {
      issues.push({
        id: 'total_words_range_ok',
        category: 'content',
        severity: 'success',
        title: isEn ? 'Total Word Count Compliant' : 'Toplam Kelime Sayısı Kurala Uygun',
        description: isEn
          ? `The document's total word count (${totalWordsFormatted}) is within the specified limits (${expectedRangeLabel}).`
          : `Belgenin toplam kelime hacmi (${totalWordsFormatted}) belirlenen limitler (${expectedRangeLabel}) dahilindedir.`,
        ruleExpected: expectedRangeLabel,
        actualValue: totalWordsFormatted,
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    }
  }

  return issues;
}
