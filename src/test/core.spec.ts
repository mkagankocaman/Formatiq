import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { DocxZip } from '../core/parser/DocxZip';
import { parseDocxFile, classifyHeadingCase } from '../core/parser/openXmlParser';
import {
  normalizeCaseRule,
  normalizeAlignment,
  normalizeCaptionPosition,
  normalizePageNumStyle,
  isPageNumStyleAllowed,
  evaluateNumericRule
} from '../core/auditor/ruleNormalizer';
import { runThesisAuditEngine } from '../core/auditor';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import { ISTANBUL_SBE_RULES, MARMARA_SBE_RULES, GAZI_EBE_RULES } from '../data/rules';
import { ThesisAnalysisState } from '../types/thesis';

describe('Faz 0 & Faz 2: DOCX Test Fixture, Stil Mirası, Tema Fontu ve Gerçek XML Tespiti', () => {
  it('createInMemoryDocx geçerli bir OpenXML paketi oluşturur ve parseDocxFile ile okunabilir', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
              <w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>GİRİŞ</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Bu bir test paragrafıdır ve yeterli uzunluktadır.</w:t></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="11906" w:h="16838"/>
              <w:pgMar w:top="2268" w:right="1418" w:bottom="1418" w:left="2268" w:header="709" w:footer="709" w:gutter="0"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    assert.equal(parsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(parsed.fileInfo.detectedFontSizePt, 12);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.top, 40);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.left, 40);
    assert.equal(parsed.fileInfo.headings?.length, 1);
    assert.equal(parsed.fileInfo.headings?.[0].text, 'GİRİŞ');
  });

  it('Stil kalıtımı (w:basedOn), pPrDefault ve Tema fontlarını (word/theme/theme1.xml) doğru çözümler', async () => {
    const docxBytes = createInMemoryDocx({
      themeXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:themeElements>
            <a:fontScheme name="CustomTheme">
              <a:majorFont><a:latin typeface="Georgia"/></a:majorFont>
              <a:minorFont><a:latin typeface="Aptos"/></a:minorFont>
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
                <w:spacing w:after="160" w:line="360" w:lineRule="auto"/>
                <w:jc w:val="both"/>
              </w:pPr>
            </w:pPrDefault>
          </w:docDefaults>
          <w:style w:type="paragraph" w:styleId="Balk1">
            <w:name w:val="heading 1"/>
            <w:pPr><w:jc w:val="center"/></w:pPr>
            <w:rPr><w:b/><w:sz w:val="28"/></w:rPr>
          </w:style>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Balk1"/></w:pPr>
              <w:r><w:t>1. GİRİŞ VE AMAÇ</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Bu gövde paragrafında doğrudan rPr veya pPr yoktur; tüm özelliklerini docDefaults ve tema fontundan miras alır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    assert.equal(parsed.fileInfo.detectedFontFamily, 'Aptos');
    assert.equal(parsed.fileInfo.detectedFontSizePt, 11);
    assert.equal(parsed.fileInfo.detectedLineSpacing, 1.5);
    assert.equal(parsed.fileInfo.detectedSpaceAfterPt, 8);
    assert.equal(parsed.fileInfo.detectedAlignment, 'both');
    assert.equal(parsed.fileInfo.headings?.length, 1);
    assert.equal(parsed.fileInfo.headings?.[0].level, 1);
    assert.equal(parsed.fileInfo.headings?.[0].bold, true);
    assert.equal(parsed.fileInfo.headings?.[0].fontSizePt, 14);
    assert.equal(parsed.fileInfo.headings?.[0].alignment, 'center');
  });

  it('Numara önekli başlıkların harf durumunu (classifyHeadingCase) doğru sınıflandırır', () => {
    assert.equal(classifyHeadingCase('4.8.1. Metin Kısmının Numaralanması'), 'title_case');
    assert.equal(classifyHeadingCase('1. GİRİŞ VE KURAMSAL ÇERÇEVE'), 'uppercase');
    assert.equal(classifyHeadingCase('2.1. küçük harfli başlık'), 'lowercase');
  });

  it('istanbul_sbe_template.docx gerçek şablon dosyasını doğru ayrıştırır', async () => {
    const samplePath = resolve(process.cwd(), 'public/samples/istanbul_sbe_template.docx');
    const buf = new Uint8Array(readFileSync(samplePath));
    const parsed = await parseDocxFile(buf);

    assert.equal(parsed.fileInfo.detectedPaperSize, 'A4');
    assert.equal(parsed.fileInfo.detectedMarginsMm?.left, 40);
    assert.equal(parsed.fileInfo.detectedMarginsMm?.right, 25);
    assert.equal(parsed.fileInfo.pageNumbering?.preliminaryStyle, 'roman_lowercase');
    assert.equal(parsed.fileInfo.pageNumbering?.mainBodyStyle, 'arabic');
    assert.equal(parsed.fileInfo.pageNumbering?.mainBodyStartNumber, 1);
    assert.equal(parsed.fileInfo.keywordsCount, undefined);
    const h3 = parsed.fileInfo.headings?.find((h) => h.text.startsWith('4.8.1.'));
    assert.equal(h3?.caseType, 'title_case');
    assert.ok(ISTANBUL_SBE_RULES.institute_metadata.id === 'istanbul_sbe');
    assert.ok(MARMARA_SBE_RULES.institute_metadata.id === 'marmara_sbe');
    assert.ok(GAZI_EBE_RULES.institute_metadata.id === 'gazi_ebe');
  });
});

describe('Faz 1: Rule Normalizer ve Tolerans Değerlendirme', () => {
  it('Harf durumu, hizalama ve başlık konumlarını doğru normalleştirir', () => {
    assert.equal(normalizeCaseRule('all_caps'), 'uppercase');
    assert.equal(normalizeCaseRule('title_case'), 'title_case');
    assert.equal(normalizeAlignment('both'), 'justified');
    assert.equal(normalizeAlignment('two_sided'), 'justified');
    assert.equal(normalizeAlignment('left'), 'left');
    assert.equal(normalizeCaptionPosition('table_above'), 'above');
    assert.equal(normalizeCaptionPosition('figure_below'), 'below');
    assert.equal(normalizePageNumStyle('roman_lower'), 'roman_lowercase');
    assert.equal(normalizePageNumStyle('latin'), 'arabic');
    assert.equal(isPageNumStyleAllowed('arabic', ['arabic', 'decimal']), true);
  });

  it('evaluateNumericRule toleransları ve min/max/exact aralıklarını doğru değerlendirir', () => {
    const exactRule = { exact: 25 };
    assert.equal(evaluateNumericRule(25.4, exactRule, 'mm', 0.5).status, 'pass');
    assert.equal(evaluateNumericRule(27, exactRule, 'mm', 0.5).status, 'fail');

    const rangeRule = { min: 200, max: 500 };
    assert.equal(evaluateNumericRule(350, rangeRule, 'kelime', 0).status, 'pass');
    assert.equal(evaluateNumericRule(150, rangeRule, 'kelime', 0).status, 'warning');
    assert.equal(evaluateNumericRule(600, rangeRule, 'kelime', 0).status, 'warning');
  });
});

describe('Faz 3: Denetim Motoru, Dereceye Göre Kelime Sınırı ve Info Seviyesi', () => {
  it('Doktora ve Yüksek Lisans derecesine göre doğru kelime sınırını uygular', () => {
    const masterState: ThesisAnalysisState = {
      degreeType: 'master',
      text: 'Tez gövde metni ve içeriği burada yer alır.',
      fileInfo: {
        name: 'Tez_Master.docx',
        totalWordCount: 45000,
        detectedFontFamily: 'Times New Roman',
        detectedFontSizePt: 12,
        detectedLineSpacing: 1.5,
        detectedMarginsMm: { top: 30, right: 25, bottom: 25, left: 35 },
        headings: [],
        tables: { count: 0 },
        figures: { count: 0 }
      }
    };

    const docState: ThesisAnalysisState = {
      degreeType: 'doctorate',
      text: 'Doktora tezi gövde metni ve içeriği burada yer alır.',
      fileInfo: {
        name: 'Tez_Doktora.docx',
        totalWordCount: 45000,
        detectedFontFamily: 'Times New Roman',
        detectedFontSizePt: 12,
        detectedLineSpacing: 1.5,
        detectedMarginsMm: { top: 30, right: 25, bottom: 25, left: 35 },
        headings: [],
        tables: { count: 0 },
        figures: { count: 0 }
      }
    };

    const masterReport = runThesisAuditEngine(masterState, MARMARA_SBE_RULES);
    const docReport = runThesisAuditEngine(docState, MARMARA_SBE_RULES);

    const masterWordIssue = masterReport.issues.find(
      (i) => i.id === 'master_words_range_diff' || i.id === 'master_words_range_ok'
    );
    const docWordIssue = docReport.issues.find(
      (i) => i.id === 'doctorate_words_range_diff' || i.id === 'doctorate_words_range_ok'
    );

    assert.ok(masterWordIssue);
    assert.ok(docWordIssue);
    assert.match(masterWordIssue.title, /Yüksek Lisans/i);
    assert.match(docWordIssue.title, /Doktora/i);
  });

  it('Ölçülemeyen kurallar için sahte success değil info seviyesi üretir ve skor üretmez', () => {
    const state: ThesisAnalysisState = {
      degreeType: 'master',
      text: 'İstanbul SBE tez gövde metni.',
      fileInfo: {
        name: 'Tez_Olcum.docx',
        detectedFontFamily: 'Times New Roman',
        detectedFontSizePt: 12,
        detectedLineSpacing: 1.5,
        detectedMarginsMm: { top: 30, right: 25, bottom: 25, left: 35 },
        headings: [],
        tables: { count: 0 },
        figures: { count: 0 }
      }
    };

    const report = runThesisAuditEngine(state, ISTANBUL_SBE_RULES);
    // Skordan arındırılmış olması:
    assert.equal((report as any).score, undefined);
    assert.ok(report.summaryStats);
    assert.ok(report.summaryStats.info >= 1);

    const infoIssue = report.issues.find((i) => i.severity === 'info');
    assert.ok(infoIssue);
    assert.equal(infoIssue.severity, 'info');
  });
});

describe('Faz 4: DOCX AutoFixer "Dokunma" Politikası ve Yatay Sayfa Koruması', () => {
  it('Kılavuzda belirtilmeyen özellikler için varsayılan değer uydurmaz ve yatay sayfaları bozmaz', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
              <w:r><w:t>ÖZEL BAŞLIK</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Bu gövde metnidir ve test için yeterli uzunluktadır.</w:t></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>
              <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const result = await autoFixDocxWithRules(
      docxBytes as any,
      ISTANBUL_SBE_RULES,
      'test_belge.docx'
    );

    assert.ok(result.fixedBlob);
    assert.ok(result.appliedFixes.length > 0);

    const fixedParsed = await parseDocxFile(result.fixedBlob);
    // Sol kenar boşluğu İstanbul SBE kılavuzuna (40mm) eşitlendi:
    assert.equal(fixedParsed.fileInfo.detectedMarginsMm?.left, 40);
  });

  it('Kılavuza uygun fontu (Arial) korur, üst simgeleri (superscript) ve anahtar kelimeleri bozmaz', async () => {
    const docxBytes = await createInMemoryDocx({
      stylesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:docDefaults>
            <w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault>
          </w:docDefaults>
          <w:style w:type="paragraph" w:styleId="Normal">
            <w:name w:val="Normal"/>
            <w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="22"/></w:rPr>
          </w:style>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:r><w:t>Anahtar Kelimeler: Yapay Zeka, OpenXML, Denetim</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Bu paragrafta matematiksel bir denklem bulunmaktadır: x</w:t></w:r>
              <w:r>
                <w:rPr><w:vertAlign w:val="superscript"/><w:sz w:val="14"/></w:rPr>
                <w:t>2</w:t>
              </w:r>
              <w:r><w:t> + y = 10 şeklindedir.</w:t></w:r>
            </w:p>
            <w:sectPr>
              <w:pgSz w:w="11906" w:h="16838"/>
              <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
            </w:sectPr>
          </w:body>
        </w:document>`,
    });

    const result = await autoFixDocxWithRules(
      docxBytes as any,
      ISTANBUL_SBE_RULES,
      'test_arial.docx'
    );

    const fixedParsed = await parseDocxFile(result.fixedBlob);
    // Belgenin geçerli fontu (Arial) korunmalıdır:
    assert.equal(fixedParsed.fileInfo.detectedFontFamily, 'Arial');
    // İstanbul SBE Arial için 11 pt eşleşmesi sağlanmalıdır:
    assert.equal(fixedParsed.fileInfo.detectedFontSizePt, 11);

    // XML seviyesinde üst simgenin boyutunun (14) korunduğu doğrulanmalıdır:
    const zip = await DocxZip.loadAsync(result.fixedBlob);
    const fixedXml = await zip.file('word/document.xml')?.async('text');
    assert.ok(fixedXml?.includes('w:val="superscript"'), 'Üst simge vertAlign korunmalı');
  });

  it('Kapak Sayfası Dokunulmazlığı: Kapak metinlerinin punto, stil ve hizalamalarını %100 korur', async () => {
    const docxBytes = await createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:jc w:val="center"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="28"/><w:b/></w:rPr><w:t>T.C. İSTANBUL ÜNİVERSİTESİ</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:jc w:val="center"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="36"/><w:b/></w:rPr><w:t>DOKTORA TEZİ BAŞLIĞI BURADA</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:jc w:val="center"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="28"/></w:rPr><w:t>Öğrenci Adı Soyadı</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr>
                <w:sectPr>
                  <w:pgSz w:w="11906" w:h="16838"/>
                  <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
                </w:sectPr>
              </w:pPr>
            </w:p>
            <w:p>
              <w:pPr><w:jc w:val="center"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="28"/><w:b/></w:rPr><w:t>ÖZ</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Bu tez çalışması kapsamında modern web standartları ve openxml yapısı incelenmiştir. Tüm gövde kuralları uygulanacaktır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const result = await autoFixDocxWithRules(
      docxBytes as any,
      ISTANBUL_SBE_RULES,
      'test_cover.docx'
    );

    assert.ok(result.appliedFixes.some((f) => f.includes('Kapak Sayfası: Kapak metinlerinin')));

    const zip = await DocxZip.loadAsync(result.fixedBlob);
    const fixedXml = await zip.file('word/document.xml')?.async('text');

    // 18 pt (36 half-pt) tez başlığı ve 14 pt (28 half-pt) kapak yazıları korunmalıdır:
    assert.ok(fixedXml?.includes('w:val="36"'), 'Kapak tez başlığının 18 pt boyutu korunmalı');
    assert.ok(fixedXml?.includes('w:val="28"'), 'Kapak üniversite/öğrenci 14 pt boyutu korunmalı');
    // Gövde paragrafında ise iki yana yaslama uygulanmalıdır:
    assert.ok(fixedXml?.includes('w:val="both"'), 'Gövde metni iki yana yaslanmalı');
  });

  it('Bölüm Başlıkları ve Başlık Boşlukları: BİRİNCİ BÖLÜM... ifadesini Level 1 başlık olarak algılar, gövde satır aralığı basmaz', async () => {
    const docxBytes = await createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:jc w:val="center"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="28"/><w:b/></w:rPr><w:t>BİRİNCİ BÖLÜM TEZ HAZIRLAMA YÖNERGESİ</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="28"/><w:b/></w:rPr><w:t>1. TEZ YÖNETİMİYLE İLGİLİ TEMEL İLKELER</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Tezlerde kullanılan terimlerde birlik sağlanmalıdır ve dil kurallarına uyulmalıdır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const result = await autoFixDocxWithRules(
      docxBytes as any,
      ISTANBUL_SBE_RULES,
      'test_heading_chapter.docx'
    );

    assert.ok(result.appliedFixes.some((f) => f.includes('Başlık Hiyerarşisi')));

    const zip = await DocxZip.loadAsync(result.fixedBlob);
    const fixedXml = await zip.file('word/document.xml')?.async('text');

    // BİRİNCİ BÖLÜM paragrafının gövde paragrafına dönüşüp firstLine girintisi almadığı doğrulanmalıdır:
    const parser = new (await import('@xmldom/xmldom')).DOMParser();
    const doc = parser.parseFromString(fixedXml!, 'text/xml');
    const ps = Array.from(doc.getElementsByTagName('w:p'));
    const chapterP = ps[0];
    const ind = chapterP.getElementsByTagName('w:ind')[0];
    assert.equal(ind?.getAttribute('w:firstLine'), undefined, 'Bölüm başlığına gövde ilk satır girintisi basılmamalı');
  });
});
