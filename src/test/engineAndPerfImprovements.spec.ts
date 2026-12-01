import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { parseDocxFile } from '../core/parser/openXmlParser';
import { DocxZip } from '../core/parser/DocxZip';
import { compileManualRules, countActiveRules } from '../core/rules/ruleCompiler';
import { runDocumentAuditEngine } from '../core/auditor';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import { migratePersistedRuleForm } from '../store/useDocumentStore';
import { EMPTY_MANUAL_RULE_FORM, ManualRuleFormState } from '../types/document';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

describe('Kayıpsız OpenXML Motoru, 05 Modülü ve Depolama Geçişi', () => {
  it('üst/altbilgi metnini koruyarak yalnızca PAGE alanını taşır ve ilk sayfa logosunu silmez', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}">
          <w:body>
            <w:p><w:r><w:t>Kapak sayfası içeriği</w:t></w:r></w:p>
            <w:p><w:r><w:t>Gövde metni paragrafı yeterli uzunlukta devam ediyor.</w:t></w:r></w:p>
            <w:sectPr>
              <w:headerReference w:type="default" r:id="rId5"/>
              <w:headerReference w:type="first" r:id="rId6"/>
              <w:footerReference w:type="default" r:id="rId4"/>
              <w:titlePg/>
            </w:sectPr>
          </w:body>
        </w:document>`,
      header1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:hdr xmlns:w="${W_NS}">
          <w:p>
            <w:pPr><w:jc w:val="right"/></w:pPr>
            <w:r><w:t>T.C. ÖRNEK ÜNİVERSİTESİ</w:t></w:r>
            <w:r><w:tab/></w:r>
            <w:r><w:fldChar w:fldCharType="begin"/></w:r>
            <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
            <w:r><w:fldChar w:fldCharType="separate"/></w:r>
            <w:r><w:t>1</w:t></w:r>
            <w:r><w:fldChar w:fldCharType="end"/></w:r>
          </w:p>
        </w:hdr>`,
      footer1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:ftr xmlns:w="${W_NS}">
          <w:p><w:r><w:t>Gizli Kurumsal Altbilgi</w:t></w:r></w:p>
        </w:ftr>`,
      extraFiles: {
        'word/header_first.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
          <w:hdr xmlns:w="${W_NS}">
            <w:p>
              <w:r><w:t>KAPAK KURUM BAŞLIĞI</w:t></w:r>
              <w:r><w:tab/></w:r>
              <w:r><w:fldChar w:fldCharType="begin"/></w:r>
              <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
              <w:r><w:fldChar w:fldCharType="separate"/></w:r>
              <w:r><w:t>1</w:t></w:r>
              <w:r><w:fldChar w:fldCharType="end"/></w:r>
            </w:p>
          </w:hdr>`,
        'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
          <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
            <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
            <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
            <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
            <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header_first.xml"/>
          </Relationships>`,
      },
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      pageNumberingEnabled: true,
      pageNumberPosition: 'bottom_center',
      hideFirstPageNumber: true,
    };
    const rules = compileManualRules(form)!;

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'tez.docx');
    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);

    const headerXml = await fixedZip.file('word/header1.xml')?.async('text');
    const firstHeaderXml = await fixedZip.file('word/header_first.xml')?.async('text');
    const footerXml = await fixedZip.file('word/footer1.xml')?.async('text');
    const docXml = await fixedZip.file('word/document.xml')?.async('text');

    assert.ok(headerXml && headerXml.includes('T.C. ÖRNEK ÜNİVERSİTESİ'), 'Üstbilgi metni korunmalı');
    assert.ok(headerXml && !/\bPAGE\b/i.test(headerXml), 'Üstbilgideki PAGE alanı temizlenmeli');
    assert.ok(docXml && docXml.includes('r:id="rId5"'), 'Üstbilgi referansı korunmalı');

    assert.ok(firstHeaderXml && firstHeaderXml.includes('KAPAK KURUM BAŞLIĞI'), 'İlk sayfa üstbilgi metni korunmalı');
    assert.ok(firstHeaderXml && !/\bPAGE\b/i.test(firstHeaderXml), 'İlk sayfa üstbilgisindeki PAGE temizlenmeli');
    assert.ok(docXml && docXml.includes('r:id="rId6"'), 'İlk sayfa üstbilgi referansı korunmalı');

    assert.ok(footerXml && footerXml.includes('Gizli Kurumsal Altbilgi'), 'Mevcut altbilgi metni korunmalı');
    assert.ok(footerXml && /\bPAGE\b/i.test(footerXml), 'Altbilgiye PAGE alanı eklenmeli');

    const reparsed = await parseDocxFile(fixed.fixedBlob);
    assert.equal(reparsed.fileInfo.pageNumbering?.position, 'bottom_center');
    assert.equal(reparsed.fileInfo.pageNumbering?.hasNumberOnFirstPage, false);
  });

  it('bitişik tablo ve şekil başlıklarını hedef konuma taşır, iki tablo arasındaki belirsiz başlığa dokunmaz', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p><w:r><w:t>Giriş paragrafı buradadır.</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Tablo 1 Hücre</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
            <w:p><w:r><w:t>Tablo 1.1: Deney Bulguları</w:t></w:r></w:p>
            <w:p><w:r><w:t>Ara açıklama paragrafı.</w:t></w:r></w:p>
            <w:p><w:r><w:t>Şekil 2.1: Sistem Mimarisi</w:t></w:r></w:p>
            <w:p><w:r><w:drawing/></w:r></w:p>
            <w:p><w:r><w:t>İkinci ara paragraf.</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Tablo 2 Hücre</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
            <w:p><w:r><w:t>Tablo 3.1: Belirsiz Aradaki Başlık</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Tablo 3 Hücre</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
          </w:body>
        </w:document>`,
    });

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      visualsEnabled: true,
      tableCaptionPosition: 'above',
      figureCaptionPosition: 'below',
    };
    const rules = compileManualRules(form)!;

    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'rapor.docx');
    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);
    const docXml = (await fixedZip.file('word/document.xml')?.async('text')) || '';

    const idxTablo1Cap = docXml.indexOf('Tablo 1.1: Deney Bulguları');
    const idxTablo1Cell = docXml.indexOf('Tablo 1 Hücre');
    assert.ok(idxTablo1Cap > -1 && idxTablo1Cap < idxTablo1Cell, 'Tablo 1.1 başlığı Tablo 1 üstüne taşınmalı');

    const idxFigCap = docXml.indexOf('Şekil 2.1: Sistem Mimarisi');
    const idxDrawing = docXml.indexOf('<w:drawing');
    assert.ok(idxDrawing > -1 && idxFigCap > idxDrawing, 'Şekil 2.1 başlığı çizimin altına taşınmalı');

    const idxTablo2Cell = docXml.indexOf('Tablo 2 Hücre');
    const idxAmbigCap = docXml.indexOf('Tablo 3.1: Belirsiz Aradaki Başlık');
    const idxTablo3Cell = docXml.indexOf('Tablo 3 Hücre');
    assert.ok(
      idxTablo2Cell < idxAmbigCap && idxAmbigCap < idxTablo3Cell,
      'İki tablo arasındaki belirsiz başlık yerinde kalmalı'
    );

    const reparsed = await parseDocxFile(fixed.fixedBlob);
    assert.equal(reparsed.fileInfo.tables?.captionPosition, 'above');
    assert.equal(reparsed.fileInfo.figures?.captionPosition, 'below');
  });

  it('05 modülünde tablo ve şekil başlık puntosunu ayrı denetler; blok alıntı satır aralığını boşken korur, girildiğinde düzeltir', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>Tablo 1: Sonuçlar</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Veri</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
            <w:p><w:r><w:drawing/></w:r></w:p>
            <w:p><w:r><w:rPr><w:sz w:val="26"/></w:rPr><w:t>Şekil 1: Akış Diyagramı</w:t></w:r></w:p>
            <w:p>
              <w:pPr>
                <w:ind w:left="720"/>
                <w:spacing w:line="360" w:lineRule="auto"/>
              </w:pPr>
              <w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Bu uzun bir blok alıntı metnidir ve doğrudan alıntı biçimlendirme kurallarını test etmek için yeterli uzunluktadır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
    });

    const parsed = await parseDocxFile(docxBytes);
    assert.equal(parsed.fileInfo.tables?.captionFontSizePt, 11);
    assert.equal(parsed.fileInfo.figures?.captionFontSizePt, 13);
    assert.equal(parsed.fileInfo.blockQuotes?.lineSpacing, 1.5);

    // 1. Ayrı tablo/şekil başlık puntosu denetimi + boş blok alıntı satır aralığında mevcut 1.5 değerinin korunması
    const formKeepBqSpacing: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      visualsEnabled: true,
      tableCaptionFontSizePt: 11,
      figureCaptionFontSizePt: 10,
      blockQuoteFontSizePt: 11,
      blockQuoteLineSpacing: '',
    };
    assert.equal(countActiveRules(formKeepBqSpacing), 3);
    const rulesKeep = compileManualRules(formKeepBqSpacing)!;
    const reportKeep = runDocumentAuditEngine({ fileInfo: parsed.fileInfo, extractedText: parsed.text }, rulesKeep);

    assert.ok(reportKeep.issues.some((i) => i.id === 'table_caption_font_size_ok'));
    assert.ok(reportKeep.issues.some((i) => i.id === 'figure_caption_font_size_diff'));

    const fixedKeep = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rulesKeep, 'bq1.docx');
    const parsedAfterKeep = await parseDocxFile(fixedKeep.fixedBlob);
    assert.equal(parsedAfterKeep.fileInfo.blockQuotes?.fontSizePt, 11);
    assert.equal(
      parsedAfterKeep.fileInfo.blockQuotes?.lineSpacing,
      1.5,
      'Blok alıntı satır aralığı kuralı boşken mevcut 1.5 satır aralığı korunmalı'
    );
    assert.equal(parsedAfterKeep.fileInfo.figures?.captionFontSizePt, 10);

    // 2. Blok alıntı satır aralığı 1.0 girildiğinde hem denetim hem düzeltme çalışmalı
    const formEnforceBqSpacing: ManualRuleFormState = {
      ...formKeepBqSpacing,
      blockQuoteLineSpacing: 1.0,
    };
    assert.equal(countActiveRules(formEnforceBqSpacing), 4);
    const rulesEnforce = compileManualRules(formEnforceBqSpacing)!;
    const reportBefore = runDocumentAuditEngine(
      { fileInfo: parsedAfterKeep.fileInfo, extractedText: parsedAfterKeep.text },
      rulesEnforce
    );
    assert.ok(reportBefore.issues.some((i) => i.id === 'blockquote_format_diff'));

    const fixedEnforce = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rulesEnforce, 'bq2.docx');
    const parsedAfterEnforce = await parseDocxFile(fixedEnforce.fixedBlob);
    assert.equal(parsedAfterEnforce.fileInfo.blockQuotes?.lineSpacing, 1.0);
    const reportAfter = runDocumentAuditEngine(
      { fileInfo: parsedAfterEnforce.fileInfo, extractedText: parsedAfterEnforce.text },
      rulesEnforce
    );
    assert.ok(reportAfter.issues.some((i) => i.id === 'blockquote_format_ok'));
  });

  it('ECMA-376 rPr/tblPr sıralamasını, w:val="0" kalıtsal bold kapatmayı, dipnot ayırıcı korumasını ve çoklu w:br sayfa sonunu doğrular', async () => {
    const docxBytes = createInMemoryDocx({
      stylesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="${W_NS}">
          <w:style w:type="paragraph" w:styleId="CustomBoldBase">
            <w:name w:val="CustomBoldBase"/>
            <w:rPr><w:b/></w:rPr>
          </w:style>
          <w:style w:type="paragraph" w:styleId="Heading2">
            <w:name w:val="heading 2"/>
            <w:basedOn w:val="CustomBoldBase"/>
            <w:pPr><w:outlineLvl w:val="1"/></w:pPr>
          </w:style>
        </w:styles>`,
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="${W_NS}">
          <w:body>
            <w:p>
              <w:r>
                <w:t>Önceki sayfa metni</w:t>
                <w:br/>
                <w:br w:type="page"/>
              </w:r>
            </w:p>
            <w:p/>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
              <w:r><w:rPr><w:sz w:val="28"/></w:rPr><w:t>2.1. Alt Başlık</w:t></w:r>
            </w:p>
            <w:tbl>
              <w:tblPr><w:tblLook w:val="04A0"/></w:tblPr>
              <w:tr><w:tc><w:p><w:r><w:t>Hücre</w:t></w:r></w:p></w:tc></w:tr>
            </w:tbl>
          </w:body>
        </w:document>`,
      footnotesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:footnotes xmlns:w="${W_NS}">
          <w:footnote w:type="separator" w:id="-1">
            <w:p><w:r><w:separator/></w:r></w:p>
          </w:footnote>
          <w:footnote w:type="continuationSeparator" w:id="0">
            <w:p><w:r><w:continuationSeparator/></w:r></w:p>
          </w:footnote>
          <w:footnote w:id="1">
            <w:p><w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>Gerçek dipnot metni.</w:t></w:r></w:p>
          </w:footnote>
        </w:footnotes>`,
    });

    // Çoklu <w:br> + boş paragraf sonrası sayfa sonu tespiti
    const initialParsed = await parseDocxFile(docxBytes);
    assert.equal(initialParsed.fileInfo.headings?.[0]?.pageBreakBefore, true);

    const form: ManualRuleFormState = {
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
      allowedFonts: ['Times New Roman'],
      footnoteFontSizePt: 10,
      footnoteLineSpacing: 1.0,
      headingsEnabled: true,
      headings: {
        ...EMPTY_MANUAL_RULE_FORM.headings,
        level_2: {
          ...EMPTY_MANUAL_RULE_FORM.headings.level_2,
          bold: false,
          sizePt: 12,
        },
      },
      visualsEnabled: true,
      tableVerticalBorders: 'forbid',
    };
    const rules = compileManualRules(form)!;
    const fixed = await autoFixDocxWithRules(docxBytes.buffer as ArrayBuffer, rules, 'schema.docx');

    // 1. Kalıtsal bold: false -> w:val="0" ile gerçekten kapanmalı
    const reparsed = await parseDocxFile(fixed.fixedBlob);
    assert.equal(reparsed.fileInfo.headings?.[0]?.bold, false);

    const fixedZip = await DocxZip.loadAsync(fixed.fixedBlob);
    const docXml = (await fixedZip.file('word/document.xml')?.async('text')) || '';
    const fnXml = (await fixedZip.file('word/footnotes.xml')?.async('text')) || '';

    // 2. <w:rPr> içinde rFonts -> b -> sz sırası korunmalı
    const h2Match = docXml.match(/<w:rPr>[\s\S]*?<\/w:rPr><w:t>2\.1\. Alt Başlık<\/w:t>/);
    assert.ok(h2Match, 'H2 run rPr bloğu bulunmalı');
    const h2RPr = h2Match[0];
    assert.ok(h2RPr.indexOf('w:rFonts') < h2RPr.indexOf('<w:b '), 'rFonts, w:b öncesinde olmalı');
    assert.ok(h2RPr.indexOf('<w:b ') < h2RPr.indexOf('<w:sz '), 'w:b, w:sz öncesinde olmalı');
    assert.ok(h2RPr.includes('w:val="0"'), 'bold: false için açık w:val="0" yazılmalı');

    // 3. <w:tblPr> içinde tblBorders, tblLook öncesinde olmalı
    const tblPrMatch = docXml.match(/<w:tblPr>[\s\S]*?<\/w:tblPr>/);
    assert.ok(tblPrMatch, 'tblPr bloğu bulunmalı');
    assert.ok(
      tblPrMatch[0].indexOf('w:tblBorders') < tblPrMatch[0].indexOf('w:tblLook'),
      'tblBorders, tblLook öncesinde sıralanmalı'
    );

    // 4. Dipnot separator (-1 ve 0) düğümlerine pPr/spacing/sz eklenmemeli; id="1" düzenlenmeli
    const sepMatch = fnXml.match(/<w:footnote[^>]*w:id="-1"[^>]*>[\s\S]*?<\/w:footnote>/);
    assert.ok(sepMatch && !sepMatch[0].includes('w:spacing'), 'Separator dipnotuna dokunulmamalı');
    const userFnMatch = fnXml.match(/<w:footnote[^>]*w:id="1"[^>]*>[\s\S]*?<\/w:footnote>/);
    assert.ok(userFnMatch && userFnMatch[0].includes('w:val="20"'), 'Kullanıcı dipnotu 10pt (20 half-pt) olmalı');
  });

  it('eski localStorage captionFontSizePt alanını tablo ve şekil başlık puntolarına kayıpsız taşır', () => {
    const migrated = migratePersistedRuleForm({
      visualsEnabled: true,
      captionFontSizePt: 10.5,
      tableFontSizePt: 10,
    });

    assert.equal(migrated.tableCaptionFontSizePt, 10.5);
    assert.equal(migrated.figureCaptionFontSizePt, 10.5);
    assert.equal(migrated.blockQuoteLineSpacing, '');
    assert.equal(migrated.captionFontSizePt, undefined);
    assert.equal(migrated.tableFontSizePt, 10);
  });
});
