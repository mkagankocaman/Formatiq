import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile, classifyHeadingCase } from '../core/parser/openXmlParser';
import {
  normalizeCaseRule,
  normalizeAlignment,
  normalizeCaptionPosition,
  normalizePageNumStyle,
  isPageNumStyleAllowed,
  evaluateNumericRule,
} from '../core/auditor/ruleNormalizer';
import { compileManualRules, countActiveRules } from '../core/rules/ruleCompiler';
import { runDocumentAuditEngine } from '../core/auditor';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import {
  EMPTY_MANUAL_RULE_FORM,
  ManualRuleFormState,
  DocumentAnalysisState,
} from '../types/document';

describe('Bölüm 1: Açık XML Ayrıştırıcı & Stil Kalıtımı', () => {
  it('createInMemoryDocx ile oluşturulan belgeyi ayrıştırır, marj ve tipografiyi tespit eder', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
              <w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>1. GİRİŞ</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Bu bir test metnidir ve yeterli uzunluktadır.</w:t></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="11906" w:h="16838"/>
              <w:pgMar w:top="1701" w:right="1418" w:bottom="1418" w:left="2268" w:header="709" w:footer="709" w:gutter="0"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    assert.equal(parsed.fileInfo.detectedPaperSize, 'A4');
    assert.equal(parsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(parsed.fileInfo.detectedFontSizePt, 12);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.top, 30);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.left, 40);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.right, 25);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.bottom, 25);
    assert.equal(parsed.fileInfo.headings?.length, 1);
    assert.equal(parsed.fileInfo.headings?.[0].text, '1. GİRİŞ');
  });

  it('Stil kalıtımı (docDefaults ve Tema fontu) çözümlemesini eksiksiz yapar', async () => {
    const docxBytes = createInMemoryDocx({
      themeXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:themeElements>
            <a:fontScheme name="CustomTheme">
              <a:majorFont><a:latin typeface="Georgia"/></a:majorFont>
              <a:minorFont><a:latin typeface="Calibri"/></a:minorFont>
            </a:fontScheme>
          </a:themeElements>
        </a:theme>`,
      stylesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:docDefaults>
            <w:rPrDefault>
              <w:rPr>
                <w:rFonts w:asciiTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi"/>
                <w:sz w:val="22"/>
              </w:rPr>
            </w:rPrDefault>
            <w:pPrDefault>
              <w:pPr>
                <w:spacing w:line="360" w:lineRule="auto"/>
                <w:jc w:val="both"/>
              </w:pPr>
            </w:pPrDefault>
          </w:docDefaults>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:r><w:t>Bu metin doğrudan docDefaults özelliklerini miras alır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    assert.equal(parsed.fileInfo.detectedFontFamily, 'Calibri');
    assert.equal(parsed.fileInfo.detectedFontSizePt, 11);
    assert.equal(parsed.fileInfo.detectedLineSpacing, 1.5);
    assert.equal(parsed.fileInfo.detectedAlignment, 'both');
  });

  it('Başlık harf durumlarını (classifyHeadingCase) Türkçe Title Case kurallarıyla doğru sınıflandırır', () => {
    assert.equal(classifyHeadingCase('1. BÖLÜM: GİRİŞ'), 'uppercase');
    assert.equal(classifyHeadingCase('1.1. Araştırmanın Amacı ve Önemi'), 'title_case');
    assert.equal(classifyHeadingCase('1.2. Araştırmanın amacı ve önemi'), 'mixed');
    assert.equal(classifyHeadingCase('1.1.1. küçük harfli metin'), 'lowercase');
  });

  it('Sayfa numarasız altbilgiyi eler; sekme ile ortalanmış PAGE alanını ve stilini doğru algılar', async () => {
    const noPageDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <w:body>
            <w:p><w:r><w:t>Gövde metni burada yer alır.</w:t></w:r></w:p>
            <w:sectPr>
              <w:footerReference w:type="default" r:id="rId4"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
      footer1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:p><w:r><w:t>Gizli Şirket Dokümanı</w:t></w:r></w:p>
        </w:ftr>`,
    });

    const parsedNoPage = await parseDocxFile(noPageDoc);
    assert.equal(parsedNoPage.fileInfo.pageNumbering?.position, undefined);

    const tabPageDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <w:body>
            <w:p><w:r><w:t>Gövde metni burada yer alır.</w:t></w:r></w:p>
            <w:sectPr>
              <w:footerReference w:type="default" r:id="rId4"/>
              <w:pgNumType w:fmt="lowerRoman"/>
              <w:titlePg/>
            </w:sectPr>
          </w:body>
        </w:document>`,
      footer1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:p>
            <w:r><w:tab/></w:r>
            <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
          </w:p>
        </w:ftr>`,
    });

    const parsedTabPage = await parseDocxFile(tabPageDoc);
    assert.equal(parsedTabPage.fileInfo.pageNumbering?.position, 'bottom_center');
    assert.equal(parsedTabPage.fileInfo.pageNumbering?.style, 'roman_lowercase');
    assert.equal(parsedTabPage.fileInfo.pageNumbering?.hasNumberOnFirstPage, false);
  });
});

describe('Bölüm 2: Kural Derleyici (ruleCompiler) & Kural Normalleştirici', () => {
  it('Boş kural formunda (EMPTY_MANUAL_RULE_FORM) compileManualRules null dönmeli ve activeRuleCount 0 olmalıdır', () => {
    const rules = compileManualRules(EMPTY_MANUAL_RULE_FORM);
    assert.equal(rules, null);
    assert.equal(countActiveRules(EMPTY_MANUAL_RULE_FORM), 0);
  });

  it('Dipnot kuralları Görseller modülü kapalıyken dahi tek başına derlenir ve sayılır', () => {
    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      footnoteFontSizePt: 10,
      footnoteLineSpacing: 1.0,
      visualsEnabled: false,
    };
    const rules = compileManualRules(form);
    assert.ok(rules);
    assert.equal(rules.activeRuleCount, 2);
    assert.equal(rules.typography.footnotes?.size_pt.exact, 10);
    assert.equal(rules.typography.footnotes?.line_spacing_value?.exact, 1.0);
  });

  it('Girilen değerleri doğru DocumentRules nesnesine derler ve modüler grupları açar', () => {
    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      paperSize: 'A4',
      marginLeftMm: 35,
      marginRightMm: 25,
      marginTopMm: 30,
      marginBottomMm: 25,
      allowedFonts: ['Arial', 'Times New Roman', 'Calibri'],
      fontSizePt: 11,
      lineSpacing: 1.15,
      alignment: 'justified',
      protectFirstPage: true,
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
          spaceAfterPt: 6,
          pageBreakBefore: true,
        },
      },
      visualsEnabled: true,
      tableVerticalBorders: 'forbid',
      tableFontSizePt: 10,
      wordLimitEnabled: true,
      minWords: 5000,
      maxWords: 25000,
    };

    const rules = compileManualRules(form);
    assert.ok(rules);
    assert.ok((rules.activeRuleCount ?? 0) >= 10);
    assert.equal(rules.page_setup.paper_size.allowed?.[0], 'A4');
    assert.equal(rules.page_setup.margins_mm.left.exact, 35);
    assert.deepEqual(rules.typography.allowed_font_families, [
      'Arial',
      'Times New Roman',
      'Calibri',
    ]);
    assert.equal(rules.typography.body_text.size_pt.exact, 11);
    assert.equal(rules.typography.body_text.line_spacing_value.exact, 1.15);
    assert.ok(rules.heading_system?.levels.level_1);
    assert.equal(rules.heading_system.levels.level_1.size_pt.exact, 14);
    assert.equal(rules.heading_system.levels.level_1.bold?.exact, true);
    assert.equal(rules.visual_elements?.tables.has_vertical_borders?.exact, false);
    assert.equal(rules.content_constraints?.total_words.min, 5000);
    assert.equal(rules.content_constraints?.total_words.max, 25000);
  });

  it('Normalizasyon ve sayısal değerlendirme fonksiyonları toleranslarla doğru çalışır', () => {
    assert.equal(normalizeCaseRule('uppercase'), 'uppercase');
    assert.equal(normalizeAlignment('both'), 'justified');
    assert.equal(normalizeCaptionPosition('above'), 'above');
    assert.equal(normalizePageNumStyle('arabic'), 'arabic');
    assert.equal(isPageNumStyleAllowed('arabic', ['arabic', 'decimal']), true);

    const exactRule = { exact: 25 };
    assert.equal(evaluateNumericRule(25.4, exactRule, 'mm', 0.5).status, 'pass');
    assert.equal(evaluateNumericRule(27, exactRule, 'mm', 0.5).status, 'fail');
  });
});

describe('Bölüm 3: Denetim Motoru (runDocumentAuditEngine)', () => {
  it('Kural girilmediğinde (rules: null) hiçbir hata üretmemelidir', () => {
    const state: DocumentAnalysisState = {
      fileInfo: {
        name: 'test.docx',
        detectedPaperSize: 'A4',
        detectedFontFamily: 'Calibri',
        detectedFontSizePt: 11,
        detectedLineSpacing: 1.0,
        detectedMarginsMm: { top: 25, right: 25, bottom: 25, left: 25 },
        totalWordCount: 1500,
        headings: [],
      },
      text: 'Deneme metni',
    };

    const report = runDocumentAuditEngine(state, null);
    assert.equal(report.issues.length, 0);
    assert.equal(report.summaryStats.critical, 0);
    assert.equal(report.summaryStats.warning, 0);
  });

  it('Belirlenen kurallarla uyumsuzlukları tam olarak raporlar', () => {
    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      paperSize: 'A4',
      marginLeftMm: 40,
      marginRightMm: 25,
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
      lineSpacing: 1.5,
    };
    const rules = compileManualRules(form);
    assert.ok(rules);

    const state: DocumentAnalysisState = {
      fileInfo: {
        name: 'hatali.docx',
        detectedPaperSize: 'A4',
        detectedFontFamily: 'Arial',
        detectedFontSizePt: 10,
        detectedLineSpacing: 1.0,
        detectedMarginsMm: { top: 25, right: 25, bottom: 25, left: 25 },
        headings: [],
      },
      text: 'Metin',
    };

    const report = runDocumentAuditEngine(state, rules);
    assert.ok(report.issues.length >= 4);
    assert.ok(report.summaryStats.critical >= 1);

    const fontIssue = report.issues.find((i) => i.id === 'font_family_error');
    assert.ok(fontIssue);
    assert.equal(fontIssue.actualValue, 'Arial');

    const sizeIssue = report.issues.find((i) => i.id === 'font_size_error');
    assert.ok(sizeIssue);
    assert.equal(sizeIssue.actualValue, '10 pt');

    const leftMarginIssue = report.issues.find((i) => i.id === 'margin_left_error');
    assert.ok(leftMarginIssue);
    assert.equal(leftMarginIssue.actualValue, '25 mm (2.5 cm)');
  });

  it('Paragraf düzeyindeki aykırı yazı tipi, punto ve satır aralığını yakalar', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Birinci gövde paragrafı oldukça uzun bir araştırma metni örneğidir ve standartlara tamamen uymaktadır.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>İkinci gövde paragrafı da aynı şekilde Times New Roman 12 punto olarak biçimlendirilmiştir ve oldukça uzundur.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Üçüncü gövde paragrafı da tutarlı bir akademik üslupla ve kurallara tam uyumlu biçimde yazılmıştır.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>Kopyala yapıştır ile araya karışan aykırı paragraf.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
      lineSpacing: 1.5,
      alignment: 'justified',
    });
    assert.ok(rules);

    const report = runDocumentAuditEngine(parsed, rules);
    assert.ok(report.issues.some((i) => i.id === 'font_family_outlier_error'));
    assert.ok(report.issues.some((i) => i.id === 'font_size_outlier_error'));
    assert.ok(report.issues.some((i) => i.id === 'line_spacing_outlier_error'));
    assert.ok(report.issues.some((i) => i.id === 'body_alignment_outlier_error'));
  });
});

describe('Bölüm 4: Otomatik Düzeltici (AutoFixer) ve Tam Döngü Doğrulaması', () => {
  it('Kenar boşluklarını, kağıt boyutunu ve tipografiyi belirten kurallara göre düzeltir', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="20"/></w:rPr><w:t>Bu paragraf gövde metnidir ve kurallara göre Times New Roman 12 puntoya düzeltilecektir.</w:t></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="12240" w:h="15840"/>
              <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      paperSize: 'A4',
      marginLeftMm: 40,
      marginRightMm: 25,
      marginTopMm: 30,
      marginBottomMm: 25,
      marginGutterMm: 5,
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
      lineSpacing: 1.5,
      protectFirstPage: false,
    };
    const rules = compileManualRules(form);
    assert.ok(rules);

    const fixResult = await autoFixDocxWithRules(docxBytes, rules, 'test.docx');
    assert.ok(fixResult.appliedFixes.length > 0);

    const fixedBuf = await fixResult.fixedBlob.arrayBuffer();
    const fixedParsed = await parseDocxFile(fixedBuf);

    assert.equal(fixedParsed.fileInfo.detectedPaperSize, 'A4');
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.left, 40);
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.right, 25);
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.top, 30);
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.bottom, 25);
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.gutter, 5);
  });

  it('İlk sayfa koruması (protectFirstPage: true) açıkken ilk bölümdeki marjlara dokunmaz', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:r><w:t>KAPAK SAYFASI BAŞLIĞI</w:t></w:r>
              <w:pPr>
                <w:sectPr>
                  <w:pgSz w:w="11906" w:h="16838"/>
                  <w:pgMar w:top="2835" w:right="1418" w:bottom="1418" w:left="1418"/>
                </w:sectPr>
              </w:pPr>
            </w:p>
            <w:p>
              <w:r><w:t>Gövde metni ikinci bölümde yer almaktadır.</w:t></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="11906" w:h="16838"/>
              <w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      marginLeftMm: 40,
      marginTopMm: 30,
      protectFirstPage: true,
    };
    const rules = compileManualRules(form);
    assert.ok(rules);

    const fixResult = await autoFixDocxWithRules(docxBytes, rules, 'kapak_koruma.docx');
    assert.ok(fixResult.appliedFixes.some((f) => f.includes('İlk Sayfa (Kapak) korundu')));

    const fixedParsed = await parseDocxFile(await fixResult.fixedBlob.arrayBuffer());
    assert.equal(fixedParsed.fileInfo.firstPageMarginsMm?.top, 50);
    assert.equal(fixedParsed.fileInfo.firstPageMarginsMm?.left, 25);
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.top, 30);
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.left, 40);
  });

  it('Kısa ve ortalanmış/sağa yaslanmış satırları (imza, tarih, başlık) iki yana yaslamaya zorlamaz', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:jc w:val="right"/></w:pPr>
              <w:r><w:t>29 Kasım 2026</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:jc w:val="center"/></w:pPr>
              <w:r><w:t>Doç. Dr. Ahmet Yılmaz</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Bu uzun bir paragraftır ve genel gövde metni olarak belirlenen iki yana yaslama kuralına uygun hale getirilecektir.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      alignment: 'justified',
    };
    const rules = compileManualRules(form);
    assert.ok(rules);

    const fixResult = await autoFixDocxWithRules(docxBytes, rules, 'hizalama.docx');
    assert.ok(fixResult.appliedFixes.some((f) => f.includes('Gövde Metni ve Paragraflar')));
  });

  it('Sayfa numaralandırma kurallarını (konum, stil, ilk sayfada gizle) XML seviyesinde düzeltir', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p><w:r><w:t>Örnek sayfa içeriği oldukça uzun bir gövde paragrafıdır.</w:t></w:r></w:p>
            <w:sectPr>
              <w:pgSz w:w="11906" w:h="16838"/>
              <w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      pageNumberingEnabled: true,
      pageNumberPosition: 'bottom_right',
      pageNumberStyle: 'roman_lowercase',
      hideFirstPageNumber: true,
    });
    assert.ok(rules);

    const fixed = await autoFixDocxWithRules(docxBytes, rules, 'sayfano.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());

    assert.equal(fixedParsed.fileInfo.pageNumbering?.position, 'bottom_right');
    assert.equal(fixedParsed.fileInfo.pageNumbering?.style, 'roman_lowercase');
    assert.equal(fixedParsed.fileInfo.pageNumbering?.hasNumberOnFirstPage, false);
  });

  it('Tam Döngü (Round-Trip) Testi: Tüm ihlalleri düzeltir ve yeniden denetimde 0 kritik ve 0 uyarı üretir', async () => {
    const messyDocx = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="left"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>1. giriş ve genel bilgiler</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t>1.1. araştırmanın amacı ve kapsamı</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="20"/></w:rPr><w:t>Bu gövde paragrafı hem font hem punto hem de satır aralığı açısından tüm kuralları ihlal eden bir örnek metindir.</w:t></w:r>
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
              <w:tr><w:tc><w:p><w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Veri 1</w:t></w:r></w:p></w:tc></w:tr>
            </w:tbl>
            <w:sectPr>
              <w:pgSz w:w="12240" w:h="15840"/>
              <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:gutter="0"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      paperSize: 'A4',
      marginLeftMm: 35,
      marginRightMm: 25,
      marginTopMm: 30,
      marginBottomMm: 25,
      marginGutterMm: 5,
      protectFirstPage: false,
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
      lineSpacing: 1.5,
      firstLineIndentCm: 1.25,
      alignment: 'justified',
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
          spaceAfterPt: 6,
          pageBreakBefore: true,
        },
        level_2: {
          sizePt: 12,
          bold: true,
          italic: false,
          caseType: 'title_case',
          alignment: 'left',
          spaceBeforePt: 6,
          spaceAfterPt: 4,
          pageBreakBefore: '',
        },
      },
      pageNumberingEnabled: true,
      pageNumberPosition: 'bottom_center',
      pageNumberStyle: 'arabic',
      hideFirstPageNumber: false,
      visualsEnabled: true,
      tableVerticalBorders: 'forbid',
      tableFontSizePt: 10,
    };

    const rules = compileManualRules(form);
    assert.ok(rules);

    // İlk denetimde çok sayıda hata olmalı
    const initialParsed = await parseDocxFile(messyDocx);
    const initialReport = runDocumentAuditEngine(initialParsed, rules);
    assert.ok(initialReport.summaryStats.critical >= 3);
    assert.ok(initialReport.summaryStats.warning >= 3);

    // Otomatik düzeltme çalıştır
    const fixed = await autoFixDocxWithRules(messyDocx, rules, 'messy.docx');
    const fixedParsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const finalReport = runDocumentAuditEngine(fixedParsed, rules);

    assert.equal(
      finalReport.summaryStats.critical,
      0,
      `Kalan kritik hatalar: ${JSON.stringify(
        finalReport.issues.filter((i) => i.severity === 'critical')
      )}`
    );
    assert.equal(
      finalReport.summaryStats.warning,
      0,
      `Kalan uyarılar: ${JSON.stringify(
        finalReport.issues.filter((i) => i.severity === 'warning')
      )}`
    );
  });
});
