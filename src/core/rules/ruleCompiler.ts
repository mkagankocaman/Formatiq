/**
 * Rule Compiler
 * Compiles reactive ManualRuleFormState into a pure DocumentRules object.
 * Empty fields become null (meaning "Don't touch / Don't enforce" in both Auditor and AutoFixer).
 */

import {
  ManualRuleFormState,
  DocumentRules,
  HeadingFormDetail,
  HeadingLevelDetail,
  RuleExactMinMax,
  RuleAllowedList,
  FontSizePair,
  CompiledFontSizePair
} from '../../types/document';

function isValidNumericSize(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && !isNaN(val);
}

/**
 * Resolves effective normalized Font–Size pairs from a rule form, falling back
 * cleanly to legacy `allowedFonts` + `fontSizePt` fields when `fontSizePairs` has no active rows.
 */
export function normalizeFontSizePairsFromForm(
  form: Pick<ManualRuleFormState, 'fontSizePairs' | 'allowedFonts' | 'fontSizePt'>
): FontSizePair[] {
  const rawPairs = Array.isArray(form.fontSizePairs) ? form.fontSizePairs : [];
  const cleanedPairs: FontSizePair[] = [];
  const seenFonts = new Set<string>();

  for (const raw of rawPairs) {
    if (!raw || typeof raw !== 'object') continue;
    const fontFamily = typeof raw.fontFamily === 'string' ? raw.fontFamily.trim() : '';
    const sizePt: number | '' = isValidNumericSize(raw.sizePt) ? raw.sizePt : '';
    if (fontFamily === '' && sizePt === '') continue;

    if (fontFamily !== '') {
      const lower = fontFamily.toLowerCase();
      if (seenFonts.has(lower)) continue;
      seenFonts.add(lower);
    }
    cleanedPairs.push({ fontFamily, sizePt });
  }

  if (cleanedPairs.length > 0) {
    return cleanedPairs;
  }

  const fallbackSize: number | '' = isValidNumericSize(form.fontSizePt) ? form.fontSizePt : '';
  const rawFonts = Array.isArray(form.allowedFonts) ? form.allowedFonts : [];
  const legacyPairs: FontSizePair[] = [];
  const seenLegacyFonts = new Set<string>();

  for (const f of rawFonts) {
    if (typeof f !== 'string') continue;
    const trimmed = f.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seenLegacyFonts.has(lower)) continue;
    seenLegacyFonts.add(lower);
    legacyPairs.push({ fontFamily: trimmed, sizePt: fallbackSize });
  }

  if (legacyPairs.length > 0) {
    return legacyPairs;
  }

  if (fallbackSize !== '') {
    return [{ fontFamily: '', sizePt: fallbackSize }];
  }

  return [];
}

/**
 * Synchronizes legacy `allowedFonts` and `fontSizePt` fields from an interactive `fontSizePairs` list
 * without stripping in-progress user edits (trailing spaces or newly added blank rows) from `fontSizePairs`.
 */
export function syncTypographyFieldsFromPairs(pairs: FontSizePair[]): {
  fontSizePairs: FontSizePair[];
  allowedFonts: string[];
  fontSizePt: number | '';
} {
  const safePairs: FontSizePair[] = Array.isArray(pairs)
    ? pairs.map((p) => ({
        fontFamily: typeof p?.fontFamily === 'string' ? p.fontFamily : '',
        sizePt: isValidNumericSize(p?.sizePt) ? p.sizePt : '',
      }))
    : [];

  const allowedFonts: string[] = [];
  const seenFonts = new Set<string>();
  const activePairs: FontSizePair[] = [];

  for (const pair of safePairs) {
    const trimmedFont = pair.fontFamily.trim();
    const hasSize = isValidNumericSize(pair.sizePt);
    if (trimmedFont !== '' || hasSize) {
      activePairs.push(pair);
    }
    if (trimmedFont !== '') {
      const lower = trimmedFont.toLowerCase();
      if (!seenFonts.has(lower)) {
        seenFonts.add(lower);
        allowedFonts.push(trimmedFont);
      }
    }
  }

  let fontSizePt: number | '' = '';
  if (activePairs.length > 0 && activePairs.every((p) => isValidNumericSize(p.sizePt))) {
    const firstSize = activePairs[0].sizePt as number;
    if (activePairs.every((p) => Math.abs((p.sizePt as number) - firstSize) < 1e-6)) {
      fontSizePt = firstSize;
    }
  }

  return {
    fontSizePairs: safePairs,
    allowedFonts,
    fontSizePt,
  };
}

function toExact<T>(val: T | '' | null | undefined): RuleExactMinMax<T> {
  if (typeof val === 'number' && !isNaN(val)) {
    return { exact: val };
  }
  if (typeof val === 'boolean') {
    return { exact: val };
  }
  return { exact: null };
}

function toAllowed<T>(list: T[] | T | '' | null | undefined): RuleAllowedList<T> {
  if (Array.isArray(list)) {
    const filtered = list.filter((item) => item !== '' && item !== null && item !== undefined);
    return { allowed: filtered.length > 0 ? filtered : null };
  }
  if (list !== '' && list !== null && list !== undefined) {
    return { allowed: [list] };
  }
  return { allowed: null };
}

function compileHeadingLevel(detail: HeadingFormDetail): HeadingLevelDetail {
  return {
    size_pt: toExact(detail.sizePt),
    bold: detail.bold === '' ? { exact: null } : { exact: Boolean(detail.bold) },
    italic: detail.italic === '' ? { exact: null } : { exact: Boolean(detail.italic) },
    case: toAllowed(detail.caseType),
    alignment: toAllowed(detail.alignment),
    space_before_pt: toExact(detail.spaceBeforePt),
    space_after_pt: toExact(detail.spaceAfterPt),
    page_break_before: detail.pageBreakBefore === '' ? { exact: null } : { exact: Boolean(detail.pageBreakBefore) }
  };
}

function isHeadingLevelActive(detail: HeadingFormDetail): boolean {
  return (
    detail.sizePt !== '' ||
    detail.bold !== '' ||
    detail.italic !== '' ||
    detail.caseType !== '' ||
    detail.alignment !== '' ||
    detail.spaceBeforePt !== '' ||
    detail.spaceAfterPt !== '' ||
    detail.pageBreakBefore !== ''
  );
}

/**
 * Counts how many specific rules the user has actually configured.
 */
export function countActiveRules(form: ManualRuleFormState): number {
  let count = 0;

  // Page setup
  if (form.paperSize) count++;
  if (form.orientation) count++;
  if (form.marginTopMm !== '') count++;
  if (form.marginBottomMm !== '') count++;
  if (form.marginLeftMm !== '') count++;
  if (form.marginRightMm !== '') count++;
  if (form.marginHeaderMm !== '') count++;
  if (form.marginFooterMm !== '') count++;
  if (form.marginGutterMm !== '') count++;

  // Typography & Footnotes (Footnotes fields live in TypographyRules UI)
  const effectivePairs = normalizeFontSizePairsFromForm(form);
  const hasFontRule = effectivePairs.some((p) => p.fontFamily !== '');
  const hasSizeRule =
    effectivePairs.some((p) => isValidNumericSize(p.sizePt)) || isValidNumericSize(form.fontSizePt);

  if (hasFontRule) count++;
  if (hasSizeRule) count++;
  if (form.lineSpacing !== '') count++;
  if (form.spaceBeforePt !== '') count++;
  if (form.spaceAfterPt !== '') count++;
  if (form.firstLineIndentCm !== '') count++;
  if (form.alignment !== '') count++;
  if (form.footnoteFontSizePt !== '') count++;
  if (form.footnoteLineSpacing !== '') count++;

  // Headings
  if (form.headingsEnabled) {
    if (isHeadingLevelActive(form.headings.level_1)) count++;
    if (isHeadingLevelActive(form.headings.level_2)) count++;
    if (isHeadingLevelActive(form.headings.level_3)) count++;
    if (isHeadingLevelActive(form.headings.level_4)) count++;
  }

  // Page numbering
  if (form.pageNumberingEnabled) {
    if (form.pageNumberPosition) count++;
    if (form.pageNumberStyle) count++;
    if (form.hideFirstPageNumber !== '') count++;
  }

  // Visuals & block quotes
  if (form.visualsEnabled) {
    const resolvedTableCapPt =
      form.tableCaptionFontSizePt !== ''
        ? form.tableCaptionFontSizePt
        : form.captionFontSizePt ?? '';
    const resolvedFigureCapPt =
      form.figureCaptionFontSizePt !== ''
        ? form.figureCaptionFontSizePt
        : form.captionFontSizePt ?? '';

    if (form.tableFontSizePt !== '') count++;
    if (form.tableVerticalBorders !== '') count++;
    if (form.tableCaptionPosition) count++;
    if (resolvedTableCapPt !== '') count++;
    if (form.figureCaptionPosition) count++;
    if (resolvedFigureCapPt !== '') count++;
    if (form.blockQuoteFontSizePt !== '') count++;
    if (form.blockQuoteLineSpacing !== '') count++;
    if (form.blockQuoteLeftIndentCm !== '') count++;
  }

  // Word limits
  if (form.wordLimitEnabled) {
    if (form.minWords !== '' || form.maxWords !== '') count++;
  }

  return count;
}

/**
 * Compiles the user's manual form input into a DocumentRules object.
 * Returns null if no rules have been set at all.
 */
export function compileManualRules(form: ManualRuleFormState): DocumentRules | null {
  const activeCount = countActiveRules(form);
  if (activeCount === 0) {
    return null;
  }

  const hasFootnotesRule =
    form.footnoteFontSizePt !== '' || form.footnoteLineSpacing !== '';

  const effectivePairs = normalizeFontSizePairsFromForm(form);
  const compiledPairs: CompiledFontSizePair[] = effectivePairs
    .filter((p) => p.fontFamily !== '')
    .map((p) => ({
      font_family: p.fontFamily,
      size_pt: isValidNumericSize(p.sizePt) ? p.sizePt : null,
    }));
  const uniqueAllowedFonts = compiledPairs.map((p) => p.font_family);

  let compiledExactSizePt: number | '' = '';
  if (compiledPairs.length > 0) {
    const firstSize = compiledPairs[0].size_pt;
    if (
      firstSize !== null &&
      compiledPairs.every((p) => p.size_pt !== null && Math.abs(p.size_pt - firstSize) < 1e-6)
    ) {
      compiledExactSizePt = firstSize;
    }
  } else {
    const sizeOnly = effectivePairs.find((p) => isValidNumericSize(p.sizePt));
    if (sizeOnly && isValidNumericSize(sizeOnly.sizePt)) {
      compiledExactSizePt = sizeOnly.sizePt;
    } else if (isValidNumericSize(form.fontSizePt)) {
      compiledExactSizePt = form.fontSizePt;
    }
  }

  const rules: DocumentRules = {
    activeRuleCount: activeCount,
    page_setup: {
      paper_size: toAllowed(form.paperSize),
      orientation: toAllowed(form.orientation),
      margins_mm: {
        top: toExact(form.marginTopMm),
        bottom: toExact(form.marginBottomMm),
        left: toExact(form.marginLeftMm),
        right: toExact(form.marginRightMm),
        header: toExact(form.marginHeaderMm),
        footer: toExact(form.marginFooterMm),
        gutter: toExact(form.marginGutterMm)
      }
    },
    typography: {
      allowed_font_families: uniqueAllowedFonts.length > 0 ? uniqueAllowedFonts : null,
      font_size_pairs: compiledPairs.length > 0 ? compiledPairs : null,
      body_text: {
        font_family: toAllowed(uniqueAllowedFonts),
        size_pt: toExact(compiledExactSizePt),
        line_spacing_value: toExact(form.lineSpacing),
        space_before_pt: toExact(form.spaceBeforePt),
        space_after_pt: toExact(form.spaceAfterPt),
        first_line_indent_cm: toExact(form.firstLineIndentCm),
        alignment: toAllowed(form.alignment)
      },
      footnotes: hasFootnotesRule
        ? {
            size_pt: toExact(form.footnoteFontSizePt),
            line_spacing_value: toExact(form.footnoteLineSpacing)
          }
        : undefined,
      block_quotes: form.visualsEnabled
        ? {
            size_pt: toExact(form.blockQuoteFontSizePt),
            line_spacing_value: toExact(form.blockQuoteLineSpacing),
            space_before_pt: { exact: null },
            space_after_pt: { exact: null },
            left_indent_cm: toExact(form.blockQuoteLeftIndentCm)
          }
        : undefined
    },
    options: {
      protect_first_page: form.protectFirstPage
    }
  };

  // Optional: Heading system
  if (form.headingsEnabled) {
    rules.heading_system = {
      levels: {
        level_1: compileHeadingLevel(form.headings.level_1),
        level_2: compileHeadingLevel(form.headings.level_2),
        level_3: compileHeadingLevel(form.headings.level_3),
        level_4: compileHeadingLevel(form.headings.level_4)
      }
    };
  }

  // Optional: Page numbering
  if (form.pageNumberingEnabled) {
    rules.page_numbering = {
      position: toAllowed(form.pageNumberPosition),
      style: toAllowed(form.pageNumberStyle),
      hide_on_first_page:
        form.hideFirstPageNumber === '' ? { exact: null } : { exact: Boolean(form.hideFirstPageNumber) }
    };
  }

  // Optional: Visual elements
  if (form.visualsEnabled) {
    const resolvedTableCapPt =
      form.tableCaptionFontSizePt !== ''
        ? form.tableCaptionFontSizePt
        : form.captionFontSizePt ?? '';
    const resolvedFigureCapPt =
      form.figureCaptionFontSizePt !== ''
        ? form.figureCaptionFontSizePt
        : form.captionFontSizePt ?? '';

    rules.visual_elements = {
      tables: {
        font_size_pt: toExact(form.tableFontSizePt),
        caption_position: toAllowed(form.tableCaptionPosition),
        caption_font_size_pt: toExact(resolvedTableCapPt),
        has_vertical_borders:
          form.tableVerticalBorders === 'forbid'
            ? { exact: false }
            : form.tableVerticalBorders === 'allow'
            ? { exact: true }
            : { exact: null }
      },
      figures: {
        font_size_pt: { exact: null },
        caption_position: toAllowed(form.figureCaptionPosition),
        caption_font_size_pt: toExact(resolvedFigureCapPt)
      }
    };
  }

  // Optional: Word constraints
  if (form.wordLimitEnabled && (form.minWords !== '' || form.maxWords !== '')) {
    rules.content_constraints = {
      total_words: {
        min: typeof form.minWords === 'number' ? form.minWords : null,
        max: typeof form.maxWords === 'number' ? form.maxWords : null
      }
    };
  }

  return rules;
}
