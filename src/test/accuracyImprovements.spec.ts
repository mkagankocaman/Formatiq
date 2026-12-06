import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile } from '../core/parser/openXmlParser';
import { parseStylesXml } from '../core/parser/styleResolver';
import { DocxZip } from '../core/parser/DocxZip';
import { runDocumentAuditEngine } from '../core/auditor';
import { checkPageNumbering } from '../core/auditor/numberingChecker';
import { checkTypography } from '../core/auditor/typographyChecker';
import {
  buildCountedValueItems,
  buildHeadingProfileItems,
  formatCountedValues,
  summarizeHeadingProfiles,
} from '../core/auditor/distributionFormatter';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import { compileManualRules } from '../core/rules/ruleCompiler';
import {
  EMPTY_MANUAL_RULE_FORM,
  DocumentAnalysisState,
  ManualRuleFormState,
} from '../types/document';

describe('OpenXML Algılama Doğruluğu ve Kategori Hizalaması', () => {
  it('exact ve atLeast satır aralığını 10pt paragraf puntosuna göre hesaplar, auto kuralını korur', async () => {
    const exact10ptDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:spacing w:line="200" w:lineRule="exact"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>On punto metin için tam 200 twip satır aralığı tam olarak 1.0 çarpanı vermelidir.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsedExact = await parseDocxFile(exact10ptDoc);
    assert.equal(parsedExact.fileInfo.detectedFontSizePt, 10);
    assert.equal(parsedExact.fileInfo.detectedLineSpacing, 1.0);

    const atLeast10ptDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:spacing w:line="300" w:lineRule="atLeast"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>On punto metin için en az 300 twip satır aralığı tam olarak 1.5 çarpanı vermelidir.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsedAtLeast = await parseDocxFile(atLeast10ptDoc);
    assert.equal(parsedAtLeast.fileInfo.detectedLineSpacing, 1.5);

    const auto10ptDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:spacing w:line="360" w:lineRule="auto"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Otomatik satır aralığı her zaman 240 twip bazlı 1.5 olarak hesaplanmalıdır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsedAuto = await parseDocxFile(auto10ptDoc);
    assert.equal(parsedAuto.fileInfo.detectedLineSpacing, 1.5);
  });

  it('styleResolver exact satır aralığını stil puntosuna göre çözer', () => {
    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:style w:type="paragraph" w:styleId="Normal">
          <w:name w:val="Normal"/>
          <w:rPr><w:sz w:val="20"/></w:rPr>
        </w:style>
        <w:style w:type="paragraph" w:styleId="Compact10">
          <w:name w:val="Compact 10"/>
          <w:basedOn w:val="Normal"/>
          <w:pPr><w:spacing w:line="240" w:lineRule="exact"/></w:pPr>
        </w:style>
      </w:styles>`;

    const resolver = parseStylesXml(stylesXml);
    const resolved = resolver.resolveStyleProperties('Compact10');
    assert.equal(resolved.fontSizePt, 10);
    assert.equal(resolved.lineSpacingMultiplier, 1.2);
  });

  it('Başlık italik tespitini son run yerine görünür korumasız karakter ağırlığına göre belirler', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
              <w:r><w:rPr><w:b/></w:rPr><w:t>1. BÖLÜM: ARAŞTIRMA YÖNTEMİ </w:t></w:r>
              <w:r><w:rPr><w:b/><w:i/></w:rPr><w:t>(Taslak)</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
              <w:r><w:t>1.1. </w:t></w:r>
              <w:r><w:rPr><w:i/></w:rPr><w:t>Veri Toplama Araçları ve Süreci</w:t></w:r>
              <w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>1</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    const h1 = parsed.fileInfo.headings?.find((h) => h.level === 1);
    const h2 = parsed.fileInfo.headings?.find((h) => h.level === 2);

    assert.ok(h1);
    assert.equal(h1.italic, false);
    assert.ok(h2);
    assert.equal(h2.italic, true);
  });

  it('styleResolver tblStylePr, pPrChange ve rPrChange alt düğümlerini yoksayar ve çakışmada paragraf stilini korur', () => {
    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:style w:type="paragraph" w:styleId="Normal">
          <w:name w:val="Normal"/>
          <w:pPr>
            <w:jc w:val="both"/>
            <w:pPrChange w:id="1" w:author="Eski">
              <w:pPr>
                <w:jc w:val="right"/>
                <w:pageBreakBefore/>
              </w:pPr>
            </w:pPrChange>
          </w:pPr>
          <w:rPr>
            <w:rFonts w:ascii="Times New Roman"/>
            <w:sz w:val="24"/>
            <w:rPrChange w:id="2" w:author="Eski">
              <w:rPr>
                <w:b/>
                <w:i/>
                <w:sz w:val="18"/>
              </w:rPr>
            </w:rPrChange>
          </w:rPr>
        </w:style>
        <w:style w:type="table" w:styleId="TableWithCond">
          <w:name w:val="Table With Conditional"/>
          <w:tblStylePr w:type="firstRow">
            <w:pPr><w:jc w:val="center"/></w:pPr>
            <w:rPr><w:b/><w:sz w:val="36"/></w:rPr>
          </w:tblStylePr>
        </w:style>
        <w:style w:type="table" w:styleId="Normal">
          <w:name w:val="Colliding Table"/>
          <w:rPr><w:sz w:val="16"/></w:rPr>
        </w:style>
      </w:styles>`;

    const resolver = parseStylesXml(stylesXml);
    const normal = resolver.resolveStyleProperties('Normal');
    assert.equal(normal.fontFamily, 'Times New Roman');
    assert.equal(normal.fontSizePt, 12);
    assert.equal(normal.alignment, 'both');
    assert.equal(normal.bold, false);
    assert.equal(normal.italic, false);
    assert.equal(normal.pageBreakBefore, false);

    const tableCond = resolver.resolveStyleProperties('TableWithCond');
    assert.equal(tableCond.alignment, 'both');
    assert.equal(tableCond.bold, false);
    assert.equal(tableCond.fontSizePt, 12);
  });

  it('Tablo ve şekil başlık puntolarını birbirinden bağımsız izler', async () => {
    const onlyTableCaptionDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Tablo 1. Deney Sonuçları</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Hücre</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
          </w:body>
        </w:document>`,
    });

    const parsedOnlyTable = await parseDocxFile(onlyTableCaptionDoc);
    assert.equal(parsedOnlyTable.fileInfo.tables?.captionFontSizePt, 10);
    assert.equal(parsedOnlyTable.fileInfo.figures?.captionFontSizePt, undefined);

    const bothCaptionsDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Tablo 1. Özet Veriler</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Değer</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
            <w:p><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>Şekil 1. Dağılım Grafiği</w:t></w:r></w:p>
          </w:body>
        </w:document>`,
    });

    const parsedBoth = await parseDocxFile(bothCaptionsDoc);
    assert.equal(parsedBoth.fileInfo.tables?.captionFontSizePt, 10);
    assert.equal(parsedBoth.fileInfo.figures?.captionFontSizePt, 9);
  });

  it('Blok alıntılarda ilk öğe yerine tüm blok alıntılar arasında baskın değerleri hesaplar', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:ind w:left="567"/><w:spacing w:line="360" w:lineRule="auto"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="24"/><w:i/></w:rPr><w:t>Bu kısa ilk blok alıntı yalnızca istisnai olarak on iki punto yazılmıştır.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Quote"/><w:ind w:left="851"/><w:spacing w:line="240" w:lineRule="auto"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Bu ikinci blok alıntı oldukça uzun olup on punto boyutunda ve bir buçuk santimetre soldan girintili standart biçimdedir.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:pStyle w:val="Quote"/><w:ind w:left="851"/><w:spacing w:line="240" w:lineRule="auto"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Bu üçüncü blok alıntı da aynı şekilde uzun bir akademik doğrudan alıntıdır ve on punto ile bir buçuk santimetre girintiyi baskın kılar.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    assert.equal(parsed.fileInfo.blockQuotes?.count, 3);
    assert.equal(parsed.fileInfo.blockQuotes?.fontSizePt, 10);
    assert.equal(parsed.fileInfo.blockQuotes?.lineSpacing, 1.0);
    assert.equal(parsed.fileInfo.blockQuotes?.leftIndentCm, 1.5);
    assert.equal(parsed.fileInfo.blockQuotes?.italic, false);
  });

  it('numberingChecker hide_on_first_page: false kuralında ilk sayfa gizli ise uyarı, görünüyorsa başarı üretir', () => {
    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      pageNumberingEnabled: true,
      hideFirstPageNumber: false,
    });
    assert.ok(rules);

    const hiddenFirstPageState: DocumentAnalysisState = {
      fileInfo: {
        name: 'hidden.docx',
        pageNumbering: {
          position: 'bottom_center',
          style: 'arabic',
          hasNumberOnFirstPage: false,
        },
      },
    };
    const warnIssues = checkPageNumbering(hiddenFirstPageState, rules);
    const warn = warnIssues.find((i) => i.id === 'page_number_first_page_hidden_warn');
    assert.ok(warn);
    assert.equal(warn.category, 'page_numbering');
    assert.equal(warn.severity, 'warning');

    const shownFirstPageState: DocumentAnalysisState = {
      fileInfo: {
        name: 'shown.docx',
        pageNumbering: {
          position: 'bottom_center',
          style: 'arabic',
          hasNumberOnFirstPage: true,
        },
      },
    };
    const okIssues = checkPageNumbering(shownFirstPageState, rules);
    const ok = okIssues.find((i) => i.severity === 'success');
    assert.ok(ok);
    assert.equal(ok.category, 'page_numbering');
  });

  it('typographyChecker blok alıntı maddelerini visuals kategorisinde raporlar', () => {
    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      visualsEnabled: true,
      blockQuoteFontSizePt: 10,
      blockQuoteLeftIndentCm: 1.5,
    });
    assert.ok(rules);

    const noneState: DocumentAnalysisState = {
      fileInfo: {
        name: 'none.docx',
        blockQuotes: { count: 0 },
      },
    };
    const noneIssues = checkTypography(noneState, rules);
    const noneIssue = noneIssues.find((i) => i.id === 'blockquote_none_info');
    assert.ok(noneIssue);
    assert.equal(noneIssue.category, 'visuals');

    const diffState: DocumentAnalysisState = {
      fileInfo: {
        name: 'diff.docx',
        blockQuotes: { count: 2, fontSizePt: 12, leftIndentCm: 1.0 },
      },
    };
    const diffIssues = checkTypography(diffState, rules);
    const diffIssue = diffIssues.find((i) => i.id === 'blockquote_format_diff');
    assert.ok(diffIssue);
    assert.equal(diffIssue.category, 'visuals');

    const okState: DocumentAnalysisState = {
      fileInfo: {
        name: 'ok.docx',
        blockQuotes: { count: 2, fontSizePt: 10, leftIndentCm: 1.5 },
      },
    };
    const okIssues = checkTypography(okState, rules);
    const okIssue = okIssues.find((i) => i.id === 'blockquote_format_ok');
    assert.ok(okIssue);
    assert.equal(okIssue.category, 'visuals');
  });
});

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const ALIGN_LABELS: Record<string, string> = {
  both: 'İki Yana Yasla',
  justified: 'İki Yana Yasla',
  left: 'Sola Hizala',
  center: 'Ortala',
  right: 'Sağa Hizala',
};
const CASE_LABELS: Record<string, string> = {
  uppercase: 'TÜMÜ BÜYÜK',
  title_case: 'Baş Harfler Büyük',
  lowercase: 'küçük harf',
  mixed: 'Karma',
};

function buildHeadingXml(
  text: string,
  opts: { sizeHalfPt: number; bold: boolean; align?: string }
): string {
  const bXml = opts.bold ? '<w:b/>' : '<w:b w:val="0"/>';
  const jcXml = opts.align ? `<w:jc w:val="${opts.align}"/>` : '';
  return `<w:p>
    <w:pPr><w:pStyle w:val="Heading1"/>${jcXml}</w:pPr>
    <w:r><w:rPr>${bXml}<w:sz w:val="${opts.sizeHalfPt}"/><w:szCs w:val="${opts.sizeHalfPt}"/></w:rPr><w:t>${text}</w:t></w:r>
  </w:p>`;
}

describe('Orantılı Ciddiyet, Aykırı Değer Tespiti ve AutoFixer Regresyonları', () => {
  for (const faultyPosition of ['first', 'last'] as const) {
    it(`4 H1 başlıktan 1 tanesi hatalıysa (${faultyPosition}) orantılı warning üretir, tüm profilleri listeler ve AutoFix sonrası 0 uyarıya iner`, async () => {
      const validHeadings = [
        buildHeadingXml('1. GİRİŞ VE PROBLEM TANIMI', { sizeHalfPt: 28, bold: true, align: 'left' }),
        buildHeadingXml('2. LİTERATÜR TARAMASI', { sizeHalfPt: 28, bold: true, align: 'left' }),
        buildHeadingXml('3. ARAŞTIRMA YÖNTEMİ', { sizeHalfPt: 28, bold: true, align: 'left' }),
      ];
      const faultyHeading = buildHeadingXml('4. Bulgular ve tartisma', {
        sizeHalfPt: 24,
        bold: false,
        align: 'left',
      });

      const headingBlocks =
        faultyPosition === 'first'
          ? [faultyHeading, ...validHeadings]
          : [...validHeadings, faultyHeading];

      const docxBytes = createInMemoryDocx({
        documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
          <w:document xmlns:w="${W_NS}">
            <w:body>
              ${headingBlocks
                .map(
                  (h, idx) =>
                    `${h}<w:p><w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Bölüm ${idx + 1} için yeterli uzunlukta normal gövde metni paragrafı yer almaktadır.</w:t></w:r></w:p>`
                )
                .join('\n')}
            </w:body>
          </w:document>`,
      });

      const form: ManualRuleFormState = {
        ...EMPTY_MANUAL_RULE_FORM,
        protectFirstPage: false,
        headingsEnabled: true,
        headings: {
          ...EMPTY_MANUAL_RULE_FORM.headings,
          level_1: {
            ...EMPTY_MANUAL_RULE_FORM.headings.level_1,
            sizePt: 14,
            bold: true,
            caseType: 'uppercase',
          },
        },
      };
      const rules = compileManualRules(form)!;

      const parsed = await parseDocxFile(docxBytes);
      const h1s = (parsed.fileInfo.headings || []).filter((h) => h.level === 1);
      assert.equal(h1s.length, 4);

      const profileSummary = summarizeHeadingProfiles(h1s, ALIGN_LABELS, CASE_LABELS);
      assert.ok(profileSummary.includes('(3 adet)'), `3 adet profili görünmeli: ${profileSummary}`);
      assert.ok(profileSummary.includes('(1 adet)'), `1 adet profili görünmeli: ${profileSummary}`);
      assert.ok(profileSummary.includes('14 pt'), `14 pt görünmeli: ${profileSummary}`);
      assert.ok(profileSummary.includes('12 pt'), `12 pt görünmeli: ${profileSummary}`);

      const report = runDocumentAuditEngine(parsed, rules);
      const sizeIssue = report.issues.find((i) => i.id === 'heading_l1_size_error');
      const boldIssue = report.issues.find((i) => i.id === 'heading_l1_bold_error');
      const caseIssue = report.issues.find((i) => i.id === 'heading_l1_case_error');

      assert.ok(sizeIssue && boldIssue && caseIssue, 'Hatalı tek başlık tüm kurallarda yakalanmalı');
      assert.equal(sizeIssue.severity, 'warning');
      assert.equal(boldIssue.severity, 'warning');
      assert.equal(caseIssue.severity, 'warning');
      assert.equal(report.summaryStats.critical, 0, 'Çoğunluk doğruyken critical üretilmemeli');

      assert.ok(
        sizeIssue.actualValue.includes('14 pt (3 adet)') &&
          sizeIssue.actualValue.includes('12 pt (1 adet)'),
        `actualValue tüm boyutları sayılarıyla içermeli: ${sizeIssue.actualValue}`
      );
      assert.ok(
        boldIssue.actualValue.includes('Kalın (3 adet)') &&
          boldIssue.actualValue.includes('Normal (1 adet)'),
        `actualValue tüm kalınlıkları sayılarıyla içermeli: ${boldIssue.actualValue}`
      );
      assert.ok(
        caseIssue.actualValue.includes('TÜMÜ BÜYÜK (3 adet)') &&
          caseIssue.actualValue.includes('Karma (1 adet)'),
        `actualValue tüm harf düzenlerini sayılarıyla içermeli: ${caseIssue.actualValue}`
      );

      // Round-trip AutoFix -> Re-parse -> Re-audit: 0 critical, 0 warnings
      const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'h1.docx');
      const reparsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
      const postReport = runDocumentAuditEngine(reparsed, rules);
      assert.equal(postReport.summaryStats.critical, 0);
      assert.equal(postReport.summaryStats.warning, 0);
    });
  }

  it('Tablo yazı boyutu, dikey çizgi, eksik tablo başlığı ve tek aykırı dipnotu yakalar; AutoFix dipnotu 0 uyarıya indirir', async () => {
    const tblNoVerticalBorders = (sizeHalfPt: number, label: string) => `
      <w:tbl>
        <w:tblPr>
          <w:tblBorders>
            <w:top w:val="single" w:sz="4"/>
            <w:bottom w:val="single" w:sz="4"/>
            <w:insideH w:val="single" w:sz="4"/>
            <w:left w:val="none"/>
            <w:right w:val="none"/>
            <w:insideV w:val="none"/>
          </w:tblBorders>
        </w:tblPr>
        <w:tr><w:tc><w:p><w:r><w:rPr><w:sz w:val="${sizeHalfPt}"/></w:rPr><w:t>${label}</w:t></w:r></w:p></w:tc></w:tr>
      </w:tbl>`;

    const tblWithVerticalBorders = (sizeHalfPt: number, label: string) => `
      <w:tbl>
        <w:tblPr>
          <w:tblBorders>
            <w:top w:val="single" w:sz="4"/>
            <w:bottom w:val="single" w:sz="4"/>
            <w:left w:val="single" w:sz="4"/>
            <w:right w:val="single" w:sz="4"/>
            <w:insideV w:val="single" w:sz="4"/>
          </w:tblBorders>
        </w:tblPr>
        <w:tr><w:tc><w:p><w:r><w:rPr><w:sz w:val="${sizeHalfPt}"/></w:rPr><w:t>${label}</w:t></w:r></w:p></w:tc></w:tr>
      </w:tbl>`;

    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Tablo 1. Birinci Deney Özeti</w:t></w:r></w:p>
            ${tblNoVerticalBorders(20, 'Birinci tablo verisi')}
            <w:p><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Tablo 2. İkinci Deney Özeti</w:t></w:r></w:p>
            ${tblNoVerticalBorders(20, 'İkinci tablo verisi')}
            <w:p><w:r><w:t>Üçüncü tablo öncesinde başlık eklenmemiş normal bir gövde paragrafı bulunmaktadır.</w:t></w:r></w:p>
            ${tblWithVerticalBorders(24, 'Üçüncü tablo aykırı 12pt ve dikey çizgili')}
          </w:body>
        </w:document>`,
      footnotesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:footnotes xmlns:w="${W_NS}">
          <w:footnote w:id="-1" w:type="separator"><w:p><w:r><w:separator/></w:r></w:p></w:footnote>
          <w:footnote w:id="1"><w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Birinci dipnot on punto.</w:t></w:r></w:p></w:footnote>
          <w:footnote w:id="2"><w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>İkinci dipnot on punto.</w:t></w:r></w:p></w:footnote>
          <w:footnote w:id="3"><w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Üçüncü aykırı dipnot on iki punto.</w:t></w:r></w:p></w:footnote>
        </w:footnotes>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      visualsEnabled: true,
      tableFontSizePt: 10,
      tableVerticalBorders: 'forbid',
      tableCaptionPosition: 'above',
      footnoteFontSizePt: 10,
      footnoteLineSpacing: 1.0,
    };
    const rules = compileManualRules(form)!;

    const parsed = await parseDocxFile(docxBytes);
    const report = runDocumentAuditEngine(parsed, rules);

    const tblSizeIssue = report.issues.find((i) => i.id === 'table_font_size_diff');
    const tblBorderIssue = report.issues.find((i) => i.id === 'table_vertical_borders_error');
    const tblCapPosIssue = report.issues.find((i) => i.id === 'table_caption_pos_error');
    const fnIssue = report.issues.find((i) => i.id === 'footnote_size_error');

    assert.ok(tblSizeIssue, '1 aykırı 12pt tablo yakalanmalı');
    assert.equal(tblSizeIssue.severity, 'warning');
    assert.ok(
      tblSizeIssue.actualValue.includes('10 pt') && tblSizeIssue.actualValue.includes('12 pt'),
      `Tablo punto dağılımı listelenmeli: ${tblSizeIssue.actualValue}`
    );

    assert.ok(tblBorderIssue, '1 dikey çizgili tablo yakalanmalı');
    assert.equal(tblBorderIssue.severity, 'warning');
    assert.ok(
      tblBorderIssue.actualValue.includes('Dikey Çizgisiz (2 tablo)') &&
        tblBorderIssue.actualValue.includes('Dikey Çizgili (1 tablo)'),
      `Tablo çizgi dağılımı listelenmeli: ${tblBorderIssue.actualValue}`
    );

    assert.ok(tblCapPosIssue, '1 başlığı eksik tablo yakalanmalı');
    assert.equal(tblCapPosIssue.severity, 'warning');
    assert.ok(
      tblCapPosIssue.actualValue.includes('Üstte (2 adet)') &&
        tblCapPosIssue.actualValue.includes('Başlık Eksik (1 adet)'),
      `Tablo başlık konum dağılımı listelenmeli: ${tblCapPosIssue.actualValue}`
    );

    assert.ok(fnIssue, '1 aykırı 12pt dipnot yakalanmalı');
    assert.equal(fnIssue.severity, 'warning');
    assert.ok(
      fnIssue.actualValue.includes('10 pt (2 adet)') &&
        fnIssue.actualValue.includes('12 pt (1 adet)'),
      `Dipnot punto dağılımı listelenmeli: ${fnIssue.actualValue}`
    );

    // AutoFix fixes footnotes, table font size, and vertical borders
    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'visuals.docx');
    const reparsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const fnOnlyRules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      footnoteFontSizePt: 10,
      footnoteLineSpacing: 1.0,
    })!;
    const fnPostReport = runDocumentAuditEngine(reparsed, fnOnlyRules);
    assert.equal(fnPostReport.summaryStats.warning, 0);
    assert.equal(fnPostReport.summaryStats.critical, 0);

    // Zero captions on document with tables must emit table_caption_missing_warn
    const noCapDoc = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            ${tblNoVerticalBorders(20, 'Başlıksız tablo verisi')}
          </w:body>
        </w:document>`,
    });
    const parsedNoCap = await parseDocxFile(noCapDoc);
    const noCapReport = runDocumentAuditEngine(parsedNoCap, rules);
    const missingCapWarn = noCapReport.issues.find((i) => i.id === 'table_caption_missing_warn');
    assert.ok(missingCapWarn, 'Hiç tablo başlığı yoksa table_caption_missing_warn üretilmeli');
    assert.equal(missingCapWarn.severity, 'warning');
  });

  it('Kaynakça asılı girinti (hanging indent) paragraflarını blok alıntı olarak 10 pt küçültmez', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p>
              <w:pPr><w:ind w:left="720" w:hanging="720"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Yılmaz, A. (2024). Akademik Yazım ve Kaynakça Standartları Üzerine Kapsamlı Bir İnceleme. Ankara: Üniversite Yayınları.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:ind w:left="851"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Bu paragraf asılı girinti olmadan soldan bir buçuk santimetre girintili gerçek bir uzun doğrudan blok alıntı metnidir.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      fontSizePt: 12,
      visualsEnabled: true,
      blockQuoteFontSizePt: 10,
      blockQuoteLeftIndentCm: 1.5,
    };
    const rules = compileManualRules(form)!;

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'kaynakca.docx');
    const reparsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());

    // Only the true block quote (not the hanging-indent bibliography entry) should be counted as a block quote
    assert.equal(reparsed.fileInfo.blockQuotes?.count, 1);
    assert.equal(reparsed.fileInfo.blockQuotes?.fontSizePt, 10);
    // Bibliography entry stays 12 pt body text
    assert.equal(reparsed.fileInfo.detectedFontSizePt, 12);

    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);
    const fixedDocXml = await fixedZip.file('word/document.xml')?.async('text');
    assert.ok(fixedDocXml);
    const bibParagraphMatch = fixedDocXml.match(/<w:p>[\s\S]*?Yılmaz, A\.[\s\S]*?<\/w:p>/);
    assert.ok(bibParagraphMatch, 'Kaynakça paragrafı XML içinde bulunmalı');
    assert.ok(
      bibParagraphMatch[0].includes('w:val="24"'),
      `Kaynakça paragrafı 12 pt (w:val="24") kalmalı: ${bibParagraphMatch[0]}`
    );
    assert.ok(
      !bibParagraphMatch[0].includes('w:val="20"'),
      `Kaynakça paragrafı 10 pt (w:val="20") yapılmamalı: ${bibParagraphMatch[0]}`
    );
  });

  it('firstLineIndentCm: 0 kuralında özel stilden gelen w:firstLine değerini açık w:firstLine="0" ile sıfırlar', async () => {
    const docxBytes = createInMemoryDocx({
      stylesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="${W_NS}">
          <w:style w:type="paragraph" w:styleId="CustomBody">
            <w:name w:val="Custom Body"/>
            <w:pPr><w:ind w:firstLine="709"/></w:pPr>
          </w:style>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="CustomBody"/></w:pPr>
              <w:r><w:t>Özel paragraf stilinden ilk satır girintisi devralan standart gövde metni paragrafı burada yer almaktadır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      firstLineIndentCm: 0,
    })!;

    const beforeParsed = await parseDocxFile(docxBytes);
    assert.ok((beforeParsed.fileInfo.detectedFirstLineIndentCm ?? 0) > 1.0);

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'indent0.docx');
    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);
    const fixedDocXml = await fixedZip.file('word/document.xml')?.async('text');
    assert.ok(fixedDocXml && fixedDocXml.includes('w:firstLine="0"'), 'Açık w:firstLine="0" yazılmalı');

    const reparsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    assert.equal(reparsed.fileInfo.detectedFirstLineIndentCm, 0);
  });

  it('Heading page_break_before: false kuralında Heading1 stilinden gelen sayfa sonunu yakalar ve w:val="0" ile onarır', async () => {
    const docxBytes = createInMemoryDocx({
      stylesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="${W_NS}">
          <w:style w:type="paragraph" w:styleId="Heading1">
            <w:name w:val="heading 1"/>
            <w:pPr><w:pageBreakBefore/></w:pPr>
          </w:style>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>1. GİRİŞ</w:t></w:r></w:p>
            <w:p><w:r><w:t>Birinci bölüm metni burada yeterli uzunlukta devam etmektedir.</w:t></w:r></w:p>
            <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>2. YÖNTEM</w:t></w:r></w:p>
            <w:p><w:r><w:t>İkinci bölüm metni burada yeterli uzunlukta devam etmektedir.</w:t></w:r></w:p>
          </w:body>
        </w:document>`,
    });

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      headingsEnabled: true,
      headings: {
        ...EMPTY_MANUAL_RULE_FORM.headings,
        level_1: {
          ...EMPTY_MANUAL_RULE_FORM.headings.level_1,
          pageBreakBefore: false,
        },
      },
    })!;

    const beforeParsed = await parseDocxFile(docxBytes);
    const beforeReport = runDocumentAuditEngine(beforeParsed, rules);
    const forbiddenIssue = beforeReport.issues.find(
      (i) => i.id === 'heading_l1_page_break_forbidden_error'
    );
    assert.ok(forbiddenIssue, 'Heading1 stilinden kalıtılan pageBreakBefore ihlal olarak yakalanmalı');
    assert.equal(forbiddenIssue.severity, 'warning');

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'nopb.docx');
    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);
    const fixedDocXml = await fixedZip.file('word/document.xml')?.async('text');
    assert.ok(
      fixedDocXml && fixedDocXml.includes('w:pageBreakBefore w:val="0"'),
      'Başlık paragrafına açık <w:pageBreakBefore w:val="0"/> yazılmalı'
    );

    const reparsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    const afterReport = runDocumentAuditEngine(reparsed, rules);
    assert.equal(afterReport.summaryStats.warning, 0);
    assert.equal(afterReport.summaryStats.critical, 0);
  });

  it('Tablo hücresi özel stilinden gelen izin verilmeyen fontu (Calibri) Times New Roman olarak düzeltir', async () => {
    const docxBytes = createInMemoryDocx({
      stylesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="${W_NS}">
          <w:docDefaults>
            <w:rPrDefault>
              <w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/></w:rPr>
            </w:rPrDefault>
          </w:docDefaults>
          <w:style w:type="paragraph" w:styleId="TableCellCustom">
            <w:name w:val="Table Cell Custom"/>
            <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/></w:rPr>
          </w:style>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:tbl>
              <w:tr>
                <w:tc>
                  <w:p>
                    <w:pPr><w:pStyle w:val="TableCellCustom"/></w:pPr>
                    <w:r><w:t>Özel stilden Calibri alan tablo hücresi metni</w:t></w:r>
                  </w:p>
                </w:tc>
              </w:tr>
            </w:tbl>
          </w:body>
        </w:document>`,
    });

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      allowedFonts: ['Times New Roman'],
    })!;

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'tblfont.docx');
    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);
    const fixedDocXml = await fixedZip.file('word/document.xml')?.async('text');
    assert.ok(fixedDocXml);
    const cellRunMatch = fixedDocXml.match(/<w:r>[\s\S]*?Calibri alan tablo[\s\S]*?<\/w:r>/);
    assert.ok(cellRunMatch, 'Tablo hücresi run öğesi bulunmalı');
    assert.ok(
      cellRunMatch[0].includes('Times New Roman'),
      `Tablo hücresi run fontu Times New Roman yapılmalı: ${cellRunMatch[0]}`
    );
  });

  it('Son paragrafında sayfa sonu bulunan tek sayfalık belgede protect_first_page: true iken belgeyi atlamaz ve düzeltir', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p>
              <w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="20"/></w:rPr><w:t>Bu tek sayfalık belgenin ilk paragrafı olup on punto Arial yazı tipiyle yazılmıştır.</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="20"/></w:rPr><w:t>Bu da aynı sayfanın ikinci ve son paragrafıdır, sonunda yalnızca boş bir sayfa sonu vardır.</w:t><w:br w:type="page"/></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: true,
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
    })!;

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'singlepage.docx');
    const reparsed = await parseDocxFile(await fixed.fixedBlob.arrayBuffer());
    assert.equal(reparsed.fileInfo.detectedFontFamily, 'Times New Roman');
    assert.equal(reparsed.fileInfo.detectedFontSizePt, 12);

    const postReport = runDocumentAuditEngine(reparsed, rules);
    assert.equal(postReport.summaryStats.critical, 0);
    assert.equal(postReport.summaryStats.warning, 0);
  });

  it('formatCountedValues tek ve çoklu dağılımları doğru biçimlendirir', () => {
    assert.equal(
      formatCountedValues([{ value: 12, count: 5 }], (v) => `${v} pt`, 'paragraf'),
      '12 pt'
    );
    assert.equal(
      formatCountedValues([{ value: 12, count: 5 }], (v) => `${v} pt`, 'paragraf', true),
      '12 pt (5 paragraf)'
    );
    assert.equal(
      formatCountedValues(
        [
          { value: 11, count: 2 },
          { value: 12, count: 40 },
        ],
        (v) => `${v} pt`,
        'paragraf'
      ),
      '12 pt (40 paragraf), 11 pt (2 paragraf)'
    );
  });

  it('buildCountedValueItems tekil/çoklu sıralama ve matchState (match/mismatch/neutral) üretir', () => {
    assert.deepEqual(buildCountedValueItems(undefined, (v) => `${v} pt`), []);
    assert.deepEqual(buildCountedValueItems([], (v) => `${v} pt`), []);

    assert.deepEqual(
      buildCountedValueItems([{ value: 12, count: 5 }], (v) => `${v} pt`, 'paragraf'),
      [{ text: '12 pt', matchState: 'neutral' }]
    );

    assert.deepEqual(
      buildCountedValueItems([{ value: 12, count: 5 }], (v) => `${v} pt`, 'paragraf', {
        alwaysIncludeCountForSingle: true,
        isMatch: (v) => v === 12,
      }),
      [{ text: '12 pt (5 paragraf)', matchState: 'match' }]
    );

    assert.deepEqual(
      buildCountedValueItems(
        [
          { value: 11, count: 2 },
          { value: 12, count: 40 },
          { value: 10, count: 5 },
        ],
        (v) => `${v} pt`,
        'paragraf',
        { isMatch: (v) => v === 12 }
      ),
      [
        { text: '12 pt (40 paragraf)', matchState: 'match' },
        { text: '10 pt (5 paragraf)', matchState: 'mismatch' },
        { text: '11 pt (2 paragraf)', matchState: 'mismatch' },
      ]
    );
  });

  it('buildHeadingProfileItems profilleri sayıya göre sıralar ve grup içi ihlalleri mismatch işaretler', () => {
    assert.deepEqual(buildHeadingProfileItems([], ALIGN_LABELS, CASE_LABELS), []);

    const headings = [
      {
        level: 1,
        text: '1. GİRİŞ',
        fontSizePt: 14,
        bold: true,
        alignment: 'left',
        caseType: 'uppercase' as const,
        spaceBeforePt: 12,
      },
      {
        level: 1,
        text: '2. YÖNTEM',
        fontSizePt: 14,
        bold: true,
        alignment: 'left',
        caseType: 'uppercase' as const,
        spaceBeforePt: 6, // aynı profil etiketinde gizli sapma
      },
      {
        level: 1,
        text: '3. Bulgular',
        fontSizePt: 12,
        bold: false,
        alignment: 'center',
        caseType: 'title_case' as const,
        spaceBeforePt: 12,
      },
    ];

    assert.deepEqual(buildHeadingProfileItems(headings, ALIGN_LABELS, CASE_LABELS), [
      {
        text: '14 pt · Kalın · Sola Hizala · TÜMÜ BÜYÜK (2 adet)',
        matchState: 'neutral',
      },
      {
        text: '12 pt · Normal · Ortala · Baş Harfler Büyük (1 adet)',
        matchState: 'neutral',
      },
    ]);

    assert.deepEqual(
      buildHeadingProfileItems(
        headings,
        ALIGN_LABELS,
        CASE_LABELS,
        (h) => h.fontSizePt === 14 && h.bold === true && (h.spaceBeforePt ?? 12) === 12
      ),
      [
        {
          text: '14 pt · Kalın · Sola Hizala · TÜMÜ BÜYÜK (2 adet)',
          matchState: 'mismatch',
        },
        {
          text: '12 pt · Normal · Ortala · Baş Harfler Büyük (1 adet)',
          matchState: 'mismatch',
        },
      ]
    );

    assert.deepEqual(
      buildHeadingProfileItems(
        headings,
        ALIGN_LABELS,
        CASE_LABELS,
        (h) => h.fontSizePt === 14
      ),
      [
        {
          text: '14 pt · Kalın · Sola Hizala · TÜMÜ BÜYÜK (2 adet)',
          matchState: 'match',
        },
        {
          text: '12 pt · Normal · Ortala · Baş Harfler Büyük (1 adet)',
          matchState: 'mismatch',
        },
      ]
    );
  });

  it('runDocumentAuditEngine çoklu dağılım içeren kurallarda actualItems dizisini adet ve matchState ile doldurur', () => {
    const state: DocumentAnalysisState = {
      fileInfo: {
        name: 'multi-dist.docx',
        detectedPaperSize: 'A4',
        detectedOrientation: 'portrait',
        detectedFontFamily: 'Times New Roman',
        detectedFontSizePt: 12,
        detectedMarginsMm: { top: 25, bottom: 25, left: 30, right: 25, header: 15, footer: 15, gutter: 0 },
        sectionSetupConsistency: {
          allSections: {
            sectionCount: 3,
            paperSizes: [{ value: 'A4', count: 3 }],
            orientations: [{ value: 'portrait', count: 3 }],
            marginsMm: {
              top: [{ value: 25, count: 3 }],
              bottom: [{ value: 25, count: 3 }],
              left: [
                { value: 30, count: 2 },
                { value: 20, count: 1, sampleText: 'Bölüm 3' },
              ],
              right: [{ value: 25, count: 3 }],
              header: [{ value: 15, count: 3 }],
              footer: [{ value: 15, count: 3 }],
              gutter: [{ value: 0, count: 3 }],
            },
          },
        },
        typographyConsistency: {
          allBody: {
            bodyParagraphCount: 12,
            fontFamilies: [
              { value: 'Times New Roman', paragraphCount: 10, charCount: 1000 },
              { value: 'Calibri', paragraphCount: 2, charCount: 200, sampleText: 'Aykırı paragraf' },
            ],
            fontSizesPt: [
              { value: 12, paragraphCount: 10, charCount: 1000 },
              { value: 11, paragraphCount: 2, charCount: 200, sampleText: 'Küçük paragraf' },
            ],
            lineSpacings: [{ value: 1.5, paragraphCount: 12, charCount: 1200 }],
            spaceBeforePts: [{ value: 0, paragraphCount: 12, charCount: 1200 }],
            spaceAfterPts: [{ value: 6, paragraphCount: 12, charCount: 1200 }],
            firstLineIndentsCm: [{ value: 1.25, paragraphCount: 12, charCount: 1200 }],
            alignments: [{ value: 'both', paragraphCount: 12, charCount: 1200 }],
          },
        },
        headings: [
          { level: 1, text: '1. GİRİŞ', fontSizePt: 14, bold: true, caseType: 'uppercase' },
          { level: 1, text: '2. YÖNTEM', fontSizePt: 14, bold: true, caseType: 'uppercase' },
          { level: 1, text: '3. bulgular', fontSizePt: 12, bold: false, caseType: 'lowercase' },
        ],
        tables: {
          count: 3,
          withVerticalBordersCount: 1,
          withoutVerticalBordersCount: 2,
          fontSizePt: 10,
          fontSizeDistribution: [
            { value: 10, count: 2 },
            { value: 12, count: 1 },
          ],
          captionPositionCounts: { above: 2, below: 0, missing: 1 },
        },
        footnotes: {
          count: 3,
          fontSizePt: 10,
          lineSpacing: 1.0,
          sizeDistribution: [
            { value: 10, count: 2 },
            { value: 12, count: 1 },
          ],
          lineSpacingDistribution: [{ value: 1.0, count: 3 }],
        },
        blockQuotes: {
          count: 2,
          fontSizePt: 10,
          lineSpacing: 1.0,
          leftIndentCm: 1.5,
          sizeDistribution: [{ value: 10, count: 2 }],
          lineSpacingDistribution: [
            { value: 1.0, count: 1 },
            { value: 1.5, count: 1 },
          ],
          leftIndentDistribution: [{ value: 1.5, count: 2 }],
        },
      },
    };

    const rules = compileManualRules({
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      marginLeftMm: 30,
      allowedFonts: ['Times New Roman'],
      fontSizePt: 12,
      headingsEnabled: true,
      headings: {
        ...EMPTY_MANUAL_RULE_FORM.headings,
        level_1: {
          ...EMPTY_MANUAL_RULE_FORM.headings.level_1,
          sizePt: 14,
          bold: true,
          caseType: 'uppercase',
        },
      },
      visualsEnabled: true,
      tableVerticalBorders: 'forbid',
      tableFontSizePt: 10,
      tableCaptionPosition: 'above',
      footnoteFontSizePt: 10,
      footnoteLineSpacing: 1.0,
      blockQuoteFontSizePt: 10,
      blockQuoteLineSpacing: 1.0,
      blockQuoteLeftIndentCm: 1.5,
    })!;

    const report = runDocumentAuditEngine(state, rules);

    const leftMarginIssue = report.issues.find((i) => i.id === 'margin_left_error');
    assert.ok(leftMarginIssue);
    assert.deepEqual(leftMarginIssue.actualItems, [
      { text: '30 mm (2 bölüm)', matchState: 'match' },
      { text: '20 mm (1 bölüm)', matchState: 'mismatch' },
    ]);
    assert.ok(!leftMarginIssue.description.includes('Algılanan:'));

    const fontFamilyIssue = report.issues.find((i) => i.id === 'font_family_outlier_error');
    assert.ok(fontFamilyIssue);
    assert.deepEqual(fontFamilyIssue.actualItems, [
      { text: 'Times New Roman (10 paragraf)', matchState: 'match' },
      { text: 'Calibri (2 paragraf)', matchState: 'mismatch' },
    ]);

    const fontSizeIssue = report.issues.find((i) => i.id === 'font_size_outlier_error');
    assert.ok(fontSizeIssue);
    assert.deepEqual(fontSizeIssue.actualItems, [
      { text: '12 pt (10 paragraf)', matchState: 'match' },
      { text: '11 pt (2 paragraf)', matchState: 'mismatch' },
    ]);

    const h1SizeIssue = report.issues.find((i) => i.id === 'heading_l1_size_error');
    assert.ok(h1SizeIssue);
    assert.deepEqual(h1SizeIssue.actualItems, [
      { text: '14 pt (2 adet)', matchState: 'match' },
      { text: '12 pt (1 adet)', matchState: 'mismatch' },
    ]);

    const tblBordersIssue = report.issues.find((i) => i.id === 'table_vertical_borders_error');
    assert.ok(tblBordersIssue);
    assert.deepEqual(tblBordersIssue.actualItems, [
      { text: 'Dikey Çizgisiz (2 tablo)', matchState: 'match' },
      { text: 'Dikey Çizgili (1 tablo)', matchState: 'mismatch' },
    ]);

    const tblSizeIssue = report.issues.find((i) => i.id === 'table_font_size_diff');
    assert.ok(tblSizeIssue);
    assert.deepEqual(tblSizeIssue.actualItems, [
      { text: '10 pt (2 tablo)', matchState: 'match' },
      { text: '12 pt (1 tablo)', matchState: 'mismatch' },
    ]);
    assert.ok(!tblSizeIssue.description.includes('Algılanan:'));

    const fnIssue = report.issues.find((i) => i.id === 'footnote_size_error');
    assert.ok(fnIssue);
    assert.deepEqual(fnIssue.actualItems, [
      { text: 'Yazı Boyutu: 10 pt (2 dipnot)', matchState: 'match' },
      { text: 'Yazı Boyutu: 12 pt (1 dipnot)', matchState: 'mismatch' },
      { text: 'Satır Aralığı: 1 satır', matchState: 'match' },
    ]);
    assert.ok(!fnIssue.description.includes('Algılanan:'));

    const bqIssue = report.issues.find((i) => i.id === 'blockquote_format_diff');
    assert.ok(bqIssue);
    assert.deepEqual(bqIssue.actualItems, [
      { text: 'Yazı Boyutu: 10 pt', matchState: 'match' },
      { text: 'Satır Aralığı: 1 satır (1 alıntı)', matchState: 'match' },
      { text: 'Satır Aralığı: 1.5 satır (1 alıntı)', matchState: 'mismatch' },
      { text: 'Sol Girinti: 1.5 cm', matchState: 'match' },
    ]);
    assert.ok(!bqIssue.description.includes('Algılanan:'));
  });
});
