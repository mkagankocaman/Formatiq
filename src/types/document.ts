/**
 * Formatiq - Document Rules & Analysis Types
 * General-purpose client-side Word (.docx) document formatting rule schema.
 */

export type RuleExactMinMax<T> = {
  exact?: T | null;
  min?: T | null;
  max?: T | null;
};

export type RuleAllowedList<T> = {
  allowed: T[] | null;
};

export interface MarginsMm {
  top: RuleExactMinMax<number>;
  bottom: RuleExactMinMax<number>;
  left: RuleExactMinMax<number>;
  right: RuleExactMinMax<number>;
  header: RuleExactMinMax<number>;
  footer: RuleExactMinMax<number>;
  gutter: RuleExactMinMax<number>;
}

export interface PageSetupRules {
  paper_size: RuleAllowedList<string>;
  orientation: RuleAllowedList<string>;
  margins_mm: MarginsMm;
  mirror_margins?: { exact: boolean | null };
}

export interface BodyTextRule {
  font_family: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  line_spacing_type?: RuleAllowedList<string>;
  line_spacing_value: RuleExactMinMax<number>;
  space_before_pt: RuleExactMinMax<number>;
  space_after_pt: RuleExactMinMax<number>;
  first_line_indent_cm: RuleExactMinMax<number>;
  alignment: RuleAllowedList<string>;
}

export interface FootnotesRule {
  font_family?: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  line_spacing_value?: RuleExactMinMax<number>;
  space_before_pt?: RuleExactMinMax<number>;
  space_after_pt?: RuleExactMinMax<number>;
  alignment?: RuleAllowedList<string>;
}

export interface BlockQuotesRule {
  font_family?: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  line_spacing_value?: RuleExactMinMax<number>;
  space_before_pt?: RuleExactMinMax<number>;
  space_after_pt?: RuleExactMinMax<number>;
  left_indent_cm: RuleExactMinMax<number>;
  right_indent_cm?: RuleExactMinMax<number>;
  italic?: { exact: boolean | null };
}

export interface FontSizePair {
  fontFamily: string;
  sizePt: number | '';
}

export interface CompiledFontSizePair {
  font_family: string;
  size_pt: number | null;
}

export interface FontSizePairDistributionItem {
  key: string;
  fontFamily: string;
  sizePt: number;
  paragraphCount: number;
  charCount: number;
  sampleText?: string;
}

export interface TypographyRules {
  allowed_font_families: string[] | null;
  font_size_pairs?: CompiledFontSizePair[] | null;
  body_text: BodyTextRule;
  footnotes?: FootnotesRule;
  block_quotes?: BlockQuotesRule;
}

export interface HeadingLevelDetail {
  font_family?: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  bold?: { exact: boolean | null };
  italic?: { exact: boolean | null };
  case?: RuleAllowedList<string>;
  alignment?: RuleAllowedList<string>;
  space_before_pt?: RuleExactMinMax<number>;
  space_after_pt?: RuleExactMinMax<number>;
  indent_cm?: RuleExactMinMax<number>;
  page_break_before?: { exact: boolean | null };
}

export interface HeadingSystemRules {
  levels: {
    level_1: HeadingLevelDetail;
    level_2: HeadingLevelDetail;
    level_3: HeadingLevelDetail;
    level_4: HeadingLevelDetail;
  };
}

export interface PageNumberingRules {
  position: RuleAllowedList<string>;
  size_pt?: RuleExactMinMax<number>;
  font_family?: RuleAllowedList<string>;
  distance_from_bottom_mm?: RuleExactMinMax<number>;
  style?: RuleAllowedList<string>;
  hide_on_first_page?: { exact: boolean | null };
}

export interface ElementFormatRule {
  font_size_pt: RuleExactMinMax<number>;
  line_spacing?: RuleExactMinMax<number>;
  caption_position: RuleAllowedList<string>;
  caption_font_size_pt: RuleExactMinMax<number>;
  label_bold?: { exact: boolean | null };
  has_vertical_borders?: { exact: boolean | null };
}

export interface VisualElementsRules {
  tables: ElementFormatRule;
  figures: ElementFormatRule;
}

export interface ContentConstraintsRules {
  total_words: RuleExactMinMax<number>;
}

export interface DocumentOptions {
  /** When true, preserves the cover/title page layout from paragraph 0 to the first page break */
  protect_first_page: boolean;
}

export interface DocumentRules {
  activeRuleCount?: number;
  page_setup: PageSetupRules;
  typography: TypographyRules;
  heading_system?: HeadingSystemRules;
  page_numbering?: PageNumberingRules;
  visual_elements?: VisualElementsRules;
  content_constraints?: ContentConstraintsRules;
  options: DocumentOptions;
}

export type IssueSeverity = 'critical' | 'warning' | 'info' | 'success';
export type IssueCategory =
  | 'margins'
  | 'typography'
  | 'headings'
  | 'page_numbering'
  | 'visuals'
  | 'content';

export interface DetectedValueListItem {
  text: string;
  matchState?: 'match' | 'mismatch' | 'neutral';
}

export interface AuditIssue {
  id: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  description: string;
  ruleExpected: string;
  actualValue: string;
  actualItems?: DetectedValueListItem[];
  location?: string;
  fixInstructions: string;
}

export interface AuditReportResult {
  timestamp: string;
  issues: AuditIssue[];
  summaryStats: {
    critical: number;
    warning: number;
    info: number;
    success: number;
    total: number;
  };
}

export interface DetectedHeadingInfo {
  level: number;
  text: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  alignment?: string;
  caseType?: 'uppercase' | 'title_case' | 'lowercase' | 'mixed';
  pageBreakBefore?: boolean;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  indentCm?: number;
}

export interface ValueCountItem<T extends string | number> {
  value: T;
  count: number;
  sampleText?: string;
}

export interface SectionSetupDistribution {
  sectionCount: number;
  paperSizes: ValueCountItem<string>[];
  orientations: ValueCountItem<string>[];
  marginsMm: {
    top: ValueCountItem<number>[];
    bottom: ValueCountItem<number>[];
    left: ValueCountItem<number>[];
    right: ValueCountItem<number>[];
    header: ValueCountItem<number>[];
    footer: ValueCountItem<number>[];
    gutter: ValueCountItem<number>[];
  };
}

export interface SectionSetupConsistencyInfo {
  allSections: SectionSetupDistribution;
  excludingFirstSection?: SectionSetupDistribution;
}

export interface DetectedTableInfo {
  count: number;
  hasVerticalBorders?: boolean;
  withVerticalBordersCount?: number;
  withoutVerticalBordersCount?: number;
  captionPosition?: 'above' | 'below' | 'none';
  captionCount?: number;
  captionPositionCounts?: { above: number; below: number; missing: number };
  captionFontSizePt?: number;
  captionSizeDistribution?: ValueCountItem<number>[];
  fontSizePt?: number;
  fontSizeDistribution?: ValueCountItem<number>[];
  hasSources?: boolean;
}

export interface DetectedFigureInfo {
  count: number;
  captionPosition?: 'above' | 'below' | 'none';
  captionCount?: number;
  captionPositionCounts?: { above: number; below: number; missing: number };
  captionFontSizePt?: number;
  captionSizeDistribution?: ValueCountItem<number>[];
  fontSizePt?: number;
  hasSources?: boolean;
}

export interface DetectedFootnoteInfo {
  count: number;
  fontSizePt?: number;
  lineSpacing?: number;
  fontFamily?: string;
  sizeDistribution?: ValueCountItem<number>[];
  lineSpacingDistribution?: ValueCountItem<number>[];
  fontDistribution?: ValueCountItem<string>[];
}

export interface DetectedBlockQuoteInfo {
  count: number;
  fontSizePt?: number;
  lineSpacing?: number;
  leftIndentCm?: number;
  italic?: boolean;
  sizeDistribution?: ValueCountItem<number>[];
  lineSpacingDistribution?: ValueCountItem<number>[];
  leftIndentDistribution?: ValueCountItem<number>[];
}

export interface DetectedPageNumberingInfo {
  position?: 'bottom_center' | 'bottom_right' | 'bottom_left' | 'top_center' | 'top_right' | 'top_left';
  style?: 'arabic' | 'roman_lowercase' | 'roman_uppercase';
  hasNumberOnFirstPage?: boolean;
  hasFooterXml?: boolean;
  preliminaryStyle?: string;
  mainBodyStyle?: string;
  mainBodyStartNumber?: number;
  distanceFromBottomMm?: number;
}

export interface TypographyDistributionItem<T extends string | number> {
  value: T;
  paragraphCount: number;
  charCount: number;
  sampleText?: string;
}

export interface TypographyDistributionSet {
  bodyParagraphCount: number;
  fontFamilies: TypographyDistributionItem<string>[];
  fontSizesPt: TypographyDistributionItem<number>[];
  fontSizePairs?: FontSizePairDistributionItem[];
  lineSpacings: TypographyDistributionItem<number>[];
  spaceBeforePts: TypographyDistributionItem<number>[];
  spaceAfterPts: TypographyDistributionItem<number>[];
  firstLineIndentsCm: TypographyDistributionItem<number>[];
  alignments: TypographyDistributionItem<string>[];
}

export interface TypographyConsistencyInfo {
  allBody: TypographyDistributionSet;
  excludingFirstPage?: TypographyDistributionSet;
  hasDistinctFirstPage?: boolean;
}

export interface MarginsSnapshot {
  top: number;
  bottom: number;
  left: number;
  right: number;
  header?: number;
  footer?: number;
  gutter?: number;
}

export interface DocumentAnalysisState {
  fileInfo: {
    name: string;
    sizeKb?: number;
    sectionCount?: number;
    detectedFontFamily?: string;
    detectedFontSizePt?: number;
    detectedMarginsMm?: MarginsSnapshot;
    firstPageMarginsMm?: MarginsSnapshot;
    detectedPaperSize?: string;
    detectedOrientation?: 'portrait' | 'landscape';
    detectedLineSpacing?: number;
    detectedSpaceBeforePt?: number;
    detectedSpaceAfterPt?: number;
    detectedFirstLineIndentCm?: number;
    detectedAlignment?: string;
    totalWordCount?: number;
    headings?: DetectedHeadingInfo[];
    detectedHeadingsCount?: number;
    tables?: DetectedTableInfo;
    figures?: DetectedFigureInfo;
    footnotes?: DetectedFootnoteInfo;
    blockQuotes?: DetectedBlockQuoteInfo;
    pageNumbering?: DetectedPageNumberingInfo;
    typographyConsistency?: TypographyConsistencyInfo;
    sectionSetupConsistency?: SectionSetupConsistencyInfo;
  };
  text?: string;
  extractedText?: string;
}

export interface HeadingFormDetail {
  sizePt: number | '';
  bold: boolean | '';
  italic: boolean | '';
  caseType: '' | 'uppercase' | 'title_case';
  alignment: '' | 'left' | 'center' | 'right' | 'justified';
  spaceBeforePt: number | '';
  spaceAfterPt: number | '';
  pageBreakBefore: boolean | '';
}

export interface ManualRuleFormState {
  // 1. Page Setup & Margins (Core)
  paperSize: '' | 'A4' | 'Letter' | 'A5';
  orientation: '' | 'portrait' | 'landscape';
  marginTopMm: number | '';
  marginBottomMm: number | '';
  marginLeftMm: number | '';
  marginRightMm: number | '';
  marginHeaderMm: number | '';
  marginFooterMm: number | '';
  marginGutterMm: number | '';
  protectFirstPage: boolean;

  // 2. Body Text & Paragraph Typography (Core)
  fontSizePairs: FontSizePair[];
  allowedFonts: string[];
  fontSizePt: number | '';
  lineSpacing: number | '';
  spaceBeforePt: number | '';
  spaceAfterPt: number | '';
  firstLineIndentCm: number | '';
  alignment: '' | 'justified' | 'left' | 'center' | 'right';

  // 3. Headings Module (Toggleable)
  headingsEnabled: boolean;
  headings: {
    level_1: HeadingFormDetail;
    level_2: HeadingFormDetail;
    level_3: HeadingFormDetail;
    level_4: HeadingFormDetail;
  };

  // 4. Page Numbering Module (Toggleable)
  pageNumberingEnabled: boolean;
  pageNumberPosition: '' | 'bottom_center' | 'bottom_right' | 'bottom_left' | 'top_center' | 'top_right' | 'top_left';
  pageNumberStyle: '' | 'arabic' | 'roman_lowercase' | 'roman_uppercase';
  hideFirstPageNumber: boolean | '';

  // 5. Visuals & Notes Module (Toggleable)
  visualsEnabled: boolean;
  tableFontSizePt: number | '';
  tableVerticalBorders: '' | 'forbid' | 'allow';
  tableCaptionPosition: '' | 'above' | 'below';
  tableCaptionFontSizePt: number | '';
  figureCaptionPosition: '' | 'above' | 'below';
  figureCaptionFontSizePt: number | '';
  footnoteFontSizePt: number | '';
  footnoteLineSpacing: number | '';
  blockQuoteFontSizePt: number | '';
  blockQuoteLineSpacing: number | '';
  blockQuoteLeftIndentCm: number | '';
  /** @deprecated Legacy persisted field migrated automatically into table/figure caption sizes */
  captionFontSizePt?: number | '';

  // 6. Total Word Limit Module (Toggleable)
  wordLimitEnabled: boolean;
  minWords: number | '';
  maxWords: number | '';
}

const defaultHeadingDetail = (): HeadingFormDetail => ({
  sizePt: '',
  bold: '',
  italic: '',
  caseType: '',
  alignment: '',
  spaceBeforePt: '',
  spaceAfterPt: '',
  pageBreakBefore: ''
});

export const EMPTY_MANUAL_RULE_FORM: ManualRuleFormState = {
  paperSize: '',
  orientation: '',
  marginTopMm: '',
  marginBottomMm: '',
  marginLeftMm: '',
  marginRightMm: '',
  marginHeaderMm: '',
  marginFooterMm: '',
  marginGutterMm: '',
  protectFirstPage: true,

  fontSizePairs: [],
  allowedFonts: [],
  fontSizePt: '',
  lineSpacing: '',
  spaceBeforePt: '',
  spaceAfterPt: '',
  firstLineIndentCm: '',
  alignment: '',

  headingsEnabled: false,
  headings: {
    level_1: defaultHeadingDetail(),
    level_2: defaultHeadingDetail(),
    level_3: defaultHeadingDetail(),
    level_4: defaultHeadingDetail()
  },

  pageNumberingEnabled: false,
  pageNumberPosition: '',
  pageNumberStyle: '',
  hideFirstPageNumber: '',

  visualsEnabled: false,
  tableFontSizePt: '',
  tableVerticalBorders: '',
  tableCaptionPosition: '',
  tableCaptionFontSizePt: '',
  figureCaptionPosition: '',
  figureCaptionFontSizePt: '',
  footnoteFontSizePt: '',
  footnoteLineSpacing: '',
  blockQuoteFontSizePt: '',
  blockQuoteLineSpacing: '',
  blockQuoteLeftIndentCm: '',

  wordLimitEnabled: false,
  minWords: '',
  maxWords: ''
};
