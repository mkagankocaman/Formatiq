import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBrowserLanguage,
  resolveLanguage,
  formatLocalizedFixedFileName,
  pickLang,
} from '../i18n/languageDetection';
import { UI_TRANSLATIONS } from '../i18n/uiTranslations';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile } from '../core/parser/openXmlParser';
import { compileManualRules } from '../core/rules/ruleCompiler';
import { runDocumentAuditEngine } from '../core/auditor';
import { autoFixDocxWithRules } from '../core/autofixer';
import { validateAndBuildRuleProposals } from '../services/ai/aiRuleSchema';
import { prepareGuideTextInput } from '../services/ai/guideDocumentReader';
import { getAcademicPresets } from '../features/rules/presets/academicPresets';
import { getLegalDocuments } from '../data/legalDocuments';
import { EMPTY_MANUAL_RULE_FORM, ManualRuleFormState } from '../types/document';

const TURKISH_DIACRITIC_RE = /[ğşçıöüĞŞİÇÖÜ]/;
const TURKISH_LEAK_KEYWORDS = [
  'bölüm',
  'paragraf',
  'adet',
  'Algılanan',
  'Belirlenen',
  'Sola',
  'Kalın',
  'İtalik',
  'Üstte',
  'Altta',
  'kelime',
  'sayfa',
];

function assertNoTurkishLeak(text: string | undefined, context: string): void {
  if (!text) return;
  assert.equal(
    TURKISH_DIACRITIC_RE.test(text),
    false,
    `${context} must not contain Turkish diacritics, got: "${text}"`
  );
  for (const kw of TURKISH_LEAK_KEYWORDS) {
    assert.equal(
      text.includes(kw),
      false,
      `${context} must not contain Turkish keyword "${kw}", got: "${text}"`
    );
  }
}

/**
 * Builds an all-ASCII English `.docx` fixture that exercises all 6 audit categories:
 * 01 margins, 02 typography (paired font-size + outlier + footnotes), 03 headings (H1),
 * 04 page_numbering (header/footer), 05 visuals (table borders, captions, figure, block quote),
 * and 06 content (word count).
 */
function buildSixCategoryEnglishDocx(): Uint8Array {
  return createInMemoryDocx({
    documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
                  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
        <w:body>
          <w:p>
            <w:pPr>
              <w:pStyle w:val="Heading1"/>
              <w:jc w:val="left"/>
              <w:spacing w:before="60" w:after="60" w:line="240" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Verdana" w:hAnsi="Verdana" w:cs="Verdana"/>
                <w:i/>
                <w:sz w:val="32"/>
                <w:szCs w:val="32"/>
              </w:rPr>
              <w:t>1. introduction and background</w:t>
            </w:r>
          </w:p>
          <w:p>
            <w:pPr>
              <w:spacing w:before="60" w:after="60" w:line="240" w:lineRule="auto"/>
              <w:ind w:firstLine="283"/>
              <w:jc w:val="both"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
                <w:sz w:val="22"/>
                <w:szCs w:val="22"/>
              </w:rPr>
              <w:t>This primary English body paragraph intentionally uses Times New Roman at eleven points with single line spacing to trigger paired font and size validation rules across the entire document engine.</w:t>
            </w:r>
            <w:r>
              <w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr>
              <w:footnoteReference w:id="1"/>
            </w:r>
          </w:p>
          <w:p>
            <w:pPr>
              <w:spacing w:before="60" w:after="60" w:line="240" w:lineRule="auto"/>
              <w:ind w:firstLine="283"/>
              <w:jc w:val="both"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>
                <w:sz w:val="20"/>
                <w:szCs w:val="20"/>
              </w:rPr>
              <w:t>This secondary English body paragraph switches to Arial ten points to exercise paired font and size outlier detection as well as alignment and indentation checks.</w:t>
            </w:r>
          </w:p>
          <w:p>
            <w:pPr>
              <w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="auto"/>
              <w:ind w:left="720"/>
              <w:jc w:val="left"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
                <w:sz w:val="24"/>
                <w:szCs w:val="24"/>
              </w:rPr>
              <w:t>This extended indented block quotation contains enough words to be classified as a block quote paragraph with non-compliant indentation, font size, and line spacing values for testing the visuals checker thoroughly across more than forty English words in total so that every block quote detection heuristic triggers cleanly.</w:t>
            </w:r>
          </w:p>
          <w:tbl>
            <w:tblPr>
              <w:tblBorders>
                <w:top w:val="single" w:sz="4"/>
                <w:left w:val="single" w:sz="4"/>
                <w:bottom w:val="single" w:sz="4"/>
                <w:right w:val="single" w:sz="4"/>
                <w:insideH w:val="single" w:sz="4"/>
                <w:insideV w:val="single" w:sz="4"/>
              </w:tblBorders>
            </w:tblPr>
            <w:tr>
              <w:tc>
                <w:p>
                  <w:r>
                    <w:rPr>
                      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
                      <w:sz w:val="26"/>
                      <w:szCs w:val="26"/>
                    </w:rPr>
                    <w:t>Metric</w:t>
                  </w:r>
                </w:p>
              </w:tc>
              <w:tc>
                <w:p>
                  <w:r>
                    <w:rPr>
                      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
                      <w:sz w:val="26"/>
                      <w:szCs w:val="26"/>
                    </w:rPr>
                    <w:t>Value</w:t>
                  </w:r>
                </w:p>
              </w:tc>
            </w:tr>
          </w:tbl>
          <w:p>
            <w:pPr><w:jc w:val="left"/></w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
                <w:sz w:val="24"/>
                <w:szCs w:val="24"/>
              </w:rPr>
              <w:t>Table 1. Summary of evaluation metrics placed below table.</w:t>
            </w:r>
          </w:p>
          <w:p>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
                <w:sz w:val="24"/>
                <w:szCs w:val="24"/>
              </w:rPr>
              <w:t>Figure 1. Architecture overview caption placed above image.</w:t>
            </w:r>
          </w:p>
          <w:p>
            <w:r>
              <w:drawing>
                <wp:inline>
                  <wp:extent cx="914400" cy="914400"/>
                </wp:inline>
              </w:drawing>
            </w:r>
          </w:p>
          <w:sectPr>
            <w:headerReference w:type="default" r:id="rId5" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
            <w:pgSz w:w="12240" w:h="15840"/>
            <w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="720" w:footer="720" w:gutter="0"/>
            <w:pgNumType w:fmt="lowerRoman" w:start="3"/>
          </w:sectPr>
        </w:body>
      </w:document>`,
    header1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:p>
          <w:pPr><w:jc w:val="right"/></w:pPr>
          <w:r><w:fldChar w:fldCharType="begin"/></w:r>
          <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
          <w:r><w:fldChar w:fldCharType="separate"/></w:r>
          <w:r><w:t>iii</w:t></w:r>
          <w:r><w:fldChar w:fldCharType="end"/></w:r>
        </w:p>
      </w:hdr>`,
    footnotesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:footnote w:id="1">
          <w:p>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>
                <w:sz w:val="24"/>
                <w:szCs w:val="24"/>
              </w:rPr>
              <w:t>Sample English footnote with wrong font and size.</w:t>
            </w:r>
          </w:p>
        </w:footnote>
      </w:footnotes>`,
  });
}

function buildSixCategoryRuleForm(): ManualRuleFormState {
  return {
    ...EMPTY_MANUAL_RULE_FORM,
    // 01 Margins
    paperSize: 'A4',
    orientation: 'portrait',
    marginTopMm: 25,
    marginBottomMm: 25,
    marginLeftMm: 30,
    marginRightMm: 25,
    protectFirstPage: false,
    // 02 Typography (paired font-size + body + footnotes)
    fontSizePairs: [
      { fontFamily: 'Times New Roman', sizePt: 12 },
      { fontFamily: 'Calibri', sizePt: 11 },
    ],
    allowedFonts: ['Times New Roman', 'Calibri'],
    fontSizePt: '',
    lineSpacing: 2.0,
    spaceBeforePt: 0,
    spaceAfterPt: 0,
    firstLineIndentCm: 1.27,
    alignment: 'left',
    footnoteFontSizePt: 10,
    footnoteLineSpacing: 1.0,
    // 03 Headings
    headingsEnabled: true,
    headings: {
      ...EMPTY_MANUAL_RULE_FORM.headings,
      level_1: {
        sizePt: 14,
        bold: true,
        italic: false,
        caseType: 'uppercase',
        alignment: 'center',
        spaceBeforePt: 12,
        spaceAfterPt: 12,
        pageBreakBefore: true,
      },
    },
    // 04 Page numbering
    pageNumberingEnabled: true,
    pageNumberPosition: 'bottom_center',
    pageNumberStyle: 'arabic',
    hideFirstPageNumber: true,
    // 05 Visuals
    visualsEnabled: true,
    tableVerticalBorders: 'forbid',
    tableFontSizePt: 10,
    tableCaptionPosition: 'above',
    tableCaptionFontSizePt: 10,
    figureCaptionPosition: 'below',
    figureCaptionFontSizePt: 10,
    blockQuoteLeftIndentCm: 1.27,
    blockQuoteFontSizePt: 10,
    blockQuoteLineSpacing: 1.0,
    // 06 Content
    wordLimitEnabled: true,
    minWords: 500,
    maxWords: 5000,
  };
}

describe('Bölüm 1: Browser Language Detection, Resolution & Filename Formatting', () => {
  it('detectBrowserLanguage detects Turkish variants and defaults all other locales to English', () => {
    assert.equal(detectBrowserLanguage({ language: 'tr', languages: ['tr'] }), 'tr');
    assert.equal(detectBrowserLanguage({ language: 'tr-TR', languages: ['tr-TR'] }), 'tr');
    assert.equal(detectBrowserLanguage({ language: 'tr-CY', languages: ['tr-CY'] }), 'tr');
    assert.equal(detectBrowserLanguage({ language: 'TR_tr', languages: ['TR_tr'] }), 'tr');

    assert.equal(detectBrowserLanguage({ language: 'en-US', languages: ['en-US'] }), 'en');
    assert.equal(detectBrowserLanguage({ language: 'en-GB', languages: ['en-GB'] }), 'en');
    assert.equal(detectBrowserLanguage({ language: 'de-DE', languages: ['de-DE'] }), 'en');
    assert.equal(detectBrowserLanguage({ language: 'fr-FR', languages: ['fr-FR'] }), 'en');
    assert.equal(detectBrowserLanguage({ language: 'ja-JP', languages: ['ja-JP'] }), 'en');
    assert.equal(detectBrowserLanguage({ language: '', languages: [] }), 'en');
    assert.equal(detectBrowserLanguage(null), 'en');
  });

  it('detectBrowserLanguage falls back to languages[0] when language is empty', () => {
    assert.equal(
      detectBrowserLanguage({ language: '', languages: ['tr-TR', 'en-US'] }),
      'tr'
    );
    assert.equal(
      detectBrowserLanguage({ language: '', languages: ['en-GB', 'tr-TR'] }),
      'en'
    );
  });

  it('resolveLanguage handles auto, tr, and en modes deterministically', () => {
    assert.equal(resolveLanguage('auto', 'tr'), 'tr');
    assert.equal(resolveLanguage('auto', 'en'), 'en');
    assert.equal(resolveLanguage('tr', 'en'), 'tr');
    assert.equal(resolveLanguage('en', 'tr'), 'en');
    assert.equal(pickLang('tr', 'Türkçe', 'English'), 'Türkçe');
    assert.equal(pickLang('en', 'Türkçe', 'English'), 'English');
  });

  it('formatLocalizedFixedFileName appends locale suffix and strips prior _duzeltilmis/_fixed cleanly', () => {
    assert.equal(formatLocalizedFixedFileName('Thesis.docx', 'tr'), 'Thesis_duzeltilmis.docx');
    assert.equal(formatLocalizedFixedFileName('Thesis.docx', 'en'), 'Thesis_fixed.docx');
    assert.equal(
      formatLocalizedFixedFileName('Thesis_duzeltilmis.docx', 'en'),
      'Thesis_fixed.docx'
    );
    assert.equal(
      formatLocalizedFixedFileName('Thesis_fixed.docx', 'tr'),
      'Thesis_duzeltilmis.docx'
    );
    assert.equal(formatLocalizedFixedFileName('Thesis_fixed.docx', 'en'), 'Thesis_fixed.docx');
    assert.equal(formatLocalizedFixedFileName('', 'tr'), 'belge_duzeltilmis.docx');
    assert.equal(formatLocalizedFixedFileName('', 'en'), 'document_fixed.docx');
  });
});

describe('Bölüm 2: UI_TRANSLATIONS Recursive TR/EN Structural Parity', () => {
  it('has identical recursive key structure, matching value types, and zero empty strings across TR and EN', () => {
    function assertParity(trNode: unknown, enNode: unknown, path: string): void {
      assert.equal(
        typeof trNode,
        typeof enNode,
        `Type mismatch at ${path}: tr=${typeof trNode}, en=${typeof enNode}`
      );

      if (typeof trNode === 'string' && typeof enNode === 'string') {
        assert.ok(trNode.trim().length > 0, `Empty TR translation string at ${path}`);
        assert.ok(enNode.trim().length > 0, `Empty EN translation string at ${path}`);
        return;
      }

      if (typeof trNode === 'function' && typeof enNode === 'function') {
        const sampleArg = path.toLowerCase().includes('count') ? 3 : 'Sample';
        const trResult = (trNode as (arg: unknown) => string)(sampleArg);
        const enResult = (enNode as (arg: unknown) => string)(sampleArg);
        assert.equal(typeof trResult, 'string', `TR function at ${path} must return string`);
        assert.equal(typeof enResult, 'string', `EN function at ${path} must return string`);
        assert.ok(trResult.trim().length > 0, `Empty TR function output at ${path}`);
        assert.ok(enResult.trim().length > 0, `Empty EN function output at ${path}`);
        return;
      }

      assert.ok(
        trNode !== null && typeof trNode === 'object' && !Array.isArray(trNode),
        `Expected plain object at ${path}`
      );
      assert.ok(
        enNode !== null && typeof enNode === 'object' && !Array.isArray(enNode),
        `Expected plain object at ${path}`
      );

      const trKeys = Object.keys(trNode as Record<string, unknown>).sort();
      const enKeys = Object.keys(enNode as Record<string, unknown>).sort();
      assert.deepEqual(trKeys, enKeys, `Key mismatch at ${path}`);

      for (const key of trKeys) {
        assertParity(
          (trNode as Record<string, unknown>)[key],
          (enNode as Record<string, unknown>)[key],
          `${path}.${key}`
        );
      }
    }

    assertParity(UI_TRANSLATIONS.tr, UI_TRANSLATIONS.en, 'UI_TRANSLATIONS');
    assert.equal(UI_TRANSLATIONS.tr.language.autoOptionLabel, 'Algılanan Dil');
    assert.equal(UI_TRANSLATIONS.en.language.autoOptionLabel, 'Auto-detected Language');
    assert.equal(UI_TRANSLATIONS.tr.language.trLabel, 'Türkçe (TR)');
    assert.equal(UI_TRANSLATIONS.en.language.enLabel, 'English (EN)');
  });
});

describe('Bölüm 3: Core Auditor Full 6-Category TR vs EN Parity & Zero Turkish Leaks', () => {
  it('produces identical [id, severity, category] tuples across all 6 categories and clean English copy', async () => {
    const docxBytes = buildSixCategoryEnglishDocx();
    const parsed = await parseDocxFile(docxBytes);
    const rules = compileManualRules(buildSixCategoryRuleForm());
    assert.ok(rules, 'Compiled rules must not be null');

    const trReport = runDocumentAuditEngine(parsed, rules, 'tr');
    const enReport = runDocumentAuditEngine(parsed, rules, 'en');

    assert.ok(trReport.issues.length > 0, 'Audit report must contain issues');

    // Confirm all 6 categories are covered
    const categoriesHit = new Set(enReport.issues.map((i) => i.category));
    for (const requiredCategory of [
      'margins',
      'typography',
      'headings',
      'page_numbering',
      'visuals',
      'content',
    ] as const) {
      assert.ok(
        categoriesHit.has(requiredCategory),
        `Expected category "${requiredCategory}" to be hit in 6-category audit`
      );
    }

    // Confirm paired font-size check was exercised (dominant Times New Roman 11 pt vs expected 12 pt)
    assert.ok(
      enReport.issues.some((i) => i.id === 'font_size_error'),
      `Expected paired font_size_error to be exercised, got typography ids: ${enReport.issues
        .filter((i) => i.category === 'typography')
        .map((i) => i.id)
        .join(', ')}`
    );

    // Exact structural parity between TR and EN issue lists
    const trTuples = trReport.issues.map((i) => [i.id, i.severity, i.category]);
    const enTuples = enReport.issues.map((i) => [i.id, i.severity, i.category]);
    assert.deepEqual(trTuples, enTuples);
    assert.deepEqual(trReport.summaryStats, enReport.summaryStats);

    // Verify zero Turkish keywords or diacritics in EN issue copy
    for (const issue of enReport.issues) {
      const prefix = `EN issue ${issue.id}`;
      assertNoTurkishLeak(issue.title, `${prefix}.title`);
      assertNoTurkishLeak(issue.description, `${prefix}.description`);
      assertNoTurkishLeak(issue.ruleExpected, `${prefix}.ruleExpected`);
      assertNoTurkishLeak(issue.actualValue, `${prefix}.actualValue`);
      assertNoTurkishLeak(issue.location, `${prefix}.location`);
      assertNoTurkishLeak(issue.fixInstructions, `${prefix}.fixInstructions`);
      if (issue.actualItems) {
        for (const item of issue.actualItems) {
          assertNoTurkishLeak(item.text, `${prefix}.actualItems.text`);
        }
      }
    }
  });
});

describe('Bölüm 4: Auto-Fixer EN Output & Zero Turkish Leaks', () => {
  it('autoFixDocxWithRules(..., "en") generates *_fixed.docx and clean English appliedFixes', async () => {
    const docxBytes = buildSixCategoryEnglishDocx();
    const rules = compileManualRules(buildSixCategoryRuleForm());
    assert.ok(rules, 'Compiled rules must not be null');

    const enResult = await autoFixDocxWithRules(docxBytes, rules, 'Thesis.docx', 'en');
    assert.equal(enResult.fixedFileName, 'Thesis_fixed.docx');
    assert.ok(enResult.appliedFixes.length > 0, 'Expected non-empty English appliedFixes');

    for (const fixLine of enResult.appliedFixes) {
      assertNoTurkishLeak(fixLine, 'autoFixDocxWithRules(en).appliedFixes');
    }

    const trResult = await autoFixDocxWithRules(docxBytes, rules, 'Thesis.docx', 'tr');
    assert.equal(trResult.fixedFileName, 'Thesis_duzeltilmis.docx');
    assert.equal(trResult.appliedFixes.length, enResult.appliedFixes.length);
  });
});

describe('Bölüm 5: AI Schema Proposals, Guide Reader, Academic Presets & Legal Documents (EN)', () => {
  it('validateAndBuildRuleProposals(..., "en") returns localized English labels and values', () => {
    const guideText =
      'Use A4 paper size with 25 mm top margin. Body text must be Times New Roman 12 pt or Calibri 11 pt with 2.0 double line spacing. Minimum 1000 words.';
    const rawJson = {
      pageSetup: {
        paperSize: { value: 'A4', evidenceQuote: 'Use A4 paper size' },
        marginTop: { value: 25, unit: 'mm', evidenceQuote: '25 mm top margin' },
      },
      typography: {
        fontSizePairs: {
          value: [
            { fontFamily: 'Times New Roman', sizePt: 12 },
            { fontFamily: 'Calibri', sizePt: 11 },
          ],
          evidenceQuote: 'Times New Roman 12 pt or Calibri 11 pt',
        },
        lineSpacing: { value: 2.0, evidenceQuote: '2.0 double line spacing' },
      },
      wordLimits: {
        minWords: { value: 1000, evidenceQuote: 'Minimum 1000 words' },
      },
    };

    const proposals = validateAndBuildRuleProposals(rawJson, guideText, 'en');
    assert.ok(proposals.length >= 4, 'Expected at least 4 grounded proposals');

    for (const proposal of proposals) {
      assertNoTurkishLeak(proposal.categoryLabel, `proposal(${proposal.id}).categoryLabel`);
      assertNoTurkishLeak(proposal.fieldLabel, `proposal(${proposal.id}).fieldLabel`);
      assertNoTurkishLeak(proposal.formattedValue, `proposal(${proposal.id}).formattedValue`);
    }
  });

  it('prepareGuideTextInput("", "en") throws clean English validation error', () => {
    assert.throws(
      () => prepareGuideTextInput('', 'en'),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.ok(err.message.length > 0);
        assertNoTurkishLeak(err.message, 'prepareGuideTextInput("", "en")');
        return true;
      }
    );
  });

  it('getAcademicPresets("en") returns clean English preset metadata and summary items', () => {
    const presets = getAcademicPresets('en');
    assert.equal(presets.length, 3);
    assert.deepEqual(
      presets.map((p) => p.id),
      ['apa7', 'ieee', 'mla9']
    );

    for (const preset of presets) {
      assertNoTurkishLeak(preset.editionBadge, `preset(${preset.id}).editionBadge`);
      assertNoTurkishLeak(preset.domainLabel, `preset(${preset.id}).domainLabel`);
      assertNoTurkishLeak(preset.description, `preset(${preset.id}).description`);
      for (const std of ['A4', 'Letter'] as const) {
        const items = preset.getSummaryItems(std);
        assert.ok(items.length > 0);
        for (const item of items) {
          assertNoTurkishLeak(item, `preset(${preset.id}).summary(${std})`);
        }
      }
    }
  });

  it('getLegalDocuments("en") includes Data Protection Notice (GDPR / KVKK) and clean English copy', () => {
    const docs = getLegalDocuments('en');
    assert.deepEqual(Object.keys(docs).sort(), ['disclaimer', 'kvkk', 'privacy', 'terms']);
    assert.equal(docs.kvkk.title, 'Data Protection Notice (GDPR / KVKK)');

    for (const [id, doc] of Object.entries(docs)) {
      assert.ok(doc.title.trim().length > 0);
      assert.ok(doc.shortDescription.trim().length > 0);
      assert.ok(doc.content.trim().length > 0);
      assertNoTurkishLeak(doc.title, `legal(${id}).title`);
      assertNoTurkishLeak(doc.shortDescription, `legal(${id}).shortDescription`);
      assertNoTurkishLeak(doc.content, `legal(${id}).content`);
    }
  });
});
