import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile } from '../core/parser/openXmlParser';
import { parseStylesXml } from '../core/parser/styleResolver';
import { checkPageNumbering } from '../core/auditor/numberingChecker';
import { checkTypography } from '../core/auditor/typographyChecker';
import { compileManualRules } from '../core/rules/ruleCompiler';
import {
  EMPTY_MANUAL_RULE_FORM,
  DocumentAnalysisState,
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
