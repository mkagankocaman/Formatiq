import {
  EMPTY_MANUAL_RULE_FORM,
  FontSizePair,
  HeadingFormDetail,
  ManualRuleFormState,
} from '../../../types/document';
import { syncTypographyFieldsFromPairs } from '../../../core/rules/ruleCompiler';

export type ServiceLocale = 'tr' | 'en';
export type AcademicPresetId = 'apa7' | 'ieee' | 'mla9';
export type PresetPaperStandard = 'A4' | 'Letter';

export interface AcademicPresetMeta {
  id: AcademicPresetId;
  name: string;
  editionBadge: string;
  domainLabel: string;
  description: string;
  getSummaryItems: (paperStandard: PresetPaperStandard) => string[];
}

const emptyHeading = (): HeadingFormDetail => ({
  sizePt: '',
  bold: '',
  italic: '',
  caseType: '',
  alignment: '',
  spaceBeforePt: '',
  spaceAfterPt: '',
  pageBreakBefore: '',
});

const APA7_FONT_SIZE_PAIRS: FontSizePair[] = [
  { fontFamily: 'Times New Roman', sizePt: 12 },
  { fontFamily: 'Calibri', sizePt: 11 },
  { fontFamily: 'Arial', sizePt: 11 },
  { fontFamily: 'Georgia', sizePt: 11 },
  { fontFamily: 'Lucida Sans Unicode', sizePt: 10 },
  { fontFamily: 'Computer Modern', sizePt: 10 },
];

const IEEE_FONT_SIZE_PAIRS: FontSizePair[] = [
  { fontFamily: 'Times New Roman', sizePt: 10 },
];

const MLA9_FONT_SIZE_PAIRS: FontSizePair[] = [
  { fontFamily: 'Times New Roman', sizePt: 12 },
];

export const ACADEMIC_PRESETS: AcademicPresetMeta[] = [
  {
    id: 'apa7',
    name: 'APA 7',
    editionBadge: '7. Baskı',
    domainLabel: 'Sosyal Bilimler & Psikoloji',
    description: '6 eşleşik yazı tipi–punto çifti, çift satır aralığı ve kapak koruması.',
    getSummaryItems: (paperStandard) => [
      `${paperStandard === 'A4' ? 'A4' : 'US Letter'} · 25.4 mm kenar (1 inç)`,
      'TNR 12 pt, Calibri/Arial/Georgia 11 pt, Lucida/CM 10 pt',
      '2.0 satır · 1.27 cm girinti · Sola · Tablo & Şekil üstte',
    ],
  },
  {
    id: 'ieee',
    name: 'IEEE',
    editionBadge: 'Resmi Şablon',
    domainLabel: 'Mühendislik & Bilgisayar',
    description: 'Resmi IEEE konferans Word şablonu marjları, 10 pt tek satır ve 8 pt görsel başlıkları.',
    getSummaryItems: (paperStandard) => [
      paperStandard === 'A4'
        ? 'A4 · Üst 19 / Alt 43 / Yanlar 14.3 mm'
        : 'US Letter · Üst 19.05 / Alt 25.4 / Yanlar 15.9 mm',
      'Times New Roman 10 pt · 1.0 satır · İki yana yaslı',
      'Sayfa no kapalı · H1 ortalı BÜYÜK · Tablo/Şekil 8 pt',
    ],
  },
  {
    id: 'mla9',
    name: 'MLA 9',
    editionBadge: '9. Baskı',
    domainLabel: 'Beşeri Bilimler & Edebiyat',
    description: 'Times New Roman 12 pt, çift satır aralığı, üst sağ numara ve kapaksız akış.',
    getSummaryItems: (paperStandard) => [
      `${paperStandard === 'A4' ? 'A4' : 'US Letter'} · 25.4 mm kenar (1 inç)`,
      'Times New Roman 12 pt · 2.0 satır · 1.27 cm girinti',
      'Sola hizalı · Üst sağ no · Tablo üstte / Şekil altta',
    ],
  },
];

const ACADEMIC_PRESETS_EN: AcademicPresetMeta[] = [
  {
    id: 'apa7',
    name: 'APA 7',
    editionBadge: '7th Edition',
    domainLabel: 'Social Sciences & Psychology',
    description: '6 paired font–size combinations, double spacing, and cover-page protection.',
    getSummaryItems: (paperStandard) => [
      `${paperStandard === 'A4' ? 'A4' : 'US Letter'} · 25.4 mm margins (1 in)`,
      'TNR 12 pt, Calibri/Arial/Georgia 11 pt, Lucida/CM 10 pt',
      'Double (2.0) · 1.27 cm indent · Left · Tables & Figures above',
    ],
  },
  {
    id: 'ieee',
    name: 'IEEE',
    editionBadge: 'Official Template',
    domainLabel: 'Engineering & Computer Science',
    description:
      'Official IEEE conference Word template margins, 10 pt single-spaced text, and 8 pt captions.',
    getSummaryItems: (paperStandard) => [
      paperStandard === 'A4'
        ? 'A4 · Top 19 / Bottom 43 / Sides 14.3 mm'
        : 'US Letter · Top 19.05 / Bottom 25.4 / Sides 15.9 mm',
      'Times New Roman 10 pt · Single (1.0) · Justified',
      'Page numbers off · H1 centered ALL CAPS · Tables/Figures 8 pt',
    ],
  },
  {
    id: 'mla9',
    name: 'MLA 9',
    editionBadge: '9th Edition',
    domainLabel: 'Humanities & Literature',
    description:
      'Times New Roman 12 pt, double spacing, top-right page numbers, and no separate cover page.',
    getSummaryItems: (paperStandard) => [
      `${paperStandard === 'A4' ? 'A4' : 'US Letter'} · 25.4 mm margins (1 in)`,
      'Times New Roman 12 pt · Double (2.0) · 1.27 cm indent',
      'Left-aligned · Top-right page no. · Tables above / Figures below',
    ],
  },
];

/**
 * Returns localized metadata for built-in academic presets (APA 7, IEEE, MLA 9).
 * Defaults to 'tr' so existing callers and tests stay backwards compatible.
 */
export function getAcademicPresets(locale: ServiceLocale = 'tr'): AcademicPresetMeta[] {
  return locale === 'en' ? ACADEMIC_PRESETS_EN : ACADEMIC_PRESETS;
}

function createCleanBaseForm(paperStandard: PresetPaperStandard): ManualRuleFormState {
  return {
    ...EMPTY_MANUAL_RULE_FORM,
    paperSize: paperStandard,
    orientation: 'portrait',
    fontSizePairs: [],
    allowedFonts: [],
    fontSizePt: '',
    headings: {
      level_1: emptyHeading(),
      level_2: emptyHeading(),
      level_3: emptyHeading(),
      level_4: emptyHeading(),
    },
    wordLimitEnabled: false,
    minWords: '',
    maxWords: '',
  };
}

/**
 * Builds a complete, clean ManualRuleFormState matching the researched official
 * APA 7, IEEE (A4 vs US Letter official Word templates), or MLA 9 specification.
 */
export function buildAcademicPresetForm(
  presetId: AcademicPresetId,
  paperStandard: PresetPaperStandard
): ManualRuleFormState {
  const base = createCleanBaseForm(paperStandard);

  if (presetId === 'apa7') {
    const typographySync = syncTypographyFieldsFromPairs(
      APA7_FONT_SIZE_PAIRS.map((pair) => ({ ...pair }))
    );

    return {
      ...base,
      marginTopMm: 25.4,
      marginBottomMm: 25.4,
      marginLeftMm: 25.4,
      marginRightMm: 25.4,
      marginHeaderMm: 12.7,
      marginFooterMm: 12.7,
      marginGutterMm: 0,
      protectFirstPage: true,

      ...typographySync,
      lineSpacing: 2,
      spaceBeforePt: 0,
      spaceAfterPt: 0,
      firstLineIndentCm: 1.27,
      alignment: 'left',
      footnoteFontSizePt: 10,
      footnoteLineSpacing: 1,

      // APA 7 headings inherit the selected body font-size pair, so sizePt stays unspecified.
      headingsEnabled: true,
      headings: {
        level_1: {
          ...emptyHeading(),
          bold: true,
          italic: false,
          caseType: 'title_case',
          alignment: 'center',
          spaceBeforePt: 0,
          spaceAfterPt: 0,
        },
        level_2: {
          ...emptyHeading(),
          bold: true,
          italic: false,
          caseType: 'title_case',
          alignment: 'left',
          spaceBeforePt: 0,
          spaceAfterPt: 0,
        },
        level_3: {
          ...emptyHeading(),
          bold: true,
          italic: true,
          caseType: 'title_case',
          alignment: 'left',
          spaceBeforePt: 0,
          spaceAfterPt: 0,
        },
        level_4: {
          ...emptyHeading(),
          bold: true,
          italic: false,
          caseType: 'title_case',
        },
      },

      pageNumberingEnabled: true,
      pageNumberPosition: 'top_right',
      pageNumberStyle: 'arabic',
      hideFirstPageNumber: false,

      visualsEnabled: true,
      tableVerticalBorders: 'forbid',
      tableFontSizePt: '',
      tableCaptionPosition: 'above',
      tableCaptionFontSizePt: '',
      figureCaptionPosition: 'above',
      figureCaptionFontSizePt: '',
      blockQuoteFontSizePt: '',
      blockQuoteLineSpacing: 2,
      blockQuoteLeftIndentCm: 1.27,
    };
  }

  if (presetId === 'ieee') {
    const typographySync = syncTypographyFieldsFromPairs(
      IEEE_FONT_SIZE_PAIRS.map((pair) => ({ ...pair }))
    );

    const margins =
      paperStandard === 'A4'
        ? { top: 19, bottom: 43, left: 14.3, right: 14.3 }
        : { top: 19.05, bottom: 25.4, left: 15.9, right: 15.9 };

    return {
      ...base,
      marginTopMm: margins.top,
      marginBottomMm: margins.bottom,
      marginLeftMm: margins.left,
      marginRightMm: margins.right,
      marginHeaderMm: '',
      marginFooterMm: '',
      marginGutterMm: 0,
      protectFirstPage: false,

      ...typographySync,
      lineSpacing: 1,
      spaceBeforePt: 0,
      spaceAfterPt: '',
      firstLineIndentCm: 0.42,
      alignment: 'justified',
      footnoteFontSizePt: 8,
      footnoteLineSpacing: 1,

      headingsEnabled: true,
      headings: {
        level_1: {
          ...emptyHeading(),
          sizePt: 10,
          bold: false,
          italic: false,
          caseType: 'uppercase',
          alignment: 'center',
        },
        level_2: {
          ...emptyHeading(),
          sizePt: 10,
          bold: false,
          italic: true,
          caseType: 'title_case',
          alignment: 'left',
        },
        level_3: {
          ...emptyHeading(),
          sizePt: 10,
          bold: false,
          italic: true,
        },
        level_4: emptyHeading(),
      },

      // IEEE conference papers omit page numbers (added by publisher during proceedings compilation).
      pageNumberingEnabled: false,
      pageNumberPosition: '',
      pageNumberStyle: '',
      hideFirstPageNumber: '',

      visualsEnabled: true,
      tableVerticalBorders: 'forbid',
      tableFontSizePt: 8,
      tableCaptionPosition: 'above',
      tableCaptionFontSizePt: 8,
      figureCaptionPosition: 'below',
      figureCaptionFontSizePt: 8,
      blockQuoteFontSizePt: 9,
      blockQuoteLineSpacing: 1,
      blockQuoteLeftIndentCm: 0.5,
    };
  }

  // MLA 9 (9th Edition)
  const typographySync = syncTypographyFieldsFromPairs(
    MLA9_FONT_SIZE_PAIRS.map((pair) => ({ ...pair }))
  );

  return {
    ...base,
    marginTopMm: 25.4,
    marginBottomMm: 25.4,
    marginLeftMm: 25.4,
    marginRightMm: 25.4,
    marginHeaderMm: 12.7,
    marginFooterMm: 12.7,
    marginGutterMm: 0,
    protectFirstPage: false,

    ...typographySync,
    lineSpacing: 2,
    spaceBeforePt: 0,
    spaceAfterPt: 0,
    firstLineIndentCm: 1.27,
    alignment: 'left',
    footnoteFontSizePt: '',
    footnoteLineSpacing: 2,

    headingsEnabled: true,
    headings: {
      level_1: {
        ...emptyHeading(),
        sizePt: 12,
        bold: true,
        italic: false,
        caseType: 'title_case',
        alignment: 'left',
      },
      level_2: {
        ...emptyHeading(),
        sizePt: 12,
        bold: false,
        italic: true,
        caseType: 'title_case',
        alignment: 'left',
      },
      level_3: {
        ...emptyHeading(),
        sizePt: 12,
        bold: true,
        italic: false,
        caseType: 'title_case',
        alignment: 'center',
      },
      level_4: {
        ...emptyHeading(),
        sizePt: 12,
        bold: false,
        italic: true,
        caseType: 'title_case',
        alignment: 'center',
      },
    },

    pageNumberingEnabled: true,
    pageNumberPosition: 'top_right',
    pageNumberStyle: 'arabic',
    hideFirstPageNumber: false,

    visualsEnabled: true,
    tableVerticalBorders: 'forbid',
    tableFontSizePt: 12,
    tableCaptionPosition: 'above',
    tableCaptionFontSizePt: 12,
    figureCaptionPosition: 'below',
    figureCaptionFontSizePt: 12,
    blockQuoteFontSizePt: 12,
    blockQuoteLineSpacing: 2,
    blockQuoteLeftIndentCm: 1.27,
  };
}

function areHeadingDetailsEqual(a: HeadingFormDetail, b: HeadingFormDetail): boolean {
  return (
    a.sizePt === b.sizePt &&
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.caseType === b.caseType &&
    a.alignment === b.alignment &&
    a.spaceBeforePt === b.spaceBeforePt &&
    a.spaceAfterPt === b.spaceAfterPt &&
    a.pageBreakBefore === b.pageBreakBefore
  );
}

function arePairsEqual(a: FontSizePair[] | undefined, b: FontSizePair[] | undefined): boolean {
  const listA = (a || []).filter((p) => p.fontFamily.trim() !== '' || p.sizePt !== '');
  const listB = (b || []).filter((p) => p.fontFamily.trim() !== '' || p.sizePt !== '');
  if (listA.length !== listB.length) return false;
  return listA.every(
    (item, idx) =>
      item.fontFamily.trim().toLowerCase() === listB[idx].fontFamily.trim().toLowerCase() &&
      item.sizePt === listB[idx].sizePt
  );
}

function areRuleFormsEqual(a: ManualRuleFormState, b: ManualRuleFormState): boolean {
  return (
    a.paperSize === b.paperSize &&
    a.orientation === b.orientation &&
    a.marginTopMm === b.marginTopMm &&
    a.marginBottomMm === b.marginBottomMm &&
    a.marginLeftMm === b.marginLeftMm &&
    a.marginRightMm === b.marginRightMm &&
    a.marginHeaderMm === b.marginHeaderMm &&
    a.marginFooterMm === b.marginFooterMm &&
    a.marginGutterMm === b.marginGutterMm &&
    a.protectFirstPage === b.protectFirstPage &&
    arePairsEqual(a.fontSizePairs, b.fontSizePairs) &&
    a.lineSpacing === b.lineSpacing &&
    a.spaceBeforePt === b.spaceBeforePt &&
    a.spaceAfterPt === b.spaceAfterPt &&
    a.firstLineIndentCm === b.firstLineIndentCm &&
    a.alignment === b.alignment &&
    a.headingsEnabled === b.headingsEnabled &&
    areHeadingDetailsEqual(a.headings.level_1, b.headings.level_1) &&
    areHeadingDetailsEqual(a.headings.level_2, b.headings.level_2) &&
    areHeadingDetailsEqual(a.headings.level_3, b.headings.level_3) &&
    areHeadingDetailsEqual(a.headings.level_4, b.headings.level_4) &&
    a.pageNumberingEnabled === b.pageNumberingEnabled &&
    a.pageNumberPosition === b.pageNumberPosition &&
    a.pageNumberStyle === b.pageNumberStyle &&
    a.hideFirstPageNumber === b.hideFirstPageNumber &&
    a.visualsEnabled === b.visualsEnabled &&
    a.tableFontSizePt === b.tableFontSizePt &&
    a.tableVerticalBorders === b.tableVerticalBorders &&
    a.tableCaptionPosition === b.tableCaptionPosition &&
    a.tableCaptionFontSizePt === b.tableCaptionFontSizePt &&
    a.figureCaptionPosition === b.figureCaptionPosition &&
    a.figureCaptionFontSizePt === b.figureCaptionFontSizePt &&
    a.footnoteFontSizePt === b.footnoteFontSizePt &&
    a.footnoteLineSpacing === b.footnoteLineSpacing &&
    a.blockQuoteFontSizePt === b.blockQuoteFontSizePt &&
    a.blockQuoteLineSpacing === b.blockQuoteLineSpacing &&
    a.blockQuoteLeftIndentCm === b.blockQuoteLeftIndentCm &&
    a.wordLimitEnabled === b.wordLimitEnabled &&
    a.minWords === b.minWords &&
    a.maxWords === b.maxWords
  );
}

/**
 * Checks whether the active ManualRuleFormState matches one of the built-in
 * academic presets (in either A4 or Letter paper standard).
 */
export function detectMatchingAcademicPreset(
  form: ManualRuleFormState
): { presetId: AcademicPresetId; paperStandard: PresetPaperStandard } | null {
  if (form.paperSize !== 'A4' && form.paperSize !== 'Letter') {
    return null;
  }
  const paperStandard: PresetPaperStandard = form.paperSize;
  for (const preset of ACADEMIC_PRESETS) {
    const candidate = buildAcademicPresetForm(preset.id, paperStandard);
    if (areRuleFormsEqual(form, candidate)) {
      return { presetId: preset.id, paperStandard };
    }
  }
  return null;
}
