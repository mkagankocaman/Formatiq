import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile } from '../core/parser/openXmlParser';
import { compileManualRules } from '../core/rules/ruleCompiler';
import { runDocumentAuditEngine } from '../core/auditor';
import {
  autoFixDocxWithRules,
  buildScopedRulesForFixKeys,
  canAutoFixIssue,
  collectAllFixableKeys,
  getCanonicalSlotKeyForIssue,
  resolveFixTargetKeysForIssue,
  FixTargetKey,
} from '../core/autofixer';
import { buildAcademicPresetForm } from '../features/rules/presets/academicPresets';
import {
  AuditIssue,
  DocumentAnalysisState,
  DocumentRules,
  EMPTY_MANUAL_RULE_FORM,
  ManualRuleFormState,
} from '../types/document';
import { useDocumentStore } from '../store/useDocumentStore';

/**
 * Builds a multi-violation `.docx` fixture with 5 independent, verifiable violations:
 * 1. Left margin: 15 mm (850 twips) vs target 30 mm
 * 2. Font family: Calibri vs target Times New Roman
 * 3. Line spacing: 1.0 (240 twips) vs target 1.5
 * 4. H1 alignment: left vs target center
 * 5. Table vertical borders: insideV/left/right single vs target removed (APA)
 */
function buildMultiViolationDocx(): Uint8Array {
  return createInMemoryDocx({
    documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p>
            <w:pPr>
              <w:pStyle w:val="Heading1"/>
              <w:jc w:val="left"/>
              <w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
                <w:b/>
                <w:sz w:val="28"/>
                <w:szCs w:val="28"/>
              </w:rPr>
              <w:t>1. ARAŞTIRMANIN AMACI</w:t>
            </w:r>
          </w:p>
          <w:p>
            <w:pPr>
              <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
              <w:jc w:val="both"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
                <w:sz w:val="24"/>
                <w:szCs w:val="24"/>
              </w:rPr>
              <w:t>Bu birinci gövde paragrafı kasıtlı olarak Calibri yazı tipi ve tek satır aralığı kullanılarak hazırlanmıştır; tekil düzeltme izolasyonunu doğrulamak için kullanılır.</w:t>
            </w:r>
          </w:p>
          <w:p>
            <w:pPr>
              <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
              <w:jc w:val="both"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
                <w:sz w:val="24"/>
                <w:szCs w:val="24"/>
              </w:rPr>
              <w:t>İkinci gövde paragrafı da aynı Calibri 12 punto ve tek satır aralığı değerlerini koruyarak çoklu ihlal durumunu pekiştirir.</w:t>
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
                      <w:sz w:val="24"/>
                      <w:szCs w:val="24"/>
                    </w:rPr>
                    <w:t>Ölçüt</w:t>
                  </w:r>
                </w:p>
              </w:tc>
              <w:tc>
                <w:p>
                  <w:r>
                    <w:rPr>
                      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
                      <w:sz w:val="24"/>
                      <w:szCs w:val="24"/>
                    </w:rPr>
                    <w:t>Değer</w:t>
                  </w:r>
                </w:p>
              </w:tc>
            </w:tr>
          </w:tbl>
          <w:sectPr>
            <w:pgSz w:w="11906" w:h="16838"/>
            <w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="850" w:header="709" w:footer="709" w:gutter="0"/>
          </w:sectPr>
        </w:body>
      </w:document>`,
  });
}

function buildMultiViolationRules(): DocumentRules {
  const form: ManualRuleFormState = {
    ...EMPTY_MANUAL_RULE_FORM,
    paperSize: 'A4',
    orientation: 'portrait',
    marginTopMm: 25,
    marginBottomMm: 25,
    marginLeftMm: 30,
    marginRightMm: 25,
    protectFirstPage: false,
    fontSizePairs: [{ fontFamily: 'Times New Roman', sizePt: 12 }],
    allowedFonts: ['Times New Roman'],
    fontSizePt: 12,
    lineSpacing: 1.5,
    alignment: 'justified',
    headingsEnabled: true,
    headings: {
      ...EMPTY_MANUAL_RULE_FORM.headings,
      level_1: {
        ...EMPTY_MANUAL_RULE_FORM.headings.level_1,
        alignment: 'center',
        bold: true,
        sizePt: 14,
      },
    },
    visualsEnabled: true,
    tableVerticalBorders: 'forbid',
  };
  const compiled = compileManualRules(form);
  assert.ok(compiled, 'Multi-violation test rules should compile');
  return compiled;
}

function buildApaParagraphXml(text: string, font: string, sizePt: number): string {
  const halfPts = Math.round(sizePt * 2);
  return `<w:p>
    <w:pPr>
      <w:spacing w:before="0" w:after="0" w:line="480" w:lineRule="auto"/>
      <w:ind w:firstLine="720"/>
      <w:jc w:val="left"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>
        <w:sz w:val="${halfPts}"/>
        <w:szCs w:val="${halfPts}"/>
      </w:rPr>
      <w:t>${text}</w:t>
    </w:r>
  </w:p>`;
}

function buildApaShellDocx(bodyParagraphsXml: string, headingFont: string, headingSizePt: number): Uint8Array {
  const halfPts = Math.round(headingSizePt * 2);
  return createInMemoryDocx({
    documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <w:body>
          <w:p>
            <w:pPr>
              <w:pStyle w:val="Heading1"/>
              <w:spacing w:before="0" w:after="0" w:line="480" w:lineRule="auto"/>
              <w:jc w:val="center"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="${headingFont}" w:hAnsi="${headingFont}" w:cs="${headingFont}"/>
                <w:b/>
                <w:sz w:val="${halfPts}"/>
                <w:szCs w:val="${halfPts}"/>
              </w:rPr>
              <w:t>Kuramsal Çerçeve ve Yöntem</w:t>
            </w:r>
          </w:p>
          ${bodyParagraphsXml}
          <w:sectPr>
            <w:headerReference w:type="default" r:id="rId5"/>
            <w:pgSz w:w="11906" w:h="16838"/>
            <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
            <w:pgNumType w:fmt="decimal"/>
          </w:sectPr>
        </w:body>
      </w:document>`,
    header1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:p>
          <w:pPr><w:jc w:val="right"/></w:pPr>
          <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
        </w:p>
      </w:hdr>`,
  });
}

function makeDummyIssue(id: string, severity: AuditIssue['severity'] = 'warning'): AuditIssue {
  return {
    id,
    category: 'content',
    severity,
    title: id,
    description: id,
    ruleExpected: 'expected',
    actualValue: 'actual',
    fixInstructions: 'manual fix',
  };
}

describe('Bölüm 1: Tekil Düzeltme İzolasyonu (Per-Issue Fix Isolation)', () => {
  it('Yalnızca margin_left_error düzeltildiğinde sadece sol marj düzelir, diğer 4 ihlal ve gövde/başlıklar dokunulmaz kalır', async () => {
    const originalDoc = buildMultiViolationDocx();
    const rules = buildMultiViolationRules();

    const origParsed = await parseDocxFile(originalDoc);
    const origReport = runDocumentAuditEngine(origParsed, rules);

    // Confirm all 5 baseline violations exist before fixing
    assert.ok(origReport.issues.some((i) => i.id === 'margin_left_error' && i.severity === 'critical'));
    assert.ok(origReport.issues.some((i) => i.id === 'font_family_error' && i.severity === 'critical'));
    assert.ok(origReport.issues.some((i) => i.id === 'line_spacing_error' && i.severity !== 'success'));
    assert.ok(origReport.issues.some((i) => i.id === 'heading_l1_alignment_error' && i.severity !== 'success'));
    assert.ok(origReport.issues.some((i) => i.id === 'table_vertical_borders_error' && i.severity !== 'success'));

    const origLeftMm = origParsed.fileInfo.detectedMarginsMm!.left;
    const origFont = origParsed.fileInfo.detectedFontFamily;
    const origLineSpacing = origParsed.fileInfo.detectedLineSpacing;
    const origH1Align = origParsed.fileInfo.headings?.[0]?.alignment;
    assert.ok(Math.abs(origLeftMm - 15) <= 0.5, `Expected ~15 mm original left margin, got ${origLeftMm}`);
    assert.equal(origFont, 'Calibri');
    assert.equal(origLineSpacing, 1);
    assert.equal(origH1Align, 'left');
    assert.equal(origParsed.fileInfo.tables?.hasVerticalBorders, true);

    // Fix ONLY margin_left_error
    const targetKeys = resolveFixTargetKeysForIssue('margin_left_error', rules, origParsed.fileInfo);
    assert.deepEqual(targetKeys, ['margin_left']);

    const scopedRules = buildScopedRulesForFixKeys(rules, targetKeys, origParsed.fileInfo);
    assert.ok(scopedRules, 'Scoped rules for margin_left should not be null');

    const fixed = await autoFixDocxWithRules(originalDoc, scopedRules, 'isolation-test.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const fixedReport = runDocumentAuditEngine(fixedParsed, rules);

    // 1. Left margin is now compliant
    assert.ok(fixedReport.issues.some((i) => i.id === 'margin_left_ok' && i.severity === 'success'));
    assert.ok(
      Math.abs(fixedParsed.fileInfo.detectedMarginsMm!.left - 30) <= 0.5,
      `Expected ~30 mm fixed left margin, got ${fixedParsed.fileInfo.detectedMarginsMm!.left}`
    );

    // 2. All 4 other violations remain untouched with exact original values
    assert.ok(fixedReport.issues.some((i) => i.id === 'font_family_error' && i.severity === 'critical'));
    assert.ok(fixedReport.issues.some((i) => i.id === 'line_spacing_error' && i.severity !== 'success'));
    assert.ok(fixedReport.issues.some((i) => i.id === 'heading_l1_alignment_error' && i.severity !== 'success'));
    assert.ok(fixedReport.issues.some((i) => i.id === 'table_vertical_borders_error' && i.severity !== 'success'));

    assert.equal(fixedParsed.fileInfo.detectedFontFamily, origFont);
    assert.equal(fixedParsed.fileInfo.detectedLineSpacing, origLineSpacing);
    assert.equal(fixedParsed.fileInfo.headings?.[0]?.alignment, origH1Align);
    assert.equal(fixedParsed.fileInfo.tables?.hasVerticalBorders, true);

    // 3. appliedFixes must NOT claim body paragraphs or headings were modified
    assert.ok(fixed.appliedFixes.length > 0, 'appliedFixes should record the margin fix');
    assert.ok(
      !fixed.appliedFixes.some((entry) => /gövde paragraf|başlık/i.test(entry)),
      `appliedFixes should not claim body paragraphs or headings were modified: ${JSON.stringify(fixed.appliedFixes)}`
    );
  });

  it('Tekil font_family_error düzeltmesi (body_font_size seçili değilken) yazı boyutuna dokunmadan yalnızca yazı tipini değiştirir', async () => {
    const doc = buildApaShellDocx(
      [
        buildApaParagraphXml(
          'Bu paragraf kasıtlı olarak Calibri 14 punto ile yazılmıştır; yalnızca font ailesi düzeltmesi 14 puntoyu korumalıdır.',
          'Calibri',
          14
        ),
        buildApaParagraphXml(
          'İkinci paragrafta da Calibri 14 punto yer alır ve yalnız font ailesi düzeltildiğinde Times New Roman 14 punto olmalıdır.',
          'Calibri',
          14
        ),
      ].join('\n'),
      'Calibri',
      14
    );

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      fontSizePairs: [{ fontFamily: 'Times New Roman', sizePt: 12 }],
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
    });
    assert.ok(rules);

    const origParsed = await parseDocxFile(doc);
    assert.equal(origParsed.fileInfo.detectedFontFamily, 'Calibri');
    assert.equal(origParsed.fileInfo.detectedFontSizePt, 14);

    const targetKeys = resolveFixTargetKeysForIssue('font_family_error', rules, origParsed.fileInfo);
    assert.deepEqual(targetKeys, ['body_font_family']);

    const scopedRules = buildScopedRulesForFixKeys(rules, targetKeys, origParsed.fileInfo);
    assert.ok(scopedRules);
    assert.equal(scopedRules.typography.body_text.size_pt.exact, null);

    const fixed = await autoFixDocxWithRules(doc, scopedRules, 'font-only.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const fixedReport = runDocumentAuditEngine(fixedParsed, rules);

    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 14);
    assert.ok(fixedReport.issues.some((i) => i.id === 'font_family_ok' && i.severity === 'success'));
    assert.ok(fixedReport.issues.some((i) => i.id === 'font_size_error' && i.severity === 'critical'));
  });
});

describe('Bölüm 2: Sıra Bağımsız Geri Alma (Out-of-Order Independent Undo)', () => {
  it('#1 (margin_left), #2 (body_line_spacing), #3 (table_vertical_borders) uygulanıp yalnız #1 geri alındığında #2 ve #3 korunur', async () => {
    const originalDoc = buildMultiViolationDocx();
    const rules = buildMultiViolationRules();
    const origParsed = await parseDocxFile(originalDoc);

    // Cumulative application: #1 -> #1+#2 -> #1+#2+#3
    const step3Keys: FixTargetKey[] = ['margin_left', 'body_line_spacing', 'table_vertical_borders'];
    const scopedAll3 = buildScopedRulesForFixKeys(rules, step3Keys, origParsed.fileInfo);
    assert.ok(scopedAll3);

    const fixed3 = await autoFixDocxWithRules(originalDoc, scopedAll3, 'step3.docx');
    const parsed3 = await parseDocxFile(await fixed3.fixedBlob.arrayBuffer());
    const report3 = runDocumentAuditEngine(parsed3, rules);

    assert.ok(report3.issues.some((i) => i.id === 'margin_left_ok' && i.severity === 'success'));
    assert.ok(report3.issues.some((i) => i.id === 'line_spacing_ok' && i.severity === 'success'));
    assert.ok(report3.issues.some((i) => i.id === 'table_vertical_borders_ok' && i.severity === 'success'));
    // Unselected violations still untouched
    assert.ok(report3.issues.some((i) => i.id === 'font_family_error' && i.severity === 'critical'));
    assert.ok(report3.issues.some((i) => i.id === 'heading_l1_alignment_error' && i.severity !== 'success'));

    // Now remove ONLY #1 (margin_left) out-of-order and re-project from originalDoc
    const afterUndo1Keys = step3Keys.filter((k) => k !== 'margin_left');
    assert.deepEqual(afterUndo1Keys, ['body_line_spacing', 'table_vertical_borders']);

    const scopedAfterUndo1 = buildScopedRulesForFixKeys(rules, afterUndo1Keys, origParsed.fileInfo);
    assert.ok(scopedAfterUndo1);

    const reprojected = await autoFixDocxWithRules(originalDoc, scopedAfterUndo1, 'undo-margin-left.docx');
    const parsedReprojected = await parseDocxFile(await reprojected.fixedBlob.arrayBuffer());
    const reportReprojected = runDocumentAuditEngine(parsedReprojected, rules);

    // #1 reverted to exact original violation (~15 mm)
    assert.ok(reportReprojected.issues.some((i) => i.id === 'margin_left_error' && i.severity === 'critical'));
    assert.ok(
      Math.abs(parsedReprojected.fileInfo.detectedMarginsMm!.left - origParsed.fileInfo.detectedMarginsMm!.left) <= 0.1,
      `Expected left margin to revert to ${origParsed.fileInfo.detectedMarginsMm!.left} mm, got ${parsedReprojected.fileInfo.detectedMarginsMm!.left}`
    );

    // #2 and #3 remain fixed!
    assert.ok(reportReprojected.issues.some((i) => i.id === 'line_spacing_ok' && i.severity === 'success'));
    assert.ok(reportReprojected.issues.some((i) => i.id === 'table_vertical_borders_ok' && i.severity === 'success'));
    assert.equal(parsedReprojected.fileInfo.detectedLineSpacing, 1.5);
    assert.equal(parsedReprojected.fileInfo.tables?.hasVerticalBorders, false);
  });
});

describe('Bölüm 3: "Tümünü Düzelt" Sonrası Tekil Kural Geri Alma', () => {
  it('collectAllFixableKeys tam onarım yapar; yalnız heading_l1_alignment çıkarıldığında sadece H1 hizalaması geri döner', async () => {
    const originalDoc = buildMultiViolationDocx();
    const rules = buildMultiViolationRules();
    const origParsed = await parseDocxFile(originalDoc);
    const origReport = runDocumentAuditEngine(origParsed, rules);

    const allFixableKeys = collectAllFixableKeys(origReport, origParsed.fileInfo, rules);
    assert.ok(allFixableKeys.includes('margin_left'));
    assert.ok(allFixableKeys.includes('body_font_family'));
    assert.ok(allFixableKeys.includes('body_line_spacing'));
    assert.ok(allFixableKeys.includes('heading_l1_alignment'));
    assert.ok(allFixableKeys.includes('table_vertical_borders'));

    // Full fix via collected keys yields 0 critical and 0 warning violations
    const fullScoped = buildScopedRulesForFixKeys(rules, allFixableKeys, origParsed.fileInfo);
    assert.ok(fullScoped);
    const fullFixed = await autoFixDocxWithRules(originalDoc, fullScoped, 'full-fix.docx');
    const fullParsed = await parseDocxFile(await fullFixed.fixedBlob.arrayBuffer());
    const fullReport = runDocumentAuditEngine(fullParsed, rules);

    assert.equal(
      fullReport.summaryStats.critical,
      0,
      `Expected 0 critical issues after Fix All, got: ${JSON.stringify(fullReport.issues.filter((i) => i.severity === 'critical'))}`
    );
    assert.equal(
      fullReport.summaryStats.warning,
      0,
      `Expected 0 warning issues after Fix All, got: ${JSON.stringify(fullReport.issues.filter((i) => i.severity === 'warning'))}`
    );

    // Undo ONLY heading_l1_alignment
    const withoutH1Align = allFixableKeys.filter((k) => k !== 'heading_l1_alignment');
    const scopedWithoutH1Align = buildScopedRulesForFixKeys(rules, withoutH1Align, origParsed.fileInfo);
    assert.ok(scopedWithoutH1Align);

    const partialFixed = await autoFixDocxWithRules(originalDoc, scopedWithoutH1Align, 'undo-h1-align.docx');
    const partialParsed = await parseDocxFile(await partialFixed.fixedBlob.arrayBuffer());
    const partialReport = runDocumentAuditEngine(partialParsed, rules);

    const nonSuccessIssues = partialReport.issues.filter((i) => i.severity !== 'success');
    assert.equal(
      nonSuccessIssues.length,
      1,
      `Expected ONLY heading_l1_alignment_error to revert, got: ${JSON.stringify(nonSuccessIssues)}`
    );
    assert.equal(nonSuccessIssues[0].id, 'heading_l1_alignment_error');
    assert.equal(partialParsed.fileInfo.headings?.[0]?.alignment, 'left');

    // Every other audited rule stays success
    assert.ok(partialReport.issues.some((i) => i.id === 'margin_left_ok' && i.severity === 'success'));
    assert.ok(partialReport.issues.some((i) => i.id === 'font_family_ok' && i.severity === 'success'));
    assert.ok(partialReport.issues.some((i) => i.id === 'line_spacing_ok' && i.severity === 'success'));
    assert.ok(partialReport.issues.some((i) => i.id === 'table_vertical_borders_ok' && i.severity === 'success'));
  });
});

describe('Bölüm 4: Otomatik Düzeltilemeyen Maddeler, Kanonik Eşleme ve Boş Küme Koruması', () => {
  it('canAutoFixIssue metin yazarlığı gerektiren veya eksik öğeli maddelerde false döner; buildScopedRulesForFixKeys boş kümede null döner', () => {
    const richForm: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      marginLeftMm: 25,
      minWords: 500,
      maxWords: 5000,
      footnoteFontSizePt: 10,
      blockQuoteFontSizePt: 11,
      visualsEnabled: true,
      tableCaptionPosition: 'above',
      figureCaptionPosition: 'below',
      headingsEnabled: true,
      headings: {
        ...EMPTY_MANUAL_RULE_FORM.headings,
        level_1: { ...EMPTY_MANUAL_RULE_FORM.headings.level_1, bold: true },
      },
    };
    const rules = compileManualRules(richForm);
    assert.ok(rules);

    const fileInfoMissingCaptions: DocumentAnalysisState['fileInfo'] = {
      name: 'missing-captions.docx',
      tables: {
        count: 2,
        hasVerticalBorders: false,
        captionPosition: 'none',
        captionPositionCounts: { above: 0, below: 0, missing: 2 },
      },
      figures: {
        count: 1,
        captionPosition: 'none',
        captionPositionCounts: { above: 0, below: 0, missing: 1 },
      },
    };

    const nonFixableIds = [
      'total_words_range_diff',
      'heading_l1_missing_warn',
      'heading_l2_info',
      'heading_l3_info',
      'heading_l4_info',
      'table_caption_missing_warn',
      'figure_caption_missing_warn',
      'footnote_none_info',
      'blockquote_none_info',
    ];

    for (const id of nonFixableIds) {
      assert.equal(
        getCanonicalSlotKeyForIssue(id),
        null,
        `getCanonicalSlotKeyForIssue(${id}) should be null`
      );
      assert.equal(
        canAutoFixIssue(makeDummyIssue(id, 'warning'), fileInfoMissingCaptions, rules),
        false,
        `canAutoFixIssue(${id}) should be false`
      );
    }

    // Caption position errors with 0 misplaced existing captions (ONLY missing captions) must NOT be auto-fixable
    assert.equal(
      canAutoFixIssue(makeDummyIssue('table_caption_pos_error', 'warning'), fileInfoMissingCaptions, rules),
      false,
      'table_caption_pos_error with wrongAbove + wrongBelow === 0 must return false'
    );
    assert.equal(
      canAutoFixIssue(makeDummyIssue('fig_caption_pos_error', 'warning'), fileInfoMissingCaptions, rules),
      false,
      'fig_caption_pos_error with wrongAbove + wrongBelow === 0 must return false'
    );

    // When an actual misplaced caption exists, canAutoFixIssue MUST return true
    const fileInfoMisplacedCaption: DocumentAnalysisState['fileInfo'] = {
      name: 'misplaced-caption.docx',
      tables: {
        count: 1,
        hasVerticalBorders: false,
        captionPosition: 'below',
        captionPositionCounts: { above: 0, below: 1, missing: 0 },
      },
    };
    assert.equal(
      canAutoFixIssue(makeDummyIssue('table_caption_pos_error', 'warning'), fileInfoMisplacedCaption, rules),
      true
    );

    // Already-compliant success issues are never auto-fixable
    assert.equal(
      canAutoFixIssue(makeDummyIssue('margin_left_ok', 'success'), fileInfoMisplacedCaption, rules),
      false
    );

    // Violation & success IDs share identical canonical slot keys
    assert.equal(getCanonicalSlotKeyForIssue('margin_left_error'), 'margin_left');
    assert.equal(getCanonicalSlotKeyForIssue('margin_left_ok'), 'margin_left');
    assert.equal(getCanonicalSlotKeyForIssue('heading_l2_italic_error'), 'heading_l2_italic');
    assert.equal(getCanonicalSlotKeyForIssue('heading_l2_italic_ok'), 'heading_l2_italic');

    // Empty activeKeys returns null
    assert.equal(buildScopedRulesForFixKeys(rules, [], fileInfoMisplacedCaption), null);
  });
});

describe('Bölüm 5: APA 7 Eşleşik Font–Punto Tekil Düzeltme ve Geri Alma', () => {
  it('Calibri 12 pt belgede yalnız font_size_error düzeltildiğinde yazı tipini değiştirmeden Calibri 11 pt yapar', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const calibri12Doc = buildApaShellDocx(
      [
        buildApaParagraphXml(
          'Bu paragraf APA 7 izinli fontu olan Calibri ile yazılmış ancak yanlışlıkla 12 punto ayarlanmıştır.',
          'Calibri',
          12
        ),
        buildApaParagraphXml(
          'İkinci paragrafta da Calibri 12 punto kullanıldığından yalnız punto düzeltmesi 11 puntoya indirmelidir.',
          'Calibri',
          12
        ),
      ].join('\n'),
      'Calibri',
      11
    );

    const origParsed = await parseDocxFile(calibri12Doc);
    const origReport = runDocumentAuditEngine(origParsed, apaRules);

    assert.ok(origReport.issues.some((i) => i.id === 'font_size_error' && i.severity === 'critical'));
    assert.ok(origReport.issues.some((i) => i.id === 'font_family_ok' && i.severity === 'success'));

    const keys = resolveFixTargetKeysForIssue('font_size_error', apaRules, origParsed.fileInfo);
    assert.deepEqual(keys, ['body_font_size']);

    const scopedRules = buildScopedRulesForFixKeys(apaRules, keys, origParsed.fileInfo);
    assert.ok(scopedRules);
    assert.equal(scopedRules.typography.allowed_font_families, null);
    assert.equal(scopedRules.typography.font_size_pairs, null);
    assert.equal(scopedRules.typography.body_text.size_pt.exact, 11);

    const fixed = await autoFixDocxWithRules(calibri12Doc, scopedRules, 'apa-calibri-size-only.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const fixedReport = runDocumentAuditEngine(fixedParsed, apaRules);

    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Calibri');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 11);
    const typoProblems = fixedReport.issues.filter(
      (i) => i.category === 'typography' && (i.severity === 'critical' || i.severity === 'warning')
    );
    assert.equal(typoProblems.length, 0, `Unexpected typography issues: ${JSON.stringify(typoProblems)}`);
  });

  it('Verdana 14 pt belgede font_family_error [body_font_family, body_font_size] olarak çözümlenir, Times New Roman 12 pt üretir ve geri alma temiz çalışır', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const verdana14Doc = buildApaShellDocx(
      [
        buildApaParagraphXml(
          'Bu belge tamamen izin dışı olan Verdana 14 punto ile yazılmıştır ve tek kartla birleşik düzeltme gerektirir.',
          'Verdana',
          14
        ),
        buildApaParagraphXml(
          'İkinci paragraf da Verdana 14 punto içerdiğinden APA 7 ilk çifti olan Times New Roman 12 puntoya dönmelidir.',
          'Verdana',
          14
        ),
      ].join('\n'),
      'Verdana',
      14
    );

    const origParsed = await parseDocxFile(verdana14Doc);
    const origReport = runDocumentAuditEngine(origParsed, apaRules);

    assert.ok(origReport.issues.some((i) => i.id === 'font_family_error' && i.severity === 'critical'));

    // Both violation ID and resulting success ID resolve to the paired keys
    const errorKeys = resolveFixTargetKeysForIssue('font_family_error', apaRules, origParsed.fileInfo);
    const okKeys = resolveFixTargetKeysForIssue('font_family_ok', apaRules, origParsed.fileInfo);
    assert.deepEqual(errorKeys, ['body_font_family', 'body_font_size']);
    assert.deepEqual(okKeys, ['body_font_family', 'body_font_size']);

    const scopedRules = buildScopedRulesForFixKeys(apaRules, errorKeys, origParsed.fileInfo);
    assert.ok(scopedRules);

    const fixed = await autoFixDocxWithRules(verdana14Doc, scopedRules, 'apa-verdana-paired.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const fixedReport = runDocumentAuditEngine(fixedParsed, apaRules);

    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 12);
    const typoProblems = fixedReport.issues.filter(
      (i) => i.category === 'typography' && (i.severity === 'critical' || i.severity === 'warning')
    );
    assert.equal(typoProblems.length, 0, `Unexpected typography issues: ${JSON.stringify(typoProblems)}`);

    // Undoing the paired keys leaves an empty set -> reverts cleanly to original Verdana 14 pt
    const remainingKeys = errorKeys.filter((k) => !okKeys.includes(k));
    assert.deepEqual(remainingKeys, []);
    assert.equal(buildScopedRulesForFixKeys(apaRules, remainingKeys, origParsed.fileInfo), null);
  });
});

describe('Bölüm 6: useDocumentStore Tekil Düzeltme ve Bağımsız Geri Alma Entegrasyonu', () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    const storeMap = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        getItem: (key: string) => storeMap.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storeMap.set(key, String(value));
        },
        removeItem: (key: string) => {
          storeMap.delete(key);
        },
        clear: () => {
          storeMap.clear();
        },
      },
    });
  });

  afterEach(() => {
    useDocumentStore.getState().resetDocument();
    useDocumentStore.getState().resetRuleForm();
    if (originalLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        writable: true,
        value: originalLocalStorage,
      });
    }
  });

  it('handleFixSingleIssue, handleUndoSingleIssue (ara ve son geri alma) ve handleUndoAllFixes durum geçişlerini eksiksiz yönetir', async () => {
    const originalDoc = buildMultiViolationDocx();
    const rules = buildMultiViolationRules();
    const origParsed = await parseDocxFile(originalDoc);

    const docxBlob = new Blob([originalDoc], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Seed store with parsed original document
    const store = useDocumentStore.getState();
    store.resetDocument();
    store.setFileName('store-integration.docx');
    store.setDocxSource(docxBlob);
    store.setDocumentText(origParsed.text);
    store.setFileDetails(origParsed.fileInfo);

    // 1. Fix ONLY margin_left_error
    await useDocumentStore.getState().handleFixSingleIssue('margin_left_error', rules);
    let state = useDocumentStore.getState();
    assert.deepEqual(state.appliedFixKeys, ['margin_left']);
    assert.equal(state.activeDocVersion, 'fixed');
    assert.equal(state.pendingFixTarget, null);
    assert.equal(state.isFixing, false);
    assert.ok(state.fixedDocxBlob);
    assert.ok(state.fixedFileDetails);
    assert.ok(Math.abs(state.fixedFileDetails.detectedMarginsMm!.left - 30) <= 0.5);
    assert.equal(state.fixedFileDetails.detectedLineSpacing, 1);

    // 2. Fix line_spacing_error cumulatively
    await useDocumentStore.getState().handleFixSingleIssue('line_spacing_error', rules);
    state = useDocumentStore.getState();
    assert.deepEqual(state.appliedFixKeys, ['margin_left', 'body_line_spacing']);
    assert.ok(state.fixedFileDetails);
    assert.ok(Math.abs(state.fixedFileDetails.detectedMarginsMm!.left - 30) <= 0.5);
    assert.equal(state.fixedFileDetails.detectedLineSpacing, 1.5);

    // 3. Undo ONLY margin_left out-of-order (via success ID margin_left_ok)
    await useDocumentStore.getState().handleUndoSingleIssue('margin_left_ok', rules);
    state = useDocumentStore.getState();
    assert.deepEqual(state.appliedFixKeys, ['body_line_spacing']);
    assert.equal(state.activeDocVersion, 'fixed');
    assert.ok(state.fixedFileDetails);
    assert.ok(Math.abs(state.fixedFileDetails.detectedMarginsMm!.left - 15) <= 0.5);
    assert.equal(state.fixedFileDetails.detectedLineSpacing, 1.5);

    // 4. Undo the last remaining fix (line_spacing_ok) -> instant zero-worker reset to original
    await useDocumentStore.getState().handleUndoSingleIssue('line_spacing_ok', rules);
    state = useDocumentStore.getState();
    assert.deepEqual(state.appliedFixKeys, []);
    assert.equal(state.fixedDocxBlob, null);
    assert.equal(state.fixedFileDetails, null);
    assert.equal(state.activeDocVersion, 'original');

    // 5. Fix All -> populates all fixable keys, then undo single heading rule, then undo all
    await useDocumentStore.getState().handleAutoFix(rules);
    state = useDocumentStore.getState();
    assert.ok(state.appliedFixKeys.includes('margin_left'));
    assert.ok(state.appliedFixKeys.includes('heading_l1_alignment'));
    assert.equal(state.activeDocVersion, 'fixed');
    assert.equal(state.fixedFileDetails?.headings?.[0]?.alignment, 'center');

    await useDocumentStore.getState().handleUndoSingleIssue('heading_l1_alignment_ok', rules);
    state = useDocumentStore.getState();
    assert.ok(!state.appliedFixKeys.includes('heading_l1_alignment'));
    assert.ok(state.appliedFixKeys.includes('margin_left'));
    assert.equal(state.fixedFileDetails?.headings?.[0]?.alignment, 'left');
    assert.ok(Math.abs(state.fixedFileDetails!.detectedMarginsMm!.left - 30) <= 0.5);

    // 6. handleUndoAllFixes resets everything immediately
    useDocumentStore.getState().handleUndoAllFixes();
    state = useDocumentStore.getState();
    assert.deepEqual(state.appliedFixKeys, []);
    assert.equal(state.fixedDocxBlob, null);
    assert.equal(state.fixedFileDetails, null);
    assert.equal(state.activeDocVersion, 'original');
  });
});
