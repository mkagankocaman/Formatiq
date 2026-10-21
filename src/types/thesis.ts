export type RuleExactMinMax<T> = {
  exact?: T | null;
  min?: T | null;
  max?: T | null;
};

export type RuleAllowedList<T> = {
  allowed: T[] | null;
};

export interface InstituteMetadata {
  id: string;
  university: string;
  institute: string;
  version_year: number | null;
}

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
  mirror_margins: { exact: boolean | null };
}

export interface BodyTextRule {
  font_family: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  line_spacing_type: RuleAllowedList<string>;
  line_spacing_value: RuleExactMinMax<number>;
  space_before_pt: RuleExactMinMax<number>;
  space_after_pt: RuleExactMinMax<number>;
  first_line_indent_cm: RuleExactMinMax<number>;
  alignment: RuleAllowedList<string>;
}

export interface FootnotesRule {
  font_family: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  line_spacing_type: RuleAllowedList<string>;
  line_spacing_value: RuleExactMinMax<number>;
  space_before_pt: RuleExactMinMax<number>;
  space_after_pt: RuleExactMinMax<number>;
  alignment: RuleAllowedList<string>;
}

export interface BlockQuotesRule {
  font_family: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  line_spacing_value: RuleExactMinMax<number>;
  space_before_pt: RuleExactMinMax<number>;
  space_after_pt: RuleExactMinMax<number>;
  left_indent_cm: RuleExactMinMax<number>;
  right_indent_cm: RuleExactMinMax<number>;
  italic: { exact: boolean | null };
}

export interface TypographyRules {
  allowed_font_families: string[] | null;
  body_text: BodyTextRule;
  footnotes: FootnotesRule;
  block_quotes: BlockQuotesRule;
}

export interface HeadingLevelDetail {
  font_family: RuleAllowedList<string>;
  size_pt: RuleExactMinMax<number>;
  bold: { exact: boolean | null };
  italic: { exact: boolean | null };
  case: RuleAllowedList<string>;
  alignment: RuleAllowedList<string>;
  space_before_pt: RuleExactMinMax<number>;
  space_after_pt: RuleExactMinMax<number>;
  indent_cm: RuleExactMinMax<number>;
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
  size_pt: RuleExactMinMax<number>;
  font_family: RuleAllowedList<string>;
  distance_from_bottom_mm: RuleExactMinMax<number>;
  sections: {
    preliminary_pages: {
      style: RuleAllowedList<string>;
      show_on_first_page: { exact: boolean | null };
    };
    main_body: {
      style: RuleAllowedList<string>;
      start_number: { exact: number | null };
    };
  };
}

export interface ElementFormatRule {
  font_size_pt: RuleExactMinMax<number>;
  line_spacing: RuleExactMinMax<number>;
  caption_position: RuleAllowedList<string>;
  caption_font_size_pt: RuleExactMinMax<number>;
  label_bold: { exact: boolean | null };
  has_vertical_borders?: { exact: boolean | null };
  source_position: RuleAllowedList<string>;
  source_font_size_pt: RuleExactMinMax<number>;
}

export interface VisualElementsRules {
  tables: ElementFormatRule;
  figures: ElementFormatRule;
}

export interface BibliographyFormattingRules {
  alignment: RuleAllowedList<string>;
  line_spacing: RuleExactMinMax<number>;
  hanging_indent_cm: RuleExactMinMax<number>;
  space_after_pt: RuleExactMinMax<number>;
}

export interface ContentConstraintsRules {
  abstract_words: RuleExactMinMax<number>;
  abstract_foreign_words: RuleExactMinMax<number>;
  keywords_count: RuleExactMinMax<number>;
  master_thesis_words: RuleExactMinMax<number>;
  doctorate_thesis_words: RuleExactMinMax<number>;
}

export interface InstituteRules {
  institute_metadata: InstituteMetadata;
  page_setup: PageSetupRules;
  typography: TypographyRules;
  heading_system: HeadingSystemRules;
  page_numbering: PageNumberingRules;
  visual_elements: VisualElementsRules;
  bibliography_formatting: BibliographyFormattingRules;
  content_constraints: ContentConstraintsRules;
}

export type IssueSeverity = 'critical' | 'warning' | 'info' | 'success';
export type IssueCategory = 'margins' | 'typography' | 'headings' | 'page_numbering' | 'visuals' | 'content' | 'bibliography' | 'ai_check';
export type ThesisDegreeType = 'master' | 'doctorate';

export interface AuditIssue {
  id: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  description: string;
  ruleExpected: string;
  actualValue: string;
  location?: string;
  fixInstructions: string;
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

export interface DetectedTableInfo {
  count: number;
  hasVerticalBorders?: boolean;
  captionPosition?: 'above' | 'below' | 'none';
  captionFontSizePt?: number;
  fontSizePt?: number;
  hasSources?: boolean;
}

export interface DetectedFigureInfo {
  count: number;
  captionPosition?: 'above' | 'below' | 'none';
  captionFontSizePt?: number;
  fontSizePt?: number;
  hasSources?: boolean;
}

export interface DetectedFootnoteInfo {
  count: number;
  fontSizePt?: number;
  lineSpacing?: number;
  fontFamily?: string;
}

export interface DetectedBlockQuoteInfo {
  count: number;
  fontSizePt?: number;
  lineSpacing?: number;
  leftIndentCm?: number;
  italic?: boolean;
}

export interface DetectedBibliographyInfo {
  count: number;
  hangingIndentCm?: number;
  lineSpacing?: number;
  spaceAfterPt?: number;
  alignment?: string;
}

export interface DetectedPageNumberingInfo {
  position?: 'bottom_center' | 'bottom_right' | 'bottom_left' | 'top_center' | 'top_right' | 'top_left';
  preliminaryStyle?: 'roman_lowercase' | 'roman_uppercase' | 'arabic';
  mainBodyStyle?: 'arabic' | 'roman' | 'roman_lowercase' | 'roman_uppercase';
  mainBodyStartNumber?: number;
  hasNumberOnFirstPage?: boolean;
  fontSizePt?: number;
  fontFamily?: string;
  distanceFromBottomMm?: number;
  hasFooterXml?: boolean;
}

export interface ThesisAnalysisState {
  degreeType?: ThesisDegreeType;
  fileInfo: {
    name: string;
    sizeKb?: number;
    detectedFontFamily?: string;
    detectedFontSizePt?: number;
    detectedMarginsMm?: {
      top: number;
      bottom: number;
      left: number;
      right: number;
      header?: number;
      footer?: number;
      gutter?: number;
    };
    detectedPaperSize?: string;
    detectedOrientation?: 'portrait' | 'landscape';
    detectedLineSpacing?: number;
    detectedSpaceBeforePt?: number;
    detectedSpaceAfterPt?: number;
    detectedFirstLineIndentCm?: number;
    detectedAlignment?: string;
    abstractWordCount?: number;
    foreignAbstractWordCount?: number;
    keywordsCount?: number;
    totalWordCount?: number;
    headings?: DetectedHeadingInfo[];
    detectedHeadingsCount?: number;
    tables?: DetectedTableInfo;
    figures?: DetectedFigureInfo;
    footnotes?: DetectedFootnoteInfo;
    blockQuotes?: DetectedBlockQuoteInfo;
    bibliography?: DetectedBibliographyInfo;
    pageNumbering?: DetectedPageNumberingInfo;
  };
  customOverrides?: {
    fontFamily?: string;
    fontSizePt?: number;
    marginLeftMm?: number;
    marginRightMm?: number;
    marginTopMm?: number;
    marginBottomMm?: number;
    lineSpacing?: number;
    spaceBeforePt?: number;
    spaceAfterPt?: number;
    firstLineIndentCm?: number;
  };
  text: string;
}

export interface AuditReportResult {
  timestamp: string;
  instituteId: string;
  universityName: string;
  instituteName: string;
  degreeType?: ThesisDegreeType;
  issues: AuditIssue[];
  summaryStats: {
    critical: number;
    warning: number;
    info: number;
    success: number;
    total: number;
  };
  aiFeedback?: {
    overallSummary: string;
    structureEvaluation: string;
    academicToneEvaluation: string;
    bibliographyFeedback: string;
    suggestedImprovements: string[];
    isFallback?: boolean;
  };
}

export type AiAcademicFeedback = NonNullable<AuditReportResult['aiFeedback']>;


export interface SampleDocument {
  id: string;
  title: string;
  universityId: string;
  degreeType: 'master' | 'doctorate';
  description: string;
  contentText: string;
  fileUrl?: string;
  simulatedStats: {
    fontFamily: string;
    fontSizePt: number;
    marginLeftMm: number;
    marginRightMm: number;
    marginTopMm: number;
    marginBottomMm: number;
    lineSpacing: number;
    abstractWords: number;
    keywordsCount: number;
  };
}
