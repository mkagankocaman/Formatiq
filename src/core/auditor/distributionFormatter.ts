import {
  DetectedHeadingInfo,
  IssueSeverity,
  TypographyDistributionItem,
  ValueCountItem,
} from '../../types/document';

/**
 * Converts a parser `TypographyDistributionItem` array into a `ValueCountItem` array
 * sorted descending by paragraph count.
 */
export function fromTypographyDistribution<T extends string | number>(
  items: TypographyDistributionItem<T>[] | undefined
): ValueCountItem<T>[] {
  if (!items || items.length === 0) return [];
  return items
    .map((item) => ({
      value: item.value,
      count: Math.max(1, item.paragraphCount),
      sampleText: item.sampleText,
    }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Formats counted distribution values so every distinct value found in the document
 * is transparently listed with its occurrence count.
 */
export function formatCountedValues<T extends string | number>(
  items: ValueCountItem<T>[] | undefined,
  formatVal: (v: T) => string,
  unitLabel = 'adet',
  alwaysIncludeCountForSingle = false
): string {
  if (!items || items.length === 0) return '';
  if (items.length === 1) {
    const only = items[0];
    return alwaysIncludeCountForSingle
      ? `${formatVal(only.value)} (${only.count} ${unitLabel})`
      : formatVal(only.value);
  }
  const sorted = [...items].sort((a, b) => b.count - a.count);
  return sorted
    .map((it) => `${formatVal(it.value)} (${it.count} ${unitLabel})`)
    .join(', ');
}

/**
 * Resolves proportional audit severity:
 * - 0 violations -> 'success'
 * - Majority (> 50%) violating -> majoritySeverity ('critical' or 'warning')
 * - Minority / single outlier violating -> 'warning'
 */
export function resolveProportionalSeverity(
  totalCount: number,
  violatingCount: number,
  majoritySeverity: 'critical' | 'warning' = 'critical'
): IssueSeverity {
  if (violatingCount <= 0) return 'success';
  if (totalCount > 0 && violatingCount > totalCount / 2) {
    return majoritySeverity;
  }
  return 'warning';
}

/**
 * Groups detected headings of a level by their complete formatting profile and returns
 * a concise summary listing every distinct profile with its count.
 */
export function summarizeHeadingProfiles(
  headings: DetectedHeadingInfo[],
  alignLabels: Record<string, string>,
  caseLabels: Record<string, string>
): string {
  if (!headings || headings.length === 0) return '';

  const counts = new Map<string, number>();

  for (const h of headings) {
    const parts: string[] = [];
    if (h.fontSizePt !== undefined) {
      parts.push(`${h.fontSizePt} pt`);
    }
    if (h.bold !== undefined) {
      parts.push(h.bold ? 'Kalın' : 'Normal');
    }
    if (h.italic) {
      parts.push('İtalik');
    }
    if (h.alignment) {
      parts.push(alignLabels[h.alignment] || h.alignment);
    }
    if (h.caseType) {
      parts.push(caseLabels[h.caseType] || h.caseType);
    }
    if (h.pageBreakBefore) {
      parts.push('Yeni Sayfa');
    }
    const profile = parts.length > 0 ? parts.join(' · ') : 'Standart';
    counts.set(profile, (counts.get(profile) || 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([profile, count]) => `${profile} (${count} adet)`)
    .join(' | ');
}
