import {
  AuditIssue,
  AuditReportResult,
  CompiledFontSizePair,
  DocumentAnalysisState,
  DocumentRules,
  HeadingLevelDetail,
} from '../../types/document';
import { normalizeCaptionPosition } from '../auditor/ruleNormalizer';

function isValidValue<T>(val: T | null | undefined): val is T {
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (
      trimmed === 'none' ||
      trimmed === '' ||
      trimmed === 'null' ||
      trimmed === 'undefined'
    ) {
      return false;
    }
  }
  return true;
}

function hasValidAllowed(allowed: string[] | null | undefined): boolean {
  if (!allowed || !Array.isArray(allowed) || allowed.length === 0) return false;
  return allowed.some((a) => isValidValue(a));
}

export type HeadingFixLevel = 1 | 2 | 3 | 4;
export type HeadingFixProperty =
  | 'case'
  | 'bold'
  | 'italic'
  | 'size'
  | 'alignment'
  | 'space_before'
  | 'space_after'
  | 'page_break';

export type FixTargetKey =
  // Margins (9)
  | 'paper_size'
  | 'orientation'
  | 'margin_left'
  | 'margin_right'
  | 'margin_top'
  | 'margin_bottom'
  | 'margin_header'
  | 'margin_footer'
  | 'margin_gutter'
  // Typography (8)
  | 'body_font_family'
  | 'body_font_size'
  | 'body_line_spacing'
  | 'body_space_before'
  | 'body_space_after'
  | 'body_first_line_indent'
  | 'body_alignment'
  | 'footnotes_format'
  // Headings (32)
  | `heading_l${HeadingFixLevel}_${HeadingFixProperty}`
  // Page Numbering (3)
  | 'page_number_position'
  | 'page_number_style'
  | 'page_number_first_page'
  // Visuals & Block Quotes (7)
  | 'table_vertical_borders'
  | 'table_font_size'
  | 'table_caption_font_size'
  | 'figure_caption_font_size'
  | 'table_caption_position'
  | 'figure_caption_position'
  | 'blockquote_format';

const ISSUE_ID_TO_SLOT_KEY: Record<string, FixTargetKey> = {
  // 01 · Page Setup & Margins
  paper_size_error: 'paper_size',
  paper_size_check: 'paper_size',
  orientation_error: 'orientation',
  orientation_ok: 'orientation',
  margin_left_error: 'margin_left',
  margin_left_range_error: 'margin_left',
  margin_left_ok: 'margin_left',
  margin_right_error: 'margin_right',
  margin_right_range_error: 'margin_right',
  margin_right_ok: 'margin_right',
  margin_top_error: 'margin_top',
  margin_top_range_error: 'margin_top',
  margin_top_ok: 'margin_top',
  margin_bottom_error: 'margin_bottom',
  margin_bottom_range_error: 'margin_bottom',
  margin_bottom_ok: 'margin_bottom',
  margin_header_diff: 'margin_header',
  margin_header_ok: 'margin_header',
  margin_footer_diff: 'margin_footer',
  margin_footer_ok: 'margin_footer',
  margin_gutter_diff: 'margin_gutter',
  margin_gutter_ok: 'margin_gutter',

  // 02 · Body Typography & Footnotes
  font_family_error: 'body_font_family',
  font_family_outlier_error: 'body_font_family',
  font_family_ok: 'body_font_family',
  font_size_error: 'body_font_size',
  font_size_outlier_error: 'body_font_size',
  font_size_range_error: 'body_font_size',
  font_size_ok: 'body_font_size',
  font_size_range_ok: 'body_font_size',
  line_spacing_error: 'body_line_spacing',
  line_spacing_outlier_error: 'body_line_spacing',
  line_spacing_range_error: 'body_line_spacing',
  line_spacing_ok: 'body_line_spacing',
  space_before_error: 'body_space_before',
  space_before_outlier_error: 'body_space_before',
  space_before_range_error: 'body_space_before',
  space_before_ok: 'body_space_before',
  space_after_error: 'body_space_after',
  space_after_outlier_error: 'body_space_after',
  space_after_range_error: 'body_space_after',
  space_after_ok: 'body_space_after',
  first_line_indent_error: 'body_first_line_indent',
  first_line_indent_outlier_error: 'body_first_line_indent',
  first_line_indent_range_error: 'body_first_line_indent',
  first_line_indent_ok: 'body_first_line_indent',
  body_alignment_error: 'body_alignment',
  body_alignment_outlier_error: 'body_alignment',
  body_alignment_ok: 'body_alignment',
  footnote_size_error: 'footnotes_format',
  footnote_size_ok: 'footnotes_format',

  // 04 · Page Numbering
  page_number_pos_diff: 'page_number_position',
  page_number_pos_unverified: 'page_number_position',
  page_number_pos_ok: 'page_number_position',
  page_number_style_diff: 'page_number_style',
  page_number_style_unverified: 'page_number_style',
  page_number_style_ok: 'page_number_style',
  page_number_first_page_warn: 'page_number_first_page',
  page_number_first_page_hidden_warn: 'page_number_first_page',
  page_number_first_page_ok: 'page_number_first_page',
  page_number_first_page_shown_ok: 'page_number_first_page',

  // 05 · Visuals & Block Quotes
  table_vertical_borders_error: 'table_vertical_borders',
  table_vertical_borders_missing_warn: 'table_vertical_borders',
  table_vertical_borders_ok: 'table_vertical_borders',
  table_font_size_diff: 'table_font_size',
  table_font_size_ok: 'table_font_size',
  table_caption_font_size_diff: 'table_caption_font_size',
  table_caption_font_size_ok: 'table_caption_font_size',
  figure_caption_font_size_diff: 'figure_caption_font_size',
  figure_caption_font_size_ok: 'figure_caption_font_size',
  table_caption_pos_error: 'table_caption_position',
  table_caption_pos_ok: 'table_caption_position',
  fig_caption_pos_error: 'figure_caption_position',
  fig_caption_pos_ok: 'figure_caption_position',
  blockquote_format_diff: 'blockquote_format',
  blockquote_format_ok: 'blockquote_format',
};

const HEADING_ISSUE_ID_REGEX =
  /^heading_l([1-4])_(case|bold|italic|size|alignment|space_before|space_after|page_break)_(?:error|forbidden_error|ok)$/;

const HEADING_KEY_REGEX =
  /^heading_l([1-4])_(case|bold|italic|size|alignment|space_before|space_after|page_break)$/;

function getValidFontSizePairs(rules: DocumentRules | null | undefined): CompiledFontSizePair[] {
  return (rules?.typography?.font_size_pairs || []).filter(
    (p): p is CompiledFontSizePair =>
      Boolean(p && typeof p.font_family === 'string' && p.font_family.trim().length > 0)
  );
}

function hasDistinctPairedFontSizes(validPairs: CompiledFontSizePair[]): boolean {
  if (validPairs.length < 2) return false;
  return (
    new Set(
      validPairs.map((p) =>
        p.size_pt === null || p.size_pt === undefined ? 'null' : String(p.size_pt)
      )
    ).size > 1
  );
}

function getDominantBodyFont(
  originalFileInfo: DocumentAnalysisState['fileInfo'] | null | undefined,
  protectFirstPage?: boolean
): string | null {
  if (!originalFileInfo) return null;
  const consistency = originalFileInfo.typographyConsistency;
  const dist =
    consistency &&
    protectFirstPage &&
    consistency.excludingFirstPage &&
    consistency.excludingFirstPage.bodyParagraphCount > 0
      ? consistency.excludingFirstPage
      : consistency?.allBody;

  const dominant =
    dist?.fontFamilies?.[0]?.value ??
    dist?.fontSizePairs?.[0]?.fontFamily ??
    originalFileInfo.detectedFontFamily ??
    null;

  return dominant ? dominant.trim() : null;
}

function createEmptyHeadingLevelDetail(): HeadingLevelDetail {
  return {
    size_pt: { exact: null },
    bold: { exact: null },
    italic: { exact: null },
    case: { allowed: null },
    alignment: { allowed: null },
    space_before_pt: { exact: null },
    space_after_pt: { exact: null },
    page_break_before: { exact: null },
  };
}

/**
 * Maps both violation issue IDs and their matching success IDs to a single canonical FixTargetKey.
 * Returns null for non-auto-fixable issues (word limits, missing headings/captions, empty info cards).
 */
export function getCanonicalSlotKeyForIssue(issueId: string): FixTargetKey | null {
  const staticMatch = ISSUE_ID_TO_SLOT_KEY[issueId];
  if (staticMatch) return staticMatch;

  const headingMatch = HEADING_ISSUE_ID_REGEX.exec(issueId);
  if (headingMatch) {
    return `heading_l${headingMatch[1]}_${headingMatch[2]}` as FixTargetKey;
  }

  return null;
}

/**
 * Resolves the atomic FixTargetKey list controlled by a given report issue card.
 * Handles APA 7 / multi-size `font_size_pairs` combined `font_family_error` cards where the
 * document's original dominant font is outside all allowed pairs.
 */
export function resolveFixTargetKeysForIssue(
  issueId: string,
  fullRules: DocumentRules | null,
  originalFileInfo?: DocumentAnalysisState['fileInfo'] | null
): FixTargetKey[] {
  const slotKey = getCanonicalSlotKeyForIssue(issueId);
  if (!slotKey) return [];

  if (
    fullRules &&
    (issueId === 'font_family_error' || issueId === 'font_family_ok')
  ) {
    const validPairs = getValidFontSizePairs(fullRules);
    if (hasDistinctPairedFontSizes(validPairs) && originalFileInfo) {
      const dominantFont =
        getDominantBodyFont(originalFileInfo, fullRules.options?.protect_first_page) ??
        'Times New Roman';
      const dominantLower = dominantFont.toLowerCase();
      const isDominantInPairs = validPairs.some(
        (p) => p.font_family.trim().toLowerCase() === dominantLower
      );
      if (!isDominantInPairs) {
        return ['body_font_family', 'body_font_size'];
      }
    }
  }

  return [slotKey];
}

/**
 * Builds an isolated DocumentRules object containing ONLY the rules corresponding to `activeKeys`,
 * leaving all other fields null/undefined so AutoFixer leaves unrelated XML untouched.
 */
export function buildScopedRulesForFixKeys(
  fullRules: DocumentRules,
  activeKeys: readonly FixTargetKey[],
  originalFileInfo?: DocumentAnalysisState['fileInfo'] | null
): DocumentRules | null {
  const keySet = new Set<FixTargetKey>(activeKeys);
  if (keySet.size === 0) return null;

  const scoped: DocumentRules = {
    page_setup: {
      paper_size: { allowed: null },
      orientation: { allowed: null },
      margins_mm: {
        top: { exact: null },
        bottom: { exact: null },
        left: { exact: null },
        right: { exact: null },
        header: { exact: null },
        footer: { exact: null },
        gutter: { exact: null },
      },
    },
    typography: {
      allowed_font_families: null,
      font_size_pairs: null,
      body_text: {
        font_family: { allowed: null },
        size_pt: { exact: null },
        line_spacing_value: { exact: null },
        space_before_pt: { exact: null },
        space_after_pt: { exact: null },
        first_line_indent_cm: { exact: null },
        alignment: { allowed: null },
      },
    },
    options: {
      protect_first_page: Boolean(fullRules.options?.protect_first_page),
    },
  };

  let populatedCount = 0;

  // 1. Page Setup & Margins
  if (keySet.has('paper_size') && hasValidAllowed(fullRules.page_setup?.paper_size?.allowed)) {
    scoped.page_setup.paper_size = { allowed: [...fullRules.page_setup.paper_size.allowed!] };
    populatedCount++;
  }
  if (keySet.has('orientation') && hasValidAllowed(fullRules.page_setup?.orientation?.allowed)) {
    scoped.page_setup.orientation = { allowed: [...fullRules.page_setup.orientation.allowed!] };
    populatedCount++;
  }

  const marginKeys: Array<
    [
      key:
        | 'margin_left'
        | 'margin_right'
        | 'margin_top'
        | 'margin_bottom'
        | 'margin_header'
        | 'margin_footer'
        | 'margin_gutter',
      side: keyof DocumentRules['page_setup']['margins_mm']
    ]
  > = [
    ['margin_left', 'left'],
    ['margin_right', 'right'],
    ['margin_top', 'top'],
    ['margin_bottom', 'bottom'],
    ['margin_header', 'header'],
    ['margin_footer', 'footer'],
    ['margin_gutter', 'gutter'],
  ];

  for (const [fixKey, side] of marginKeys) {
    if (!keySet.has(fixKey)) continue;
    const exactVal = fullRules.page_setup?.margins_mm?.[side]?.exact;
    if (isValidValue(exactVal)) {
      scoped.page_setup.margins_mm[side] = { exact: exactVal };
      populatedCount++;
    }
  }

  // 2. Body Font Family & Font Size (strict isolation between font-only, size-only, and paired)
  const wantsFontFamily = keySet.has('body_font_family');
  const wantsFontSize = keySet.has('body_font_size');
  const validPairs = getValidFontSizePairs(fullRules);
  const rawAllowedFonts = hasValidAllowed(fullRules.typography?.allowed_font_families)
    ? fullRules.typography.allowed_font_families!
    : hasValidAllowed(fullRules.typography?.body_text?.font_family?.allowed)
    ? fullRules.typography.body_text.font_family.allowed!
    : null;

  const resolvePairedTargetSize = (): number | null => {
    if (validPairs.length === 0) return null;
    const dominantFont = getDominantBodyFont(
      originalFileInfo,
      fullRules.options?.protect_first_page
    );
    if (dominantFont) {
      const lower = dominantFont.toLowerCase();
      const matched = validPairs.find(
        (p) => p.font_family.trim().toLowerCase() === lower && isValidValue(p.size_pt)
      );
      if (matched && isValidValue(matched.size_pt)) {
        return matched.size_pt;
      }
    }
    const fallback = validPairs.find((p) => isValidValue(p.size_pt));
    return fallback && isValidValue(fallback.size_pt) ? fallback.size_pt : null;
  };

  if (wantsFontFamily && wantsFontSize) {
    let added = false;
    if (validPairs.length > 0) {
      scoped.typography.font_size_pairs = validPairs.map((p) => ({
        font_family: p.font_family,
        size_pt: p.size_pt,
      }));
      added = true;
    }
    if (rawAllowedFonts) {
      scoped.typography.allowed_font_families = [...rawAllowedFonts];
      scoped.typography.body_text.font_family = { allowed: [...rawAllowedFonts] };
      added = true;
    }
    const sizeRule = fullRules.typography?.body_text?.size_pt;
    if (isValidValue(sizeRule?.exact) || isValidValue(sizeRule?.min)) {
      scoped.typography.body_text.size_pt = { ...sizeRule };
      added = true;
    }
    if (added) populatedCount++;
  } else if (wantsFontFamily) {
    // Strip pair sizes so AutoFixer updates font families without mutating font sizes
    let added = false;
    if (validPairs.length > 0) {
      scoped.typography.font_size_pairs = validPairs.map((p) => ({
        font_family: p.font_family,
        size_pt: null,
      }));
      added = true;
    }
    if (rawAllowedFonts) {
      scoped.typography.allowed_font_families = [...rawAllowedFonts];
      scoped.typography.body_text.font_family = { allowed: [...rawAllowedFonts] };
      added = true;
    }
    scoped.typography.body_text.size_pt = { exact: null };
    if (added) populatedCount++;
  } else if (wantsFontSize) {
    // Leave font family rules null so AutoFixer updates font sizes without mutating font families
    const sizeRule = fullRules.typography?.body_text?.size_pt;
    if (hasDistinctPairedFontSizes(validPairs)) {
      const pairedSize = resolvePairedTargetSize();
      if (isValidValue(pairedSize)) {
        scoped.typography.body_text.size_pt = { exact: pairedSize };
        populatedCount++;
      }
    } else if (isValidValue(sizeRule?.exact) || isValidValue(sizeRule?.min)) {
      scoped.typography.body_text.size_pt = { ...sizeRule };
      populatedCount++;
    } else {
      const pairedSize = resolvePairedTargetSize();
      if (isValidValue(pairedSize)) {
        scoped.typography.body_text.size_pt = { exact: pairedSize };
        populatedCount++;
      }
    }
  }

  // 3. Other Body Typography Rules
  if (
    keySet.has('body_line_spacing') &&
    isValidValue(fullRules.typography?.body_text?.line_spacing_value?.exact)
  ) {
    scoped.typography.body_text.line_spacing_value = {
      exact: fullRules.typography.body_text.line_spacing_value.exact,
    };
    populatedCount++;
  }
  if (
    keySet.has('body_space_before') &&
    isValidValue(fullRules.typography?.body_text?.space_before_pt?.exact)
  ) {
    scoped.typography.body_text.space_before_pt = {
      exact: fullRules.typography.body_text.space_before_pt.exact,
    };
    populatedCount++;
  }
  if (
    keySet.has('body_space_after') &&
    isValidValue(fullRules.typography?.body_text?.space_after_pt?.exact)
  ) {
    scoped.typography.body_text.space_after_pt = {
      exact: fullRules.typography.body_text.space_after_pt.exact,
    };
    populatedCount++;
  }
  if (
    keySet.has('body_first_line_indent') &&
    isValidValue(fullRules.typography?.body_text?.first_line_indent_cm?.exact)
  ) {
    scoped.typography.body_text.first_line_indent_cm = {
      exact: fullRules.typography.body_text.first_line_indent_cm.exact,
    };
    populatedCount++;
  }
  if (
    keySet.has('body_alignment') &&
    hasValidAllowed(fullRules.typography?.body_text?.alignment?.allowed)
  ) {
    scoped.typography.body_text.alignment = {
      allowed: [...fullRules.typography.body_text.alignment.allowed!],
    };
    populatedCount++;
  }

  // 4. Footnotes
  if (keySet.has('footnotes_format') && fullRules.typography?.footnotes) {
    const fn = fullRules.typography.footnotes;
    const hasSize = isValidValue(fn.size_pt?.exact);
    const hasSpacing = isValidValue(fn.line_spacing_value?.exact);
    if (hasSize || hasSpacing) {
      scoped.typography.footnotes = {
        size_pt: hasSize ? { exact: fn.size_pt.exact } : { exact: null },
        line_spacing_value: hasSpacing
          ? { exact: fn.line_spacing_value!.exact }
          : { exact: null },
      };
      populatedCount++;
    }
  }

  // 5. Block Quotes
  if (keySet.has('blockquote_format') && fullRules.typography?.block_quotes) {
    const bq = fullRules.typography.block_quotes;
    const hasSize = isValidValue(bq.size_pt?.exact);
    const hasSpacing = isValidValue(bq.line_spacing_value?.exact);
    const hasIndent = isValidValue(bq.left_indent_cm?.exact);
    const hasItalic = bq.italic?.exact === true || bq.italic?.exact === false;
    if (hasSize || hasSpacing || hasIndent || hasItalic) {
      scoped.typography.block_quotes = {
        size_pt: hasSize ? { exact: bq.size_pt.exact } : { exact: null },
        line_spacing_value: hasSpacing
          ? { exact: bq.line_spacing_value!.exact }
          : { exact: null },
        space_before_pt: { exact: null },
        space_after_pt: { exact: null },
        left_indent_cm: hasIndent ? { exact: bq.left_indent_cm.exact } : { exact: null },
        ...(hasItalic ? { italic: { exact: bq.italic!.exact } } : {}),
      };
      populatedCount++;
    }
  }

  // 6. Heading System (only populate requested level + property slots)
  if (fullRules.heading_system?.levels) {
    const scopedLevels = {
      level_1: createEmptyHeadingLevelDetail(),
      level_2: createEmptyHeadingLevelDetail(),
      level_3: createEmptyHeadingLevelDetail(),
      level_4: createEmptyHeadingLevelDetail(),
    };
    let headingPopulated = false;

    for (const key of keySet) {
      const match = HEADING_KEY_REGEX.exec(key);
      if (!match) continue;
      const levelKey = `level_${match[1]}` as 'level_1' | 'level_2' | 'level_3' | 'level_4';
      const prop = match[2] as HeadingFixProperty;
      const src = fullRules.heading_system.levels[levelKey];
      const dst = scopedLevels[levelKey];
      if (!src) continue;

      switch (prop) {
        case 'case':
          if (hasValidAllowed(src.case?.allowed)) {
            dst.case = { allowed: [...src.case!.allowed!] };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'bold':
          if (src.bold?.exact === true || src.bold?.exact === false) {
            dst.bold = { exact: src.bold.exact };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'italic':
          if (src.italic?.exact === true || src.italic?.exact === false) {
            dst.italic = { exact: src.italic.exact };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'size':
          if (isValidValue(src.size_pt?.exact)) {
            dst.size_pt = { exact: src.size_pt.exact };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'alignment':
          if (hasValidAllowed(src.alignment?.allowed)) {
            dst.alignment = { allowed: [...src.alignment!.allowed!] };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'space_before':
          if (isValidValue(src.space_before_pt?.exact)) {
            dst.space_before_pt = { exact: src.space_before_pt!.exact };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'space_after':
          if (isValidValue(src.space_after_pt?.exact)) {
            dst.space_after_pt = { exact: src.space_after_pt!.exact };
            headingPopulated = true;
            populatedCount++;
          }
          break;
        case 'page_break':
          if (src.page_break_before?.exact === true || src.page_break_before?.exact === false) {
            dst.page_break_before = { exact: src.page_break_before.exact };
            headingPopulated = true;
            populatedCount++;
          }
          break;
      }
    }

    if (headingPopulated) {
      scoped.heading_system = { levels: scopedLevels };
    }
  }

  // 7. Page Numbering
  if (fullRules.page_numbering) {
    const pn = fullRules.page_numbering;
    const scopedPn = {
      position: { allowed: null as string[] | null },
      style: { allowed: null as string[] | null },
      hide_on_first_page: { exact: null as boolean | null },
    };
    let pnPopulated = false;

    if (keySet.has('page_number_position') && hasValidAllowed(pn.position?.allowed)) {
      scopedPn.position = { allowed: [...pn.position.allowed!] };
      pnPopulated = true;
      populatedCount++;
    }
    if (keySet.has('page_number_style') && hasValidAllowed(pn.style?.allowed)) {
      scopedPn.style = { allowed: [...pn.style!.allowed!] };
      pnPopulated = true;
      populatedCount++;
    }
    if (
      keySet.has('page_number_first_page') &&
      (pn.hide_on_first_page?.exact === true || pn.hide_on_first_page?.exact === false)
    ) {
      scopedPn.hide_on_first_page = { exact: pn.hide_on_first_page.exact };
      pnPopulated = true;
      populatedCount++;
    }

    if (pnPopulated) {
      scoped.page_numbering = scopedPn;
    }
  }

  // 8. Visual Elements (Tables & Figures)
  if (fullRules.visual_elements) {
    const srcTables = fullRules.visual_elements.tables;
    const srcFigures = fullRules.visual_elements.figures;
    const scopedVisuals = {
      tables: {
        font_size_pt: { exact: null as number | null },
        caption_position: { allowed: null as string[] | null },
        caption_font_size_pt: { exact: null as number | null },
        has_vertical_borders: { exact: null as boolean | null },
      },
      figures: {
        font_size_pt: { exact: null as number | null },
        caption_position: { allowed: null as string[] | null },
        caption_font_size_pt: { exact: null as number | null },
      },
    };
    let visualsPopulated = false;

    if (
      keySet.has('table_vertical_borders') &&
      (srcTables?.has_vertical_borders?.exact === true ||
        srcTables?.has_vertical_borders?.exact === false)
    ) {
      scopedVisuals.tables.has_vertical_borders = { exact: srcTables.has_vertical_borders.exact };
      visualsPopulated = true;
      populatedCount++;
    }
    if (keySet.has('table_font_size') && isValidValue(srcTables?.font_size_pt?.exact)) {
      scopedVisuals.tables.font_size_pt = { exact: srcTables.font_size_pt.exact };
      visualsPopulated = true;
      populatedCount++;
    }
    if (
      keySet.has('table_caption_font_size') &&
      isValidValue(srcTables?.caption_font_size_pt?.exact)
    ) {
      scopedVisuals.tables.caption_font_size_pt = { exact: srcTables.caption_font_size_pt.exact };
      visualsPopulated = true;
      populatedCount++;
    }
    if (
      keySet.has('table_caption_position') &&
      hasValidAllowed(srcTables?.caption_position?.allowed)
    ) {
      scopedVisuals.tables.caption_position = { allowed: [...srcTables.caption_position.allowed!] };
      visualsPopulated = true;
      populatedCount++;
    }
    if (
      keySet.has('figure_caption_font_size') &&
      isValidValue(srcFigures?.caption_font_size_pt?.exact)
    ) {
      scopedVisuals.figures.caption_font_size_pt = { exact: srcFigures.caption_font_size_pt.exact };
      visualsPopulated = true;
      populatedCount++;
    }
    if (
      keySet.has('figure_caption_position') &&
      hasValidAllowed(srcFigures?.caption_position?.allowed)
    ) {
      scopedVisuals.figures.caption_position = {
        allowed: [...srcFigures.caption_position.allowed!],
      };
      visualsPopulated = true;
      populatedCount++;
    }

    if (visualsPopulated) {
      scoped.visual_elements = scopedVisuals;
    }
  }

  if (populatedCount === 0) return null;

  scoped.activeRuleCount = populatedCount;
  return scoped;
}

/**
 * Determines whether an individual audit issue can be meaningfully auto-fixed on the document.
 */
export function canAutoFixIssue(
  issue: AuditIssue,
  originalFileInfo: DocumentAnalysisState['fileInfo'] | null,
  fullRules: DocumentRules | null
): boolean {
  if (!fullRules || issue.severity === 'success') return false;

  const targetKeys = resolveFixTargetKeysForIssue(issue.id, fullRules, originalFileInfo);
  if (targetKeys.length === 0) return false;

  if (issue.id === 'table_caption_pos_error') {
    const allowed = (fullRules.visual_elements?.tables?.caption_position?.allowed || [])
      .map((p) => normalizeCaptionPosition(p))
      .filter((p): p is 'above' | 'below' => Boolean(p));
    if (allowed.length === 0) return false;

    const posCounts = originalFileInfo?.tables?.captionPositionCounts;
    if (posCounts) {
      const wrongAbove = !allowed.includes('above') ? posCounts.above : 0;
      const wrongBelow = !allowed.includes('below') ? posCounts.below : 0;
      if (wrongAbove + wrongBelow === 0) return false;
    } else if (originalFileInfo?.tables?.captionPosition === 'none') {
      return false;
    }
  } else if (issue.id === 'fig_caption_pos_error') {
    const allowed = (fullRules.visual_elements?.figures?.caption_position?.allowed || [])
      .map((p) => normalizeCaptionPosition(p))
      .filter((p): p is 'above' | 'below' => Boolean(p));
    if (allowed.length === 0) return false;

    const posCounts = originalFileInfo?.figures?.captionPositionCounts;
    if (posCounts) {
      const wrongAbove = !allowed.includes('above') ? posCounts.above : 0;
      const wrongBelow = !allowed.includes('below') ? posCounts.below : 0;
      if (wrongAbove + wrongBelow === 0) return false;
    } else if (originalFileInfo?.figures?.captionPosition === 'none') {
      return false;
    }
  }

  return buildScopedRulesForFixKeys(fullRules, targetKeys, originalFileInfo) !== null;
}

/**
 * Collects unique auto-fixable FixTargetKeys across all issues in an original audit report.
 */
export function collectAllFixableKeys(
  originalReport: AuditReportResult,
  originalFileInfo: DocumentAnalysisState['fileInfo'] | null,
  fullRules: DocumentRules | null
): FixTargetKey[] {
  if (!fullRules) return [];

  const collected = new Set<FixTargetKey>();
  for (const issue of originalReport.issues) {
    if (!canAutoFixIssue(issue, originalFileInfo, fullRules)) continue;
    const keys = resolveFixTargetKeysForIssue(issue.id, fullRules, originalFileInfo);
    for (const key of keys) {
      collected.add(key);
    }
  }
  return Array.from(collected);
}
