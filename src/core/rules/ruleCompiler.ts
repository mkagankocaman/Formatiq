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
  RuleAllowedList
} from '../../types/document';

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
  if (form.allowedFonts.length > 0) count++;
  if (form.fontSizePt !== '') count++;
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
      allowed_font_families: form.allowedFonts.length > 0 ? form.allowedFonts : null,
      body_text: {
        font_family: toAllowed(form.allowedFonts),
        size_pt: toExact(form.fontSizePt),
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
