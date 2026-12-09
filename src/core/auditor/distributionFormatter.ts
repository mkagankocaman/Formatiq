import {
  DetectedHeadingInfo,
  DetectedValueListItem,
  IssueSeverity,
  TypographyDistributionItem,
  ValueCountItem,
} from '../../types/document';

export type AuditLocale = 'tr' | 'en';

export type AuditUnitKind =
  | 'item'
  | 'section'
  | 'paragraph'
  | 'table'
  | 'figure'
  | 'footnote'
  | 'quote'
  | 'word';

const UNIT_LABELS: Record<AuditLocale, Record<AuditUnitKind, string>> = {
  tr: {
    item: 'adet',
    section: 'bölüm',
    paragraph: 'paragraf',
    table: 'tablo',
    figure: 'şekil',
    footnote: 'dipnot',
    quote: 'alıntı',
    word: 'kelime',
  },
  en: {
    item: 'items',
    section: 'sections',
    paragraph: 'paragraphs',
    table: 'tables',
    figure: 'figures',
    footnote: 'footnotes',
    quote: 'quotes',
    word: 'words',
  },
};

export function resolveLocaleUnitLabel(
  kind: AuditUnitKind,
  locale: AuditLocale = 'tr'
): string {
  return UNIT_LABELS[locale]?.[kind] ?? UNIT_LABELS.tr[kind];
}

export interface CountedValueItemOptions<T> {
  alwaysIncludeCountForSingle?: boolean;
  isMatch?: (v: T) => boolean;
  locale?: AuditLocale;
}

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
 * Builds structured list items for counted distribution values, sorted descending by count,
 * with optional match/mismatch state tagging against the active rule.
 */
export function buildCountedValueItems<T extends string | number>(
  items: ValueCountItem<T>[] | undefined,
  formatVal: (v: T) => string,
  unitLabel?: string,
  options?: CountedValueItemOptions<T>
): DetectedValueListItem[] {
  if (!items || items.length === 0) return [];
  const resolvedUnitLabel =
    unitLabel ?? resolveLocaleUnitLabel('item', options?.locale ?? 'tr');
  const alwaysIncludeCountForSingle = options?.alwaysIncludeCountForSingle ?? false;
  const isMatch = options?.isMatch;

  const resolveState = (value: T): DetectedValueListItem['matchState'] => {
    if (!isMatch) return 'neutral';
    return isMatch(value) ? 'match' : 'mismatch';
  };

  if (items.length === 1) {
    const only = items[0];
    return [
      {
        text: alwaysIncludeCountForSingle
          ? `${formatVal(only.value)} (${only.count} ${resolvedUnitLabel})`
          : formatVal(only.value),
        matchState: resolveState(only.value),
      },
    ];
  }

  return [...items]
    .sort((a, b) => b.count - a.count)
    .map((it) => ({
      text: `${formatVal(it.value)} (${it.count} ${resolvedUnitLabel})`,
      matchState: resolveState(it.value),
    }));
}

/**
 * Formats counted distribution values so every distinct value found in the document
 * is transparently listed with its occurrence count.
 */
export function formatCountedValues<T extends string | number>(
  items: ValueCountItem<T>[] | undefined,
  formatVal: (v: T) => string,
  unitLabel?: string,
  alwaysIncludeCountForSingle = false,
  locale: AuditLocale = 'tr'
): string {
  return buildCountedValueItems(items, formatVal, unitLabel, {
    alwaysIncludeCountForSingle,
    locale,
  })
    .map((item) => item.text)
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

function formatHeadingProfileLabel(
  h: DetectedHeadingInfo,
  alignLabels: Record<string, string>,
  caseLabels: Record<string, string>,
  locale: AuditLocale = 'tr'
): string {
  const isEn = locale === 'en';
  const parts: string[] = [];
  if (h.fontSizePt !== undefined) {
    parts.push(`${h.fontSizePt} pt`);
  }
  if (h.bold !== undefined) {
    parts.push(isEn ? (h.bold ? 'Bold' : 'Regular') : h.bold ? 'Kalın' : 'Normal');
  }
  if (h.italic) {
    parts.push(isEn ? 'Italic' : 'İtalik');
  }
  if (h.alignment) {
    parts.push(alignLabels[h.alignment] || h.alignment);
  }
  if (h.caseType) {
    parts.push(caseLabels[h.caseType] || h.caseType);
  }
  if (h.pageBreakBefore) {
    parts.push(isEn ? 'Page Break' : 'Yeni Sayfa');
  }
  return parts.length > 0 ? parts.join(' · ') : isEn ? 'Standard' : 'Standart';
}

/**
 * Groups detected headings of a level by their complete formatting profile and returns
 * structured list items sorted descending by count, flagging profiles with any rule violation.
 */
export function buildHeadingProfileItems(
  headings: DetectedHeadingInfo[],
  alignLabels: Record<string, string>,
  caseLabels: Record<string, string>,
  isHeadingMatch?: (h: DetectedHeadingInfo) => boolean,
  locale: AuditLocale = 'tr'
): DetectedValueListItem[] {
  if (!headings || headings.length === 0) return [];

  const unitLabel = resolveLocaleUnitLabel('item', locale);
  const groups = new Map<string, { count: number; hasMismatch: boolean }>();

  for (const h of headings) {
    const profile = formatHeadingProfileLabel(h, alignLabels, caseLabels, locale);
    const matches = isHeadingMatch ? isHeadingMatch(h) : true;
    const existing = groups.get(profile);
    if (existing) {
      existing.count += 1;
      if (!matches) {
        existing.hasMismatch = true;
      }
    } else {
      groups.set(profile, { count: 1, hasMismatch: !matches });
    }
  }

  return Array.from(groups.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([profile, group]) => ({
      text: `${profile} (${group.count} ${unitLabel})`,
      matchState: !isHeadingMatch
        ? 'neutral'
        : group.hasMismatch
          ? 'mismatch'
          : 'match',
    }));
}

/**
 * Groups detected headings of a level by their complete formatting profile and returns
 * a concise summary listing every distinct profile with its count.
 */
export function summarizeHeadingProfiles(
  headings: DetectedHeadingInfo[],
  alignLabels: Record<string, string>,
  caseLabels: Record<string, string>,
  locale: AuditLocale = 'tr'
): string {
  return buildHeadingProfileItems(headings, alignLabels, caseLabels, undefined, locale)
    .map((item) => item.text)
    .join(' | ');
}
