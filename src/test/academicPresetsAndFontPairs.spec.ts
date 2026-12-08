import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile } from '../core/parser/openXmlParser';
import {
  compileManualRules,
  countActiveRules,
  normalizeFontSizePairsFromForm,
  syncTypographyFieldsFromPairs,
} from '../core/rules/ruleCompiler';
import { runDocumentAuditEngine } from '../core/auditor';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import { migratePersistedRuleForm } from '../store/useDocumentStore';
import {
  ACADEMIC_PRESETS,
  buildAcademicPresetForm,
  detectMatchingAcademicPreset,
} from '../features/rules/presets/academicPresets';
import { EMPTY_MANUAL_RULE_FORM } from '../types/document';

function buildParagraphXml(
  text: string,
  font: string,
  sizePt: number,
  options?: {
    lineTwip?: number;
    jc?: 'left' | 'both' | 'center' | 'right';
    firstLineTwip?: number;
    spaceBeforeTwip?: number;
    spaceAfterTwip?: number;
  }
): string {
  const halfPts = Math.round(sizePt * 2);
  const line = options?.lineTwip ?? 480; // 2.0 double spacing
  const jc = options?.jc ?? 'left';
  const firstLine = options?.firstLineTwip ?? 720; // 1.27 cm = 0.5 in
  const before = options?.spaceBeforeTwip ?? 0;
  const after = options?.spaceAfterTwip ?? 0;
  return `<w:p>
    <w:pPr>
      <w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>
      <w:ind w:firstLine="${firstLine}"/>
      <w:jc w:val="${jc}"/>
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

function buildApaCompliantShellDoc(bodyParagraphsXml: string, headingFont = 'Calibri', headingSizePt = 11): Uint8Array {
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
              <w:t>Araştırmanın Amacı ve Kapsamı</w:t>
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

describe('Bölüm 1: APA 7 Font–Punto Eşleştirme & Belge İçi Tutarlılık Motoru', () => {
  it('APA 7 şablonu resmi 6 font-punto çiftini derler ve tek sabit gövde puntosu dayatmaz', () => {
    const apaA4 = buildAcademicPresetForm('apa7', 'A4');
    assert.equal(apaA4.paperSize, 'A4');
    assert.equal(apaA4.orientation, 'portrait');
    assert.equal(apaA4.marginTopMm, 25.4);
    assert.equal(apaA4.marginBottomMm, 25.4);
    assert.equal(apaA4.marginLeftMm, 25.4);
    assert.equal(apaA4.marginRightMm, 25.4);
    assert.equal(apaA4.marginHeaderMm, 12.7);
    assert.equal(apaA4.marginFooterMm, 12.7);
    assert.equal(apaA4.marginGutterMm, 0);
    assert.equal(apaA4.protectFirstPage, true);
    assert.equal(apaA4.lineSpacing, 2);
    assert.equal(apaA4.firstLineIndentCm, 1.27);
    assert.equal(apaA4.alignment, 'left');
    assert.equal(apaA4.figureCaptionPosition, 'above');
    assert.equal(apaA4.tableCaptionPosition, 'above');
    assert.equal(apaA4.pageNumberingEnabled, true);
    assert.equal(apaA4.pageNumberPosition, 'top_right');
    assert.equal(apaA4.pageNumberStyle, 'arabic');
    assert.equal(apaA4.hideFirstPageNumber, false);
    assert.equal(apaA4.fontSizePt, '');
    assert.deepEqual(apaA4.fontSizePairs, [
      { fontFamily: 'Times New Roman', sizePt: 12 },
      { fontFamily: 'Calibri', sizePt: 11 },
      { fontFamily: 'Arial', sizePt: 11 },
      { fontFamily: 'Georgia', sizePt: 11 },
      { fontFamily: 'Lucida Sans Unicode', sizePt: 10 },
      { fontFamily: 'Computer Modern', sizePt: 10 },
    ]);

    const compiled = compileManualRules(apaA4);
    assert.ok(compiled);
    assert.equal(compiled.typography.font_size_pairs?.length, 6);
    assert.equal(compiled.typography.body_text.size_pt.exact, null);
    assert.deepEqual(compiled.typography.allowed_font_families, [
      'Times New Roman',
      'Calibri',
      'Arial',
      'Georgia',
      'Lucida Sans Unicode',
      'Computer Modern',
    ]);
    assert.deepEqual(detectMatchingAcademicPreset(apaA4), {
      presetId: 'apa7',
      paperStandard: 'A4',
    });
  });

  it('Tamamı Calibri 11 pt olan belge APA 7 tipografi denetimini 0 kritik ve 0 uyarı ile geçer', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const doc = buildApaCompliantShellDoc(
      [
        buildParagraphXml(
          'Bu birinci gövde paragrafı APA 7 standartlarına tam uyumlu olacak şekilde Calibri 11 punto ile hazırlanmıştır.',
          'Calibri',
          11
        ),
        buildParagraphXml(
          'İkinci gövde paragrafı da aynı biçimlendirme standardını koruyarak belge genelinde tek bir eşleşme kullanır.',
          'Calibri',
          11
        ),
      ].join('\n')
    );

    const parsed = await parseDocxFile(doc);
    assert.equal(parsed.fileInfo.detectedFontFamily, 'Calibri');
    assert.equal(parsed.fileInfo.detectedFontSizePt, 11);
    assert.equal(parsed.fileInfo.typographyConsistency?.allBody.fontSizePairs?.[0]?.fontFamily, 'Calibri');
    assert.equal(parsed.fileInfo.typographyConsistency?.allBody.fontSizePairs?.[0]?.sizePt, 11);

    const report = runDocumentAuditEngine(parsed, apaRules);
    const typoProblems = report.issues.filter(
      (i) => i.category === 'typography' && (i.severity === 'critical' || i.severity === 'warning')
    );
    assert.equal(typoProblems.length, 0, `Beklenmeyen tipografi sorunları: ${JSON.stringify(typoProblems)}`);
    assert.ok(report.issues.some((i) => i.id === 'font_family_ok' && i.severity === 'success'));
    assert.ok(report.issues.some((i) => i.id === 'font_size_ok' && i.severity === 'success'));
  });

  it('Tamamı Times New Roman 12 pt olan belge APA 7 tipografi denetimini 0 kritik ve 0 uyarı ile geçer', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const doc = buildApaCompliantShellDoc(
      [
        buildParagraphXml(
          'Bu akademik paragraf Times New Roman 12 punto kullanılarak APA 7 yedinci baskı ilkelerine göre yazılmıştır.',
          'Times New Roman',
          12
        ),
        buildParagraphXml(
          'Devam eden paragrafta da aynı yazı tipi ve punto eşleşmesi tutarlı bir biçimde sürdürülmektedir.',
          'Times New Roman',
          12
        ),
      ].join('\n'),
      'Times New Roman',
      12
    );

    const parsed = await parseDocxFile(doc);
    const report = runDocumentAuditEngine(parsed, apaRules);
    const typoProblems = report.issues.filter(
      (i) => i.category === 'typography' && (i.severity === 'critical' || i.severity === 'warning')
    );
    assert.equal(typoProblems.length, 0, `Beklenmeyen tipografi sorunları: ${JSON.stringify(typoProblems)}`);
    assert.ok(report.issues.some((i) => i.id === 'font_family_ok' && i.severity === 'success'));
    assert.ok(report.issues.some((i) => i.id === 'font_size_ok' && i.severity === 'success'));
  });

  it('Calibri 12 pt (yanlış punto eşleşmesi!) kritik font_size_error üretir ve AutoFix bunu Calibri 11 pt olarak onarır', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const doc = buildApaCompliantShellDoc(
      [
        buildParagraphXml(
          'Bu paragraf Calibri yazı tipini kullanmasına rağmen yanlışlıkla 12 punto olarak biçimlendirilmiştir.',
          'Calibri',
          12
        ),
        buildParagraphXml(
          'İkinci paragrafta da Calibri 12 punto hatası devam etmektedir ve 11 puntoya düzeltilmelidir.',
          'Calibri',
          12
        ),
      ].join('\n')
    );

    const initialParsed = await parseDocxFile(doc);
    const initialReport = runDocumentAuditEngine(initialParsed, apaRules);
    const sizeErr = initialReport.issues.find((i) => i.id === 'font_size_error');
    assert.ok(sizeErr, 'Calibri 12 pt için font_size_error bekleniyordu');
    assert.equal(sizeErr.severity, 'critical');
    assert.ok(sizeErr.ruleExpected.includes('11 pt'));

    const fixed = await autoFixDocxWithRules(doc, apaRules, 'apa-calibri-12.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Calibri');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 11);

    const finalReport = runDocumentAuditEngine(fixedParsed, apaRules);
    assert.equal(
      finalReport.summaryStats.critical,
      0,
      `Kalan kritik hatalar: ${JSON.stringify(finalReport.issues.filter((i) => i.severity === 'critical'))}`
    );
    assert.equal(
      finalReport.summaryStats.warning,
      0,
      `Kalan uyarılar: ${JSON.stringify(finalReport.issues.filter((i) => i.severity === 'warning'))}`
    );
  });

  it('Karışık geçerli çiftli belge (Calibri 11 pt çoğunluk + Times New Roman 12 pt azınlık) tutarlılık uyarısı verir ve AutoFix tamamını Calibri 11 pt yapar', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const doc = buildApaCompliantShellDoc(
      [
        buildParagraphXml(
          'Birinci uzun gövde paragrafı Calibri 11 punto ile yazılmıştır ve belgedeki baskın geçerli eşleşmeyi temsil eder.',
          'Calibri',
          11
        ),
        buildParagraphXml(
          'İkinci uzun gövde paragrafı da yine Calibri 11 punto ile devam ederek açık bir karakter ağırlığı çoğunluğu oluşturur.',
          'Calibri',
          11
        ),
        buildParagraphXml(
          'Üçüncü uzun gövde paragrafı Calibri 11 punto standardında yazılarak baskın çiftin kesinleşmesini sağlar.',
          'Calibri',
          11
        ),
        buildParagraphXml(
          'Bu tek aykırı paragraf ise başka bir geçerli APA çifti olan Times New Roman 12 punto ile karıştırılmıştır.',
          'Times New Roman',
          12
        ),
      ].join('\n')
    );

    const initialParsed = await parseDocxFile(doc);
    const initialReport = runDocumentAuditEngine(initialParsed, apaRules);

    const fontOutlier = initialReport.issues.find((i) => i.id === 'font_family_outlier_error');
    const sizeOutlier = initialReport.issues.find((i) => i.id === 'font_size_outlier_error');
    assert.ok(fontOutlier, 'Karışık belge için font_family_outlier_error bekleniyordu');
    assert.equal(fontOutlier.severity, 'warning');
    assert.ok(sizeOutlier, 'Karışık belge için font_size_outlier_error bekleniyordu');
    assert.equal(sizeOutlier.severity, 'warning');

    const fixed = await autoFixDocxWithRules(doc, apaRules, 'apa-mixed.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Calibri');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 11);
    assert.equal(fixedParsed.fileInfo.typographyConsistency?.allBody.fontSizePairs?.length, 1);

    const finalReport = runDocumentAuditEngine(fixedParsed, apaRules);
    assert.equal(
      finalReport.summaryStats.critical,
      0,
      `Kalan kritik hatalar: ${JSON.stringify(finalReport.issues.filter((i) => i.severity === 'critical'))}`
    );
    assert.equal(
      finalReport.summaryStats.warning,
      0,
      `Kalan uyarılar: ${JSON.stringify(finalReport.issues.filter((i) => i.severity === 'warning'))}`
    );
  });

  it('İzin dışı font belgesi (Verdana 14 pt) font_family_error üretir ve AutoFix ilk çift olan Times New Roman 12 pt olarak onarır', async () => {
    const apaRules = compileManualRules(buildAcademicPresetForm('apa7', 'A4'));
    assert.ok(apaRules);

    const doc = buildApaCompliantShellDoc(
      [
        buildParagraphXml(
          'Bu belge tamamen izin dışı olan Verdana 14 punto yazı tipi ile yazılmıştır ve otomatik olarak ilk çifte çevrilmelidir.',
          'Verdana',
          14
        ),
        buildParagraphXml(
          'İkinci paragraf da aynı şekilde Verdana 14 punto içerir ve hiçbir geçerli APA fontu barındırmaz.',
          'Verdana',
          14
        ),
      ].join('\n'),
      'Verdana',
      14
    );

    const initialParsed = await parseDocxFile(doc);
    const initialReport = runDocumentAuditEngine(initialParsed, apaRules);
    const familyErr = initialReport.issues.find((i) => i.id === 'font_family_error');
    assert.ok(familyErr, 'Verdana 14 pt için font_family_error bekleniyordu');
    assert.equal(familyErr.severity, 'critical');

    const fixed = await autoFixDocxWithRules(doc, apaRules, 'apa-verdana.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 12);

    const finalReport = runDocumentAuditEngine(fixedParsed, apaRules);
    assert.equal(
      finalReport.summaryStats.critical,
      0,
      `Kalan kritik hatalar: ${JSON.stringify(finalReport.issues.filter((i) => i.severity === 'critical'))}`
    );
    assert.equal(
      finalReport.summaryStats.warning,
      0,
      `Kalan uyarılar: ${JSON.stringify(finalReport.issues.filter((i) => i.severity === 'warning'))}`
    );
  });
});

describe('Bölüm 2: IEEE (A4 vs Letter) Resmi Şablonu & Tam Döngü Onarım', () => {
  it('IEEE A4 ve Letter şablonları resmi kenar boşluğu ve tipografi kurallarını tam olarak üretir', () => {
    const ieeeA4 = buildAcademicPresetForm('ieee', 'A4');
    assert.equal(ieeeA4.paperSize, 'A4');
    assert.equal(ieeeA4.marginTopMm, 19);
    assert.equal(ieeeA4.marginBottomMm, 43);
    assert.equal(ieeeA4.marginLeftMm, 14.3);
    assert.equal(ieeeA4.marginRightMm, 14.3);
    assert.equal(ieeeA4.marginGutterMm, 0);
    assert.equal(ieeeA4.protectFirstPage, false);
    assert.equal(ieeeA4.pageNumberingEnabled, false);
    assert.deepEqual(ieeeA4.fontSizePairs, [{ fontFamily: 'Times New Roman', sizePt: 10 }]);
    assert.deepEqual(ieeeA4.allowedFonts, ['Times New Roman']);
    assert.equal(ieeeA4.fontSizePt, 10);
    assert.equal(ieeeA4.lineSpacing, 1);
    assert.equal(ieeeA4.firstLineIndentCm, 0.42);
    assert.equal(ieeeA4.alignment, 'justified');
    assert.equal(ieeeA4.footnoteFontSizePt, 8);
    assert.equal(ieeeA4.footnoteLineSpacing, 1);
    assert.equal(ieeeA4.headings.level_1.sizePt, 10);
    assert.equal(ieeeA4.headings.level_1.bold, false);
    assert.equal(ieeeA4.headings.level_1.italic, false);
    assert.equal(ieeeA4.headings.level_1.alignment, 'center');
    assert.equal(ieeeA4.headings.level_1.caseType, 'uppercase');
    assert.equal(ieeeA4.headings.level_2.sizePt, 10);
    assert.equal(ieeeA4.headings.level_2.bold, false);
    assert.equal(ieeeA4.headings.level_2.italic, true);
    assert.equal(ieeeA4.headings.level_2.alignment, 'left');
    assert.equal(ieeeA4.headings.level_2.caseType, 'title_case');
    assert.equal(ieeeA4.tableFontSizePt, 8);
    assert.equal(ieeeA4.tableCaptionPosition, 'above');
    assert.equal(ieeeA4.tableCaptionFontSizePt, 8);
    assert.equal(ieeeA4.figureCaptionPosition, 'below');
    assert.equal(ieeeA4.figureCaptionFontSizePt, 8);
    assert.equal(ieeeA4.blockQuoteFontSizePt, 9);
    assert.equal(ieeeA4.blockQuoteLineSpacing, 1);
    assert.equal(ieeeA4.blockQuoteLeftIndentCm, 0.5);

    const ieeeLetter = buildAcademicPresetForm('ieee', 'Letter');
    assert.equal(ieeeLetter.paperSize, 'Letter');
    assert.equal(ieeeLetter.marginTopMm, 19.05);
    assert.equal(ieeeLetter.marginBottomMm, 25.4);
    assert.equal(ieeeLetter.marginLeftMm, 15.9);
    assert.equal(ieeeLetter.marginRightMm, 15.9);

    assert.deepEqual(detectMatchingAcademicPreset(ieeeA4), {
      presetId: 'ieee',
      paperStandard: 'A4',
    });
    assert.deepEqual(detectMatchingAcademicPreset(ieeeLetter), {
      presetId: 'ieee',
      paperStandard: 'Letter',
    });
    assert.equal(ACADEMIC_PRESETS.length, 3);
  });

  it('Uyumsuz IEEE taslak belgesini A4 ve Letter kurallarıyla onarıp 0 kritik ve 0 uyarı ile doğrular', async () => {
    const buildMessyIeeeDoc = () =>
      createInMemoryDocx({
        documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
          <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
            <w:body>
              <w:p>
                <w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="left"/></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:b/><w:sz w:val="28"/></w:rPr><w:t>1. giriş ve motivasyon</w:t></w:r>
              </w:p>
              <w:p>
                <w:pPr><w:pStyle w:val="Heading2"/><w:jc w:val="center"/></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:b/><w:sz w:val="24"/></w:rPr><w:t>1.1. sistem mimarisi ve tasarımı</w:t></w:r>
              </w:p>
              <w:p>
                <w:pPr>
                  <w:spacing w:before="120" w:after="120" w:line="360" w:lineRule="auto"/>
                  <w:ind w:firstLine="720"/>
                  <w:jc w:val="left"/>
                </w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="24"/></w:rPr><w:t>Bu gövde paragrafı IEEE konferans şablonuna aykırı olarak Calibri 12 punto, 1.5 satır aralığı ve sola hizalı hazırlanmıştır.</w:t></w:r>
              </w:p>
              <w:p>
                <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>Tablo 1: Performans Karşılaştırması</w:t></w:r>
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
                <w:tr><w:tc><w:p><w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>Metrik</w:t></w:r></w:p></w:tc></w:tr>
              </w:tbl>
              <w:p>
                <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>Şekil 1: Sistem Akış Diyagramı</w:t></w:r>
              </w:p>
              <w:p>
                <w:r><w:drawing/></w:r>
              </w:p>
              <w:sectPr>
                <w:pgSz w:w="12240" w:h="15840"/>
                <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:gutter="284"/>
              </w:sectPr>
            </w:body>
          </w:document>`,
        footnotesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
          <w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
            <w:footnote w:id="1">
              <w:p>
                <w:pPr><w:spacing w:line="360" w:lineRule="auto"/></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>IEEE dipnot örneği.</w:t></w:r>
              </w:p>
            </w:footnote>
          </w:footnotes>`,
      });

    for (const paperStandard of ['A4', 'Letter'] as const) {
      const ieeeRules = compileManualRules(buildAcademicPresetForm('ieee', paperStandard));
      assert.ok(ieeeRules);

      const messyDoc = buildMessyIeeeDoc();
      const initialParsed = await parseDocxFile(messyDoc);
      const initialReport = runDocumentAuditEngine(initialParsed, ieeeRules);
      assert.ok(initialReport.summaryStats.critical >= 3);

      const fixed = await autoFixDocxWithRules(messyDoc, ieeeRules, `ieee-${paperStandard}.docx`);
      const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
      const finalReport = runDocumentAuditEngine(fixedParsed, ieeeRules);

      assert.equal(fixedParsed.fileInfo.detectedPaperSize, paperStandard);
      assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Times New Roman');
      assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 10);
      assert.equal(
        finalReport.summaryStats.critical,
        0,
        `IEEE ${paperStandard} kalan kritik hatalar: ${JSON.stringify(
          finalReport.issues.filter((i) => i.severity === 'critical')
        )}`
      );
      assert.equal(
        finalReport.summaryStats.warning,
        0,
        `IEEE ${paperStandard} kalan uyarılar: ${JSON.stringify(
          finalReport.issues.filter((i) => i.severity === 'warning')
        )}`
      );
    }
  });
});

describe('Bölüm 3: MLA 9 (A4 & Letter) Resmi Şablonu & Tam Döngü Onarım', () => {
  it('MLA 9 A4 ve Letter şablonları resmi kural değerlerini doğru oluşturur', () => {
    const mlaA4 = buildAcademicPresetForm('mla9', 'A4');
    assert.equal(mlaA4.paperSize, 'A4');
    assert.equal(mlaA4.protectFirstPage, false);
    assert.equal(mlaA4.marginTopMm, 25.4);
    assert.equal(mlaA4.marginBottomMm, 25.4);
    assert.equal(mlaA4.marginLeftMm, 25.4);
    assert.equal(mlaA4.marginRightMm, 25.4);
    assert.deepEqual(mlaA4.fontSizePairs, [{ fontFamily: 'Times New Roman', sizePt: 12 }]);
    assert.equal(mlaA4.fontSizePt, 12);
    assert.equal(mlaA4.lineSpacing, 2);
    assert.equal(mlaA4.spaceBeforePt, 0);
    assert.equal(mlaA4.spaceAfterPt, 0);
    assert.equal(mlaA4.firstLineIndentCm, 1.27);
    assert.equal(mlaA4.alignment, 'left');
    assert.equal(mlaA4.pageNumberingEnabled, true);
    assert.equal(mlaA4.pageNumberPosition, 'top_right');
    assert.equal(mlaA4.pageNumberStyle, 'arabic');
    assert.equal(mlaA4.hideFirstPageNumber, false);
    assert.equal(mlaA4.tableCaptionPosition, 'above');
    assert.equal(mlaA4.figureCaptionPosition, 'below');
    assert.equal(mlaA4.footnoteLineSpacing, 2);

    const mlaLetter = buildAcademicPresetForm('mla9', 'Letter');
    assert.equal(mlaLetter.paperSize, 'Letter');
    assert.deepEqual(detectMatchingAcademicPreset(mlaA4), {
      presetId: 'mla9',
      paperStandard: 'A4',
    });
    assert.deepEqual(detectMatchingAcademicPreset(mlaLetter), {
      presetId: 'mla9',
      paperStandard: 'Letter',
    });
  });

  it('Uyumsuz MLA 9 taslak belgesini tam döngü (Audit + AutoFix) ile onarıp 0 kritik ve 0 uyarı üretir', async () => {
    const mlaRules = compileManualRules(buildAcademicPresetForm('mla9', 'A4'));
    assert.ok(mlaRules);

    const messyMlaDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="center"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="28"/></w:rPr><w:t>1. edebiyat ve modern anlatı</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading2"/><w:jc w:val="right"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>1.1. tarihsel arka plan</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr>
                <w:spacing w:before="120" w:after="120" w:line="240" w:lineRule="auto"/>
                <w:ind w:firstLine="0"/>
                <w:jc w:val="both"/>
              </w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="20"/></w:rPr><w:t>Bu paragraf MLA 9 kurallarına aykırı olarak Arial 10 punto, tek satır aralığı, girintisiz ve iki yana yaslı hazırlanmıştır.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="20"/></w:rPr><w:t>Tablo 1: Eser Kronolojisi</w:t></w:r>
            </w:p>
            <w:tbl>
              <w:tblPr>
                <w:tblBorders>
                  <w:top w:val="single" w:sz="4"/>
                  <w:bottom w:val="single" w:sz="4"/>
                  <w:insideV w:val="single" w:sz="4"/>
                </w:tblBorders>
              </w:tblPr>
              <w:tr><w:tc><w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="20"/></w:rPr><w:t>Yıl</w:t></w:r></w:p></w:tc></w:tr>
            </w:tbl>
            <w:p>
              <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="20"/></w:rPr><w:t>Şekil 1: Anlatı Yapısı</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:drawing/></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="12240" w:h="15840"/>
              <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="284"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
      footnotesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:footnote w:id="1">
            <w:p>
              <w:pPr><w:spacing w:line="240" w:lineRule="auto"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="24"/></w:rPr><w:t>MLA dokuzuncu baskı dipnot açıklaması.</w:t></w:r>
            </w:p>
          </w:footnote>
        </w:footnotes>`,
    });

    const initialParsed = await parseDocxFile(messyMlaDoc);
    const initialReport = runDocumentAuditEngine(initialParsed, mlaRules);
    assert.ok(initialReport.summaryStats.critical >= 4);

    const fixed = await autoFixDocxWithRules(messyMlaDoc, mlaRules, 'mla9-test.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const finalReport = runDocumentAuditEngine(fixedParsed, mlaRules);

    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 12);
    assert.equal(fixedParsed.fileInfo.pageNumbering?.position, 'top_right');
    assert.equal(fixedParsed.fileInfo.pageNumbering?.style, 'arabic');
    assert.equal(fixedParsed.fileInfo.pageNumbering?.hasNumberOnFirstPage, true);
    assert.equal(
      finalReport.summaryStats.critical,
      0,
      `MLA 9 kalan kritik hatalar: ${JSON.stringify(
        finalReport.issues.filter((i) => i.severity === 'critical')
      )}`
    );
    assert.equal(
      finalReport.summaryStats.warning,
      0,
      `MLA 9 kalan uyarılar: ${JSON.stringify(
        finalReport.issues.filter((i) => i.severity === 'warning')
      )}`
    );
  });
});

describe('Bölüm 4: Store Göçü (migratePersistedRuleForm) & Font–Punto Yardımcıları', () => {
  it('migratePersistedRuleForm eski { allowedFonts, fontSizePt } kaydını fontSizePairs içine kayıpsız göç eder', () => {
    const migrated = migratePersistedRuleForm({
      allowedFonts: ['Times New Roman', 'Arial'],
      fontSizePt: 12,
    });

    assert.deepEqual(migrated.fontSizePairs, [
      { fontFamily: 'Times New Roman', sizePt: 12 },
      { fontFamily: 'Arial', sizePt: 12 },
    ]);
    assert.deepEqual(migrated.allowedFonts, ['Times New Roman', 'Arial']);
    assert.equal(migrated.fontSizePt, 12);
    assert.equal(countActiveRules(migrated), 2);
  });

  it('migratePersistedRuleForm yalnızca punto veya çoklu farklı puntolu yeni fontSizePairs kayıtlarını korur', () => {
    const sizeOnly = migratePersistedRuleForm({
      allowedFonts: [],
      fontSizePt: 11,
    });
    assert.deepEqual(sizeOnly.fontSizePairs, [{ fontFamily: '', sizePt: 11 }]);
    assert.deepEqual(sizeOnly.allowedFonts, []);
    assert.equal(sizeOnly.fontSizePt, 11);
    assert.equal(countActiveRules(sizeOnly), 1);

    const multiPaired = migratePersistedRuleForm({
      fontSizePairs: [
        { fontFamily: 'Times New Roman', sizePt: 12 },
        { fontFamily: 'Calibri', sizePt: 11 },
      ],
    });
    assert.deepEqual(multiPaired.fontSizePairs, [
      { fontFamily: 'Times New Roman', sizePt: 12 },
      { fontFamily: 'Calibri', sizePt: 11 },
    ]);
    assert.deepEqual(multiPaired.allowedFonts, ['Times New Roman', 'Calibri']);
    assert.equal(multiPaired.fontSizePt, '');
    assert.equal(countActiveRules(multiPaired), 2);

    const synced = syncTypographyFieldsFromPairs([
      { fontFamily: 'Georgia', sizePt: 11 },
      { fontFamily: 'georgia', sizePt: 12 },
    ]);
    assert.deepEqual(synced.allowedFonts, ['Georgia']);
    assert.equal(synced.fontSizePt, '');

    const normalized = normalizeFontSizePairsFromForm({
      ...EMPTY_MANUAL_RULE_FORM,
      fontSizePairs: [
        { fontFamily: '  Calibri  ', sizePt: 11 },
        { fontFamily: 'calibri', sizePt: 12 },
        { fontFamily: '', sizePt: '' },
      ],
    });
    assert.deepEqual(normalized, [{ fontFamily: 'Calibri', sizePt: 11 }]);
  });
});
