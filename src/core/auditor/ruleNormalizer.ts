import { RuleExactMinMax } from '../../types/document';

export type CanonicalCaseType = 'uppercase' | 'title_case' | 'lowercase';
export type CanonicalAlignment = 'left' | 'center' | 'right' | 'justified';
export type CanonicalCaptionPosition = 'above' | 'below';
export type CanonicalPageNumStyle = 'roman_lowercase' | 'roman_uppercase' | 'arabic';

/**
 * Normalizes heading case strings from institute rule JSONs
 * (e.g. "UPPERCASE", "uppercase", "Title Case", "title_case", "all_caps").
 */
export function normalizeCaseRule(raw?: string | null): CanonicalCaseType | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'uppercase' || s === 'all_caps') return 'uppercase';
  if (s === 'title_case' || s === 'capitalize') return 'title_case';
  if (s === 'lowercase') return 'lowercase';
  return undefined;
}

/**
 * Normalizes paragraph/heading alignment values across OpenXML ("both", "left", "center", "right")
 * and rule JSONs ("justified", "two_sided", "left", "center", "right").
 */
export function normalizeAlignment(raw?: string | null): CanonicalAlignment | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toLowerCase().replace(/[-_\s]+/g, '');
  if (s === 'both' || s === 'justified' || s === 'justify' || s === 'twosided' || s === 'ikiye' || s === 'ikiyana') {
    return 'justified';
  }
  if (s === 'center' || s === 'centered' || s === 'ortali' || s === 'orta') return 'center';
  if (s === 'right' || s === 'saga') return 'right';
  if (s === 'left' || s === 'start' || s === 'sola') return 'left';
  return undefined;
}

/**
 * Normalizes table/figure caption position rules
 * (e.g. "above", "table_above", "top_center", "below", "figure_below", "bottom_left").
 */
export function normalizeCaptionPosition(raw?: string | null): CanonicalCaptionPosition | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toLowerCase().replace(/[-_\s]+/g, '');
  if (s === 'above' || s.startsWith('top') || s.includes('above')) return 'above';
  if (s === 'below' || s.startsWith('bottom') || s.includes('below')) return 'below';
  return undefined;
}

/**
 * Normalizes page numbering format styles from rule JSONs and OpenXML w:pgNumType
 * ("lower_roman", "roman_lowercase", "roman_lower", "lowerRoman", "upperRoman", "decimal", "arabic", "latin").
 */
export function normalizePageNumStyle(raw?: string | null): CanonicalPageNumStyle | 'roman_any' | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'arabic' || s === 'decimal' || s === 'latin') return 'arabic';
  if (s === 'lower_roman' || s === 'roman_lowercase' || s === 'roman_lower' || s === 'lowerroman') {
    return 'roman_lowercase';
  }
  if (s === 'upper_roman' || s === 'roman_uppercase' || s === 'roman_upper' || s === 'upperroman') {
    return 'roman_uppercase';
  }
  if (s === 'roman') return 'roman_any';
  return undefined;
}

/**
 * Checks whether a detected page number style satisfies a list of allowed rule styles.
 */
export function isPageNumStyleAllowed(
  detected: CanonicalPageNumStyle | undefined,
  allowedList: string[] | null | undefined
): boolean {
  if (!detected || !allowedList || allowedList.length === 0) return true;
  return allowedList.some((allowedRaw) => {
    const norm = normalizePageNumStyle(allowedRaw);
    if (!norm) return false;
    if (norm === 'roman_any') {
      return detected === 'roman_lowercase' || detected === 'roman_uppercase';
    }
    return norm === detected;
  });
}

export interface NumericRuleEvalResult {
  isSpecified: boolean;
  isMatch: boolean;
  mode: 'exact' | 'range' | 'none';
  expectedText: string;
  status: 'pass' | 'warning' | 'fail';
}

/**
 * Unified evaluator for RuleExactMinMax<number> so Auditor checkers and MetricsComparison
 * always apply identical tolerance and formatting logic.
 */
export function evaluateNumericRule(
  actual: number | undefined,
  rule: RuleExactMinMax<number> | undefined | null,
  unitOrTolerance: string | number = '',
  maybeTolerance?: number
): NumericRuleEvalResult {
  const unit = typeof unitOrTolerance === 'string' ? unitOrTolerance : '';
  const tolerance =
    typeof unitOrTolerance === 'number'
      ? unitOrTolerance
      : maybeTolerance !== undefined
      ? maybeTolerance
      : 0.1;

  if (!rule) {
    return {
      isSpecified: false,
      isMatch: true,
      mode: 'none',
      expectedText: 'Belirtilmemiş',
      status: 'pass'
    };
  }

  const { exact, min, max } = rule;
  const unitSuffix = unit ? ` ${unit}` : '';

  if (exact !== null && exact !== undefined) {
    const isMatch = actual !== undefined ? Math.abs(actual - exact) <= tolerance : false;
    return {
      isSpecified: true,
      isMatch,
      mode: 'exact',
      expectedText: `${exact}${unitSuffix}`,
      status: isMatch ? 'pass' : 'fail'
    };
  }

  if ((min !== null && min !== undefined) || (max !== null && max !== undefined)) {
    const minOk = min === null || min === undefined || (actual !== undefined && actual >= min - tolerance);
    const maxOk = max === null || max === undefined || (actual !== undefined && actual <= max + tolerance);
    const isMatch = actual !== undefined ? minOk && maxOk : false;

    const expectedText =
      min != null && max != null
        ? `${min} - ${max}${unitSuffix}`
        : min != null
        ? `En az ${min}${unitSuffix}`
        : `En fazla ${max}${unitSuffix}`;

    return {
      isSpecified: true,
      isMatch,
      mode: 'range',
      expectedText,
      status: isMatch ? 'pass' : 'warning'
    };
  }

  return {
    isSpecified: false,
    isMatch: true,
    mode: 'none',
    expectedText: 'Belirtilmemiş',
    status: 'pass'
  };
}
