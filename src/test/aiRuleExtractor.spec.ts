import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryDocx } from './docxTestUtils';
import { EMPTY_MANUAL_RULE_FORM } from '../types/document';
import {
  AI_PROVIDER_CONFIG,
  clearStoredAiKey,
  getStoredAiKey,
  getStoredAiModel,
  getStoredAiPrefs,
  redactSecrets,
  resolveProviderModel,
  sanitizeApiKey,
  setRememberAiKey,
  setStoredAiKey,
  setStoredAiModel,
  setStoredAiProvider,
} from '../services/ai/aiKeyStorage';
import {
  MAX_TEXT_CHARS,
  arrayBufferToBase64,
  prepareGuideTextInput,
  readGuideFile,
} from '../services/ai/guideDocumentReader';
import {
  buildGeminiResponseSchema,
  buildOpenAiStrictJsonSchema,
  compileProposalsToRuleForm,
  convertLength,
  validateAndBuildRuleProposals,
} from '../services/ai/aiRuleSchema';
import { extractRulesFromGuide } from '../services/ai/aiRuleExtractor';

function assertOpenAiStrictSchemaValid(node: unknown, path = 'root'): void {
  if (!node || typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;

  // Ensure OpenAI disallowed keyword 'nullable' is absent
  assert.equal('nullable' in obj, false, `${path} must not contain 'nullable'`);

  if (obj.type === 'object') {
    assert.equal(
      obj.additionalProperties,
      false,
      `${path} must have additionalProperties: false`
    );
    const props = obj.properties as Record<string, unknown> | undefined;
    assert.ok(props && typeof props === 'object', `${path} must have properties`);
    const propKeys = Object.keys(props);
    assert.deepEqual(
      obj.required,
      propKeys,
      `${path} required array must list all property keys`
    );
    for (const [k, child] of Object.entries(props)) {
      assertOpenAiStrictSchemaValid(child, `${path}.${k}`);
    }
  } else if (obj.type === 'array') {
    assertOpenAiStrictSchemaValid(obj.items, `${path}[]`);
  } else if (Array.isArray(obj.anyOf)) {
    for (let i = 0; i < obj.anyOf.length; i++) {
      assertOpenAiStrictSchemaValid(obj.anyOf[i], `${path}.anyOf[${i}]`);
    }
  }
}

function assertGeminiSchemaValid(node: unknown, path = 'root'): void {
  if (!node || typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;

  assert.equal(
    'additionalProperties' in obj,
    false,
    `${path} must not contain additionalProperties for Gemini`
  );
  assert.equal('anyOf' in obj, false, `${path} must not contain anyOf for Gemini`);

  if (typeof obj.type === 'string') {
    assert.ok(
      ['OBJECT', 'ARRAY', 'STRING', 'NUMBER', 'INTEGER', 'BOOLEAN'].includes(obj.type),
      `${path} has invalid Gemini type: ${obj.type}`
    );
  }

  if (obj.type === 'OBJECT') {
    const props = obj.properties as Record<string, unknown>;
    assert.ok(props && typeof props === 'object', `${path} must have properties`);
    for (const [k, child] of Object.entries(props)) {
      assertGeminiSchemaValid(child, `${path}.${k}`);
    }
  } else if (obj.type === 'ARRAY') {
    assertGeminiSchemaValid(obj.items, `${path}[]`);
  }
}

describe('Bölüm 1: AI Şema Üreticileri (Gemini & OpenAI Strict)', () => {
  it('buildOpenAiStrictJsonSchema tüm nesnelerde additionalProperties: false ve eksiksiz required üretir', () => {
    const schema = buildOpenAiStrictJsonSchema();
    assertOpenAiStrictSchemaValid(schema);

    const props = schema.properties as Record<string, Record<string, unknown>>;
    assert.ok(props.pageSetup);
    assert.ok(props.typography);
    assert.ok(props.headings);
    assert.ok(props.numbering);
    assert.ok(props.visuals);
    assert.ok(props.wordLimits);
  });

  it('buildGeminiResponseSchema büyük harfli Gemini tipleri ve nullable alanlar üretir', () => {
    const schema = buildGeminiResponseSchema();
    assertGeminiSchemaValid(schema);

    const rootProps = schema.properties as Record<string, Record<string, unknown>>;
    const pageSetupProps = rootProps.pageSetup.properties as Record<string, Record<string, unknown>>;
    assert.equal(pageSetupProps.paperSize.type, 'OBJECT');
    assert.equal(pageSetupProps.paperSize.nullable, true);
  });
});

describe('Bölüm 2: Deterministik Birim Dönüşümü & Anti-Halüsinasyon Doğrulaması', () => {
  it('convertLength cm, mm ve in dönüşümlerini deterministik olarak yapar', () => {
    assert.equal(convertLength(3.5, 'cm', 'mm'), 35);
    assert.equal(convertLength(12.5, 'mm', 'cm'), 1.25);
    assert.equal(convertLength(1, 'in', 'mm'), 25.4);
    assert.equal(convertLength(1, 'in', 'cm'), 2.54);
    assert.equal(convertLength(2.5, 'cm', 'cm'), 2.5);
  });

  it('boş/jenerik kanıtları, kaynak metinde olmayan uydurma alıntıları ve sınır dışı değerleri reddeder', () => {
    const guideText = `
      Tez Yazım Kılavuzu:
      Kağıt boyutu A4 olmalıdır.
      Sol kenar boşluğu 3,5 cm, sağ kenar boşluğu 25 mm olarak ayarlanmalıdır.
      Gövde metni Times New Roman 12 punto ve 1.5 satır aralığı ile yazılır.
      Paragraf ilk satır girintisi 12,5 mm olmalıdır.
      Tablo başlıkları tablonun üstünde, şekil başlıkları şeklin altında yer alır.
    `;

    const rawResponse = {
      pageSetup: {
        paperSize: { value: 'A4', evidenceQuote: 'Kağıt boyutu A4 olmalıdır.' },
        orientation: { value: 'landscape', evidenceQuote: 'Belirtilmemiş' }, // generic placeholder -> reject
        marginLeft: {
          value: 3.5,
          unit: 'cm',
          evidenceQuote: 'Sol kenar boşluğu 3,5 cm',
        },
        marginRight: {
          value: 25,
          unit: 'mm',
          evidenceQuote: 'sağ kenar boşluğu 25 mm',
        },
        marginTop: {
          value: -5, // out of range -> reject
          unit: 'mm',
          evidenceQuote: 'Sol kenar boşluğu 3,5 cm',
        },
        marginBottom: {
          value: 30,
          unit: 'mm',
          evidenceQuote: 'Alt kenar boşluğu kesinlikle 30 mm olmalıdır.', // fabricated quote -> reject
        },
        marginHeader: null,
        marginFooter: null,
        marginGutter: null,
        protectFirstPage: null,
      },
      typography: {
        allowedFonts: {
          value: ['Times New Roman'],
          evidenceQuote: 'Gövde metni Times New Roman 12 punto',
        },
        fontSizePt: {
          value: 999, // out of range -> reject
          evidenceQuote: 'Gövde metni Times New Roman 12 punto',
        },
        lineSpacing: {
          value: 1.37, // invalid spacing -> reject
          evidenceQuote: '1.5 satır aralığı ile yazılır',
        },
        spaceBeforePt: null,
        spaceAfterPt: null,
        firstLineIndent: {
          value: 12.5,
          unit: 'mm',
          evidenceQuote: 'Paragraf ilk satır girintisi 12,5 mm olmalıdır.',
        },
        alignment: {
          value: 'justified',
          evidenceQuote: 'yok', // generic -> reject
        },
        footnoteFontSizePt: null,
        footnoteLineSpacing: null,
      },
      headings: {
        level_1: {
          sizePt: null,
          bold: null,
          italic: null,
          caseType: null,
          alignment: null,
          spaceBeforePt: null,
          spaceAfterPt: null,
          pageBreakBefore: null,
        },
        level_2: {},
        level_3: {},
        level_4: {},
      },
      numbering: {
        pageNumberPosition: null,
        pageNumberStyle: null,
        hideFirstPageNumber: null,
      },
      visuals: {
        tableVerticalBorders: null,
        tableFontSizePt: null,
        tableCaptionFontSizePt: null,
        tableCaptionPosition: {
          value: 'above',
          evidenceQuote: 'Tablo başlıkları tablonun üstünde',
        },
        figureCaptionFontSizePt: null,
        figureCaptionPosition: {
          value: 'below',
          evidenceQuote: 'şekil başlıkları şeklin altında yer alır',
        },
        blockQuoteFontSizePt: null,
        blockQuoteLineSpacing: null,
        blockQuoteLeftIndent: null,
      },
      wordLimits: {
        minWords: { value: 15000, evidenceQuote: 'En az 15000 kelime' }, // fabricated -> reject
        maxWords: { value: 5000, evidenceQuote: 'En fazla 5000 kelime' }, // fabricated -> reject
      },
    };

    const proposals = validateAndBuildRuleProposals(rawResponse, guideText);
    const ids = proposals.map((p) => p.id);

    assert.deepEqual(ids, [
      'pageSetup.paperSize',
      'pageSetup.marginLeft',
      'pageSetup.marginRight',
      'typography.allowedFonts',
      'typography.firstLineIndent',
      'visuals.tableCaptionPosition',
      'visuals.figureCaptionPosition',
    ]);

    const compiled = compileProposalsToRuleForm(proposals, EMPTY_MANUAL_RULE_FORM);
    assert.equal(compiled.paperSize, 'A4');
    assert.equal(compiled.marginLeftMm, 35);
    assert.equal(compiled.marginRightMm, 25);
    assert.equal(compiled.firstLineIndentCm, 1.25);
    assert.deepEqual(compiled.allowedFonts, ['Times New Roman']);
    assert.equal(compiled.tableCaptionPosition, 'above');
    assert.equal(compiled.figureCaptionPosition, 'below');
    // Unmentioned / rejected fields stay empty ('')
    assert.equal(compiled.orientation, '');
    assert.equal(compiled.marginTopMm, '');
    assert.equal(compiled.marginBottomMm, '');
    assert.equal(compiled.fontSizePt, '');
    assert.equal(compiled.lineSpacing, '');
  });

  it('compileProposalsToRuleForm yalnızca seçili önerileri uygular ve ilgili modül anahtarlarını otomatik açar', () => {
    const raw = {
      headings: {
        level_1: {
          sizePt: { value: 14, evidenceQuote: 'Ana başlıklar 14 punto' },
          bold: { value: true, evidenceQuote: 'kalın yazılmalıdır' },
        },
      },
      numbering: {
        pageNumberPosition: { value: 'bottom_right', evidenceQuote: 'sayfa numarası alt sağda' },
      },
      wordLimits: {
        minWords: { value: 3000, evidenceQuote: 'en az 3000 kelime' },
        maxWords: { value: 8000, evidenceQuote: 'en fazla 8000 kelime' },
      },
    };

    const proposals = validateAndBuildRuleProposals(raw);
    // Select only H1 sizePt and minWords (leave pageNumbering and bold unselected)
    const selected = proposals.filter(
      (p) => p.id === 'headings.level_1.sizePt' || p.id === 'wordLimits.minWords'
    );

    const form = compileProposalsToRuleForm(selected, EMPTY_MANUAL_RULE_FORM);
    assert.equal(form.headingsEnabled, true);
    assert.equal(form.headings.level_1.sizePt, 14);
    assert.equal(form.headings.level_1.bold, '');
    assert.equal(form.wordLimitEnabled, true);
    assert.equal(form.minWords, 3000);
    assert.equal(form.maxWords, '');
    // Unselected modules remain disabled
    assert.equal(form.pageNumberingEnabled, false);
    assert.equal(form.pageNumberPosition, '');
    assert.equal(form.visualsEnabled, false);
  });

  it('minWords > maxWords çelişkili kelime sınırlarını reddeder', () => {
    const proposals = validateAndBuildRuleProposals({
      wordLimits: {
        minWords: { value: 10000, evidenceQuote: 'En az 10000 kelime' },
        maxWords: { value: 5000, evidenceQuote: 'En fazla 5000 kelime' },
      },
    });
    assert.equal(proposals.length, 0);
  });

  it('bitişik sayı-birim (3cm/12pt) ve sondaki ondalık sıfır (1,50 vs 1.5) alıntılarını doğru temellendirir', () => {
    const guideText = `
      Üstten 3 cm, soldan 2,50 cm boşluk bırakılmalıdır.
      Gövde metni 12 pt punto ve 1,50 satır aralığı ile yazılır.
    `;

    const proposals = validateAndBuildRuleProposals(
      {
        pageSetup: {
          marginTop: {
            value: 3,
            unit: 'cm',
            evidenceQuote: 'Üstten 3cm boşluk bırakılmalıdır.',
          },
          marginLeft: {
            value: 2.5,
            unit: 'cm',
            evidenceQuote: 'soldan 2,5 cm boşluk',
          },
        },
        typography: {
          fontSizePt: {
            value: 12,
            evidenceQuote: 'Gövde metni 12pt punto',
          },
          lineSpacing: {
            value: 1.5,
            evidenceQuote: '1.5 satır aralığı ile yazılır',
          },
          footnoteLineSpacing: {
            value: 2,
            evidenceQuote: 'Dipnotlar 2 satır aralığı', // fabricated -> reject
          },
        },
      },
      guideText
    );

    const ids = proposals.map((p) => p.id);
    assert.deepEqual(ids, [
      'pageSetup.marginLeft',
      'pageSetup.marginTop',
      'typography.fontSizePt',
      'typography.lineSpacing',
    ]);
  });

  it('compileProposalsToRuleForm temiz tabanla eski kuralları sıfırlayıp protectFirstPage değerini korur ve çelişen kelime sınırını temizler', () => {
    const proposals = validateAndBuildRuleProposals({
      typography: {
        fontSizePt: { value: 12, evidenceQuote: 'Gövde metni 12 punto olmalıdır.' },
      },
      wordLimits: {
        maxWords: { value: 4000, evidenceQuote: 'En fazla 4000 kelime olmalıdır.' },
      },
    });

    // Clean reset while preserving user's cover protection flag
    const cleanApplied = compileProposalsToRuleForm(proposals, {
      ...EMPTY_MANUAL_RULE_FORM,
      protectFirstPage: false,
    });
    assert.equal(cleanApplied.fontSizePt, 12);
    assert.equal(cleanApplied.maxWords, 4000);
    assert.equal(cleanApplied.protectFirstPage, false);
    assert.equal(cleanApplied.paperSize, '');

    // Guard against inverted minWords > maxWords when merging onto an existing populated baseForm
    const mergedWithStaleMin = compileProposalsToRuleForm(proposals, {
      ...EMPTY_MANUAL_RULE_FORM,
      wordLimitEnabled: true,
      minWords: 9000,
    });
    assert.equal(mergedWithStaleMin.maxWords, 4000);
    assert.equal(mergedWithStaleMin.minWords, '');
  });

  it('typography.fontSizePairs için strict OpenAI & Gemini şemalarını, temellendirmeyi, tekilleştirmeyi ve compileProposalsToRuleForm senkronizasyonunu doğrular', () => {
    const openAiSchema = buildOpenAiStrictJsonSchema();
    assertOpenAiStrictSchemaValid(openAiSchema);
    const openAiProps = openAiSchema.properties as Record<string, Record<string, unknown>>;
    const openAiTypoProps = openAiProps.typography.properties as Record<
      string,
      Record<string, unknown>
    >;
    assert.ok(openAiTypoProps.fontSizePairs, 'OpenAI schema must expose typography.fontSizePairs');

    const geminiSchema = buildGeminiResponseSchema();
    assertGeminiSchemaValid(geminiSchema);
    const geminiProps = geminiSchema.properties as Record<string, Record<string, unknown>>;
    const geminiTypoProps = geminiProps.typography.properties as Record<
      string,
      Record<string, unknown>
    >;
    assert.equal(geminiTypoProps.fontSizePairs.type, 'OBJECT');
    assert.equal(geminiTypoProps.fontSizePairs.nullable, true);

    const guideText = `
      APA 7 Yazım Kılavuzu:
      Gövde metninde 12 pt Times New Roman, 11 pt Calibri veya 11 pt Arial kullanılabilir.
    `;

    const proposals = validateAndBuildRuleProposals(
      {
        typography: {
          fontSizePairs: {
            value: [
              { fontFamily: '  Times New Roman ', sizePt: 12 },
              { fontFamily: 'Calibri', sizePt: 11 },
              { fontFamily: 'calibri', sizePt: 14 }, // duplicate font -> deduped
              { fontFamily: 'Arial', sizePt: 11 },
              { fontFamily: 'InvalidHuge', sizePt: 99 }, // out of [6, 48] -> rejected
              { fontFamily: '   ', sizePt: 10 }, // empty font -> rejected
            ],
            evidenceQuote:
              'Gövde metninde 12 pt Times New Roman, 11 pt Calibri veya 11 pt Arial kullanılabilir.',
          },
          // Redundant fields should be suppressed when valid fontSizePairs is present
          allowedFonts: {
            value: ['Times New Roman', 'Calibri', 'Arial'],
            evidenceQuote:
              'Gövde metninde 12 pt Times New Roman, 11 pt Calibri veya 11 pt Arial kullanılabilir.',
          },
          fontSizePt: {
            value: 12,
            evidenceQuote: '12 pt Times New Roman',
          },
        },
      },
      guideText
    );

    assert.deepEqual(
      proposals.map((p) => p.id),
      ['typography.fontSizePairs']
    );
    assert.equal(
      proposals[0].formattedValue,
      'Times New Roman (12 pt), Calibri (11 pt), Arial (11 pt)'
    );

    const compiled = compileProposalsToRuleForm(proposals, EMPTY_MANUAL_RULE_FORM);
    assert.deepEqual(compiled.fontSizePairs, [
      { fontFamily: 'Times New Roman', sizePt: 12 },
      { fontFamily: 'Calibri', sizePt: 11 },
      { fontFamily: 'Arial', sizePt: 11 },
    ]);
    assert.deepEqual(compiled.allowedFonts, ['Times New Roman', 'Calibri', 'Arial']);
    assert.equal(compiled.fontSizePt, '');

    // Fabricated evidenceQuote for fontSizePairs must be rejected by grounding
    const rejectedProposals = validateAndBuildRuleProposals(
      {
        typography: {
          fontSizePairs: {
            value: [{ fontFamily: 'Georgia', sizePt: 11 }],
            evidenceQuote: 'Belge mutlaka Georgia 11 punto olmalıdır.',
          },
        },
      },
      guideText
    );
    assert.equal(rejectedProposals.length, 0);
  });
});

describe('Bölüm 3: Çok Formatlı Kılavuz Okuyucu (guideDocumentReader)', () => {
  it('in-memory .docx içindeki paragrafları, başlıkları ve Word tablolarını (<w:tbl>) Markdown olarak çıkarır', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
              <w:r><w:t>Yazım Kuralları Özeti</w:t></w:r>
            </w:p>
            <w:p>
              <w:r><w:t>Tüm tezlerde A4 kağıt kullanılır.</w:t></w:r>
            </w:p>
            <w:tbl>
              <w:tr>
                <w:tc><w:p><w:r><w:t>Kenar</w:t></w:r></w:p></w:tc>
                <w:tc><w:p><w:r><w:t>Ölçü</w:t></w:r></w:p></w:tc>
              </w:tr>
              <w:tr>
                <w:tc><w:p><w:r><w:t>Sol Kenar</w:t></w:r></w:p></w:tc>
                <w:tc><w:p><w:r><w:t>3,5 cm</w:t></w:r></w:p></w:tc>
              </w:tr>
            </w:tbl>
          </w:body>
        </w:document>`,
    });

    const file = new File([docxBytes], 'tez-kilavuzu.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const prepared = await readGuideFile(file);
    assert.equal(prepared.kind, 'text');
    assert.ok(prepared.text.includes('# Yazım Kuralları Özeti'));
    assert.ok(prepared.text.includes('Tüm tezlerde A4 kağıt kullanılır.'));
    assert.ok(prepared.text.includes('| Kenar | Ölçü |'));
    assert.ok(prepared.text.includes('| --- | --- |'));
    assert.ok(prepared.text.includes('| Sol Kenar | 3,5 cm |'));
  });

  it('.docx kılavuz okuyucu liste öğelerini (<w:numPr>), üstbilgi/altbilgi notlarını ve gerçek dipnotları çıkarır', async () => {
    const docxBytes = createInMemoryDocx({
      documentXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>
              <w:r><w:t>Gövde metni 12 punto olmalıdır.</w:t></w:r>
            </w:p>
            <w:p>
              <w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr></w:pPr>
              <w:r><w:t>Satır aralığı 1,5 olmalıdır.</w:t></w:r>
            </w:p>
          </w:body>
        </w:document>`,
      header1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:p><w:r><w:t>Üstbilgi boşluğu 1,5 cm olarak ayarlanır.</w:t></w:r></w:p>
        </w:hdr>`,
      footer1Xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:p><w:r><w:t>Sayfa numaraları alt ortada yer alır.</w:t></w:r></w:p>
        </w:ftr>`,
      footnotesXml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:footnote w:type="separator" w:id="-1">
            <w:p><w:r><w:t>SEPARATOR_IGNORE</w:t></w:r></w:p>
          </w:footnote>
          <w:footnote w:id="1">
            <w:p><w:r><w:t>Dipnotlar 10 punto ve tek satır aralığında yazılır.</w:t></w:r></w:p>
          </w:footnote>
        </w:footnotes>`,
    });

    const file = new File([docxBytes], 'sablon-kilavuz.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const prepared = await readGuideFile(file);
    assert.equal(prepared.kind, 'text');
    assert.ok(prepared.text.includes('- Gövde metni 12 punto olmalıdır.'));
    assert.ok(prepared.text.includes('  - Satır aralığı 1,5 olmalıdır.'));
    assert.ok(prepared.text.includes('Üstbilgi boşluğu 1,5 cm olarak ayarlanır.'));
    assert.ok(prepared.text.includes('Sayfa numaraları alt ortada yer alır.'));
    assert.ok(prepared.text.includes('Dipnotlar 10 punto ve tek satır aralığında yazılır.'));
    assert.equal(prepared.text.includes('SEPARATOR_IGNORE'), false);
  });

  it('.html dosyasındaki script/style etiketlerini temizler ve tabloları yapısal metne çevirir', async () => {
    const html = `
      <html>
        <head>
          <style>body { color: red; }</style>
          <script>console.log("secret");</script>
        </head>
        <body>
          <h2>Sayfa Düzeni</h2>
          <p>Yazı tipi Times New Roman &amp; 12 pt.</p>
          <table>
            <tr><th>Alan</th><th>Değer</th></tr>
            <tr><td>Üst Kenar</td><td>3 cm</td></tr>
          </table>
        </body>
      </html>
    `;
    const file = new File([html], 'kilavuz.html', { type: 'text/html' });
    const prepared = await readGuideFile(file);
    assert.equal(prepared.kind, 'text');
    assert.equal(prepared.text.includes('console.log'), false);
    assert.equal(prepared.text.includes('color: red'), false);
    assert.ok(prepared.text.includes('## Sayfa Düzeni'));
    assert.ok(prepared.text.includes('Times New Roman & 12 pt.'));
    assert.ok(prepared.text.includes('| Alan | Değer |'));
    assert.ok(prepared.text.includes('| Üst Kenar | 3 cm |'));
  });

  it('.txt/.md dosyalarını ve yapıştırılan metni okur, aşırı uzun metinleri kırpar', async () => {
    const mdFile = new File(['# Kural\r\n\r\nSatır aralığı 1.5 olmalıdır.'], 'rules.md', {
      type: 'text/markdown',
    });
    const prepared = await readGuideFile(mdFile);
    assert.equal(prepared.kind, 'text');
    assert.equal(prepared.text, '# Kural\n\nSatır aralığı 1.5 olmalıdır.');

    const huge = 'A'.repeat(MAX_TEXT_CHARS + 500);
    const pasted = prepareGuideTextInput(huge);
    assert.equal(pasted.kind, 'text');
    assert.equal(pasted.truncated, true);
    assert.ok(pasted.text.length < huge.length);

    assert.throws(() => prepareGuideTextInput('   \n  '), /kılavuz metnini girin/i);
  });

  it('.pdf ve görsel dosyalarını base64 ikili girdi olarak hazırlar ve eski .doc formatını reddeder', async () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    const pdfFile = new File([pdfBytes], 'kilavuz.pdf', { type: 'application/pdf' });
    const preparedPdf = await readGuideFile(pdfFile);
    assert.equal(preparedPdf.kind, 'binary');
    assert.equal(preparedPdf.mimeType, 'application/pdf');
    assert.equal(preparedPdf.base64Data, arrayBufferToBase64(pdfBytes.buffer));

    const legacyDoc = new File([new Uint8Array([1, 2, 3])], 'eski.doc', {
      type: 'application/msword',
    });
    await assert.rejects(() => readGuideFile(legacyDoc), /\.doc.*\.docx.*\.pdf/i);
  });
});

describe('Bölüm 4: AI Sağlayıcı İstekleri (Mock Fetch), Anahtar Temizliği & Maskeleme', () => {
  it('sanitizeApiKey ve redactSecrets anahtar sızıntısını önler', () => {
    assert.equal(sanitizeApiKey('  Bearer  "AIzaSyTestKey123456"  '), 'AIzaSyTestKey123456');
    assert.equal(sanitizeApiKey("  'sk-proj-abc1234567890' "), 'sk-proj-abc1234567890');

    const redacted = redactSecrets(
      'Auth failed for AIzaSyDummySecret12345 and sk-proj-AnotherSecret98765',
      'AIzaSyDummySecret12345'
    );
    assert.equal(redacted.includes('AIzaSyDummySecret12345'), false);
    assert.equal(redacted.includes('sk-proj-AnotherSecret98765'), false);
    assert.ok(redacted.includes('[REDACTED_KEY]'));
  });

  it('SSR/Node ortamında aiKeyStorage güvenli biçimde çalışır (throw etmez)', () => {
    const prefs = getStoredAiPrefs();
    assert.equal(prefs.provider, 'gemini');
    assert.equal(prefs.rememberOnDevice, false);
    assert.equal(getStoredAiKey('gemini'), '');
    assert.equal(getStoredAiModel('gemini'), AI_PROVIDER_CONFIG.gemini.defaultModel);
    setStoredAiProvider('openai');
    setStoredAiModel('openai', 'gpt-6.1-terra');
    setRememberAiKey(true);
    setStoredAiKey('openai', 'sk-test-1234567890', true);
    clearStoredAiKey();
  });

  it('yalnızca güncel aktif Gemini ve OpenAI modellerini sunar ve eski/geçersiz model kodlarını varsayılana düşürür', () => {
    const geminiIds = AI_PROVIDER_CONFIG.gemini.models.map((m) => m.id);
    const openaiIds = AI_PROVIDER_CONFIG.openai.models.map((m) => m.id);

    assert.deepEqual(geminiIds, [
      'gemini-4-hydrogen',
      'gemini-4-neon',
      'gemini-4-carbon',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ]);
    assert.deepEqual(openaiIds, [
      'gpt-6.2-sol',
      'gpt-6.1-terra',
      'gpt-6.2-astra',
      'gpt-6-luna',
    ]);

    for (const id of [...geminiIds, ...openaiIds]) {
      assert.equal(/2\.0|2\.5|argon|4\.1|4o|gpt-5|\bo3\b/i.test(id), false);
    }

    assert.equal(resolveProviderModel('gemini', 'gemini-4-carbon'), 'gemini-4-carbon');
    assert.equal(resolveProviderModel('gemini', 'gemini-2.5-flash'), 'gemini-4-hydrogen');
    assert.equal(resolveProviderModel('openai', 'gpt-6.1-terra'), 'gpt-6.1-terra');
    assert.equal(resolveProviderModel('openai', 'gpt-4.1-mini'), 'gpt-6.2-sol');
  });

  it('seçilen modeli (gemini-4-carbon ve gpt-6.1-terra) kullanır, carbon için temperature atlar ve thought parçalarını filtreler', async () => {
    const guideInput = prepareGuideTextInput('Kağıt boyutu A4 olmalıdır.');

    let geminiUrl = '';
    let geminiBody: Record<string, any> = {};
    const geminiMock: typeof fetch = async (input, init) => {
      geminiUrl = String(input);
      geminiBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: 'Internal thinking...' },
                  {
                    text: JSON.stringify({
                      pageSetup: {
                        paperSize: {
                          value: 'A4',
                          evidenceQuote: 'Kağıt boyutu A4 olmalıdır.',
                        },
                      },
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const gRes = await extractRulesFromGuide({
      provider: 'gemini',
      model: 'gemini-4-carbon',
      apiKey: 'AIzaSyMockCarbonKey123',
      input: guideInput,
      fetchImpl: geminiMock,
    });
    assert.ok(geminiUrl.includes('/v1beta/models/gemini-4-carbon:generateContent'));
    assert.equal('temperature' in geminiBody.generationConfig, false);
    assert.equal(geminiBody.generationConfig.maxOutputTokens, 16384);
    assert.equal(gRes.model, 'gemini-4-carbon');
    assert.equal(gRes.proposals.length, 1);

    let openAiBody: Record<string, any> = {};
    const openAiMock: typeof fetch = async (_input, init) => {
      openAiBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  pageSetup: {
                    paperSize: {
                      value: 'A4',
                      evidenceQuote: 'Kağıt boyutu A4 olmalıdır.',
                    },
                  },
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const oRes = await extractRulesFromGuide({
      provider: 'openai',
      model: 'gpt-6.1-terra',
      apiKey: 'sk-proj-MockTerraKey123',
      input: guideInput,
      fetchImpl: openAiMock,
    });
    assert.equal(openAiBody.model, 'gpt-6.1-terra');
    assert.equal(oRes.model, 'gpt-6.1-terra');
    assert.equal(oRes.proposals.length, 1);
  });

  it('Gemini isteğini doğru başlık, şema ve sıcaklık=0 ile gönderir ve kuralları çıkarır', async () => {
    const guideInput = prepareGuideTextInput(
      'Tez metni Times New Roman, 12 punto ve sol kenar boşluğu 3.5 cm olmalıdır.'
    );

    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;

    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      pageSetup: {
                        marginLeft: {
                          value: 3.5,
                          unit: 'cm',
                          evidenceQuote: 'sol kenar boşluğu 3.5 cm olmalıdır',
                        },
                      },
                      typography: {
                        allowedFonts: {
                          value: ['Times New Roman'],
                          evidenceQuote: 'Tez metni Times New Roman, 12 punto',
                        },
                        fontSizePt: {
                          value: 12,
                          evidenceQuote: 'Tez metni Times New Roman, 12 punto',
                        },
                      },
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const result = await extractRulesFromGuide({
      provider: 'gemini',
      apiKey: 'Bearer AIzaSyMockGeminiKey12345',
      input: guideInput,
      fetchImpl: mockFetch,
    });

    assert.ok(
      capturedUrl.includes(
        `/v1beta/models/${AI_PROVIDER_CONFIG.gemini.defaultModel}:generateContent`
      )
    );
    const headers = capturedInit?.headers as Record<string, string>;
    assert.equal(headers['x-goog-api-key'], 'AIzaSyMockGeminiKey12345');

    const body = JSON.parse(String(capturedInit?.body));
    assert.equal(body.generationConfig.temperature, 0);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.equal(body.generationConfig.responseSchema.type, 'OBJECT');

    assert.equal(result.provider, 'gemini');
    assert.equal(result.proposals.length, 3);
    const form = compileProposalsToRuleForm(result.proposals);
    assert.equal(form.marginLeftMm, 35);
    assert.deepEqual(form.allowedFonts, ['Times New Roman']);
    assert.equal(form.fontSizePt, 12);
  });

  it('OpenAI isteğini PDF dosya eki + strict json_schema ile gönderir ve 401 hatasında anahtarı maskeler', async () => {
    const pdfInput = await readGuideFile(
      new File([new Uint8Array([37, 80, 68, 70])], 'guide.pdf', { type: 'application/pdf' })
    );

    let capturedBody: Record<string, unknown> = {};
    let capturedAuth = '';

    const okFetch: typeof fetch = async (_url, init) => {
      const headers = init?.headers as Record<string, string>;
      capturedAuth = headers.Authorization;
      capturedBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  numbering: {
                    pageNumberPosition: {
                      value: 'top_right',
                      evidenceQuote: 'Sayfa numaraları üst sağ köşede yer alır.',
                    },
                  },
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await extractRulesFromGuide({
      provider: 'openai',
      apiKey: 'sk-proj-MockOpenAiKey999999',
      input: pdfInput,
      fetchImpl: okFetch,
    });

    assert.equal(capturedAuth, 'Bearer sk-proj-MockOpenAiKey999999');
    assert.equal(capturedBody.model, AI_PROVIDER_CONFIG.openai.defaultModel);
    assert.equal(capturedBody.temperature, 0);
    const rf = capturedBody.response_format as {
      type: string;
      json_schema: { strict: boolean; schema: Record<string, unknown> };
    };
    assert.equal(rf.type, 'json_schema');
    assert.equal(rf.json_schema.strict, true);

    const messages = capturedBody.messages as Array<{ role: string; content: unknown }>;
    const userParts = messages[1].content as Array<Record<string, unknown>>;
    assert.equal(userParts[1].type, 'file');
    assert.equal(res.proposals.length, 1);
    assert.equal(res.proposals[0].id, 'numbering.pageNumberPosition');

    // Error redaction check on 401
    const secretKey = 'sk-proj-SuperSecretLeakTest999';
    const failFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: { message: `Incorrect API key provided: ${secretKey}` },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );

    await assert.rejects(
      () =>
        extractRulesFromGuide({
          provider: 'openai',
          apiKey: secretKey,
          input: pdfInput,
          fetchImpl: failFetch,
        }),
      (err: Error) => {
        assert.equal(err.message.includes(secretKey), false);
        assert.ok(err.message.includes('[REDACTED_KEY]'));
        assert.ok(err.message.includes('401/403'));
        return true;
      }
    );
  });
});
