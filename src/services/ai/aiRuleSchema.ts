/**
 * Unified AI Rule Extraction Schema, Deterministic Unit Converter,
 * Grounding/Anti-Hallucination Validator, and Rule Form Compiler.
 */

import {
  EMPTY_MANUAL_RULE_FORM,
  FontSizePair,
  HeadingFormDetail,
  ManualRuleFormState,
} from '../../types/document';
import { syncTypographyFieldsFromPairs } from '../../core/rules/ruleCompiler';
import type { ServiceLocale } from './aiKeyStorage';

export type { ServiceLocale };

export type RuleCategoryKey =
  | 'pageSetup'
  | 'typography'
  | 'headings'
  | 'numbering'
  | 'visuals'
  | 'wordLimits';

export interface ExtractedRuleProposal {
  id: string;
  category: RuleCategoryKey;
  categoryLabel: string;
  fieldLabel: string;
  formattedValue: string;
  evidenceQuote: string;
  selectedByDefault: boolean;
  applyToForm: (draft: ManualRuleFormState) => void;
}

// --- Single-source Schema DSL for Gemini & OpenAI ---

type SchemaDslNode =
  | { kind: 'string'; enum?: readonly string[]; description?: string }
  | { kind: 'number'; description?: string }
  | { kind: 'integer'; description?: string }
  | { kind: 'boolean'; description?: string }
  | { kind: 'array'; items: SchemaDslNode; description?: string }
  | { kind: 'object'; properties: Record<string, SchemaDslNode>; description?: string }
  | { kind: 'nullable'; inner: SchemaDslNode };

const sStr = (enumVals?: readonly string[], description?: string): SchemaDslNode => ({
  kind: 'string',
  ...(enumVals ? { enum: enumVals } : {}),
  ...(description ? { description } : {}),
});
const sNum = (description?: string): SchemaDslNode => ({
  kind: 'number',
  ...(description ? { description } : {}),
});
const sInt = (description?: string): SchemaDslNode => ({
  kind: 'integer',
  ...(description ? { description } : {}),
});
const sBool = (description?: string): SchemaDslNode => ({
  kind: 'boolean',
  ...(description ? { description } : {}),
});
const sArr = (items: SchemaDslNode, description?: string): SchemaDslNode => ({
  kind: 'array',
  items,
  ...(description ? { description } : {}),
});
const sObj = (
  properties: Record<string, SchemaDslNode>,
  description?: string
): SchemaDslNode => ({
  kind: 'object',
  properties,
  ...(description ? { description } : {}),
});
const sNull = (inner: SchemaDslNode): SchemaDslNode => ({
  kind: 'nullable',
  inner,
});

const evidenceField = (valueNode: SchemaDslNode, description?: string): SchemaDslNode =>
  sNull(
    sObj(
      {
        value: valueNode,
        evidenceQuote: sStr(
          undefined,
          'Exact verbatim evidence sentence or table row from the style guide (in its original language)'
        ),
      },
      description
    )
  );

const lengthField = (description?: string): SchemaDslNode =>
  sNull(
    sObj(
      {
        value: sNum(),
        unit: sStr(['mm', 'cm', 'in']),
        evidenceQuote: sStr(
          undefined,
          'Exact verbatim evidence sentence or table row from the style guide (in its original language)'
        ),
      },
      description
    )
  );

const headingLevelSchema = (): SchemaDslNode =>
  sObj({
    sizePt: evidenceField(sNum()),
    bold: evidenceField(sBool()),
    italic: evidenceField(sBool()),
    caseType: evidenceField(sStr(['uppercase', 'title_case'])),
    alignment: evidenceField(sStr(['left', 'center', 'right', 'justified'])),
    spaceBeforePt: evidenceField(sNum()),
    spaceAfterPt: evidenceField(sNum()),
    pageBreakBefore: evidenceField(sBool()),
  });

const ROOT_RULE_SCHEMA_DSL: SchemaDslNode = sObj({
  pageSetup: sObj({
    paperSize: evidenceField(sStr(['A4', 'Letter', 'A5'])),
    orientation: evidenceField(sStr(['portrait', 'landscape'])),
    marginTop: lengthField(),
    marginBottom: lengthField(),
    marginLeft: lengthField(),
    marginRight: lengthField(),
    marginHeader: lengthField(),
    marginFooter: lengthField(),
    marginGutter: lengthField(),
    protectFirstPage: evidenceField(sBool()),
  }),
  typography: sObj({
    fontSizePairs: evidenceField(
      sArr(
        sObj({
          fontFamily: sStr(),
          sizePt: sNum(),
        })
      ),
      'Paired font-size combinations when multiple fonts are allowed with different sizes (e.g., Times New Roman 12 pt, Calibri 11 pt)'
    ),
    allowedFonts: evidenceField(sArr(sStr())),
    fontSizePt: evidenceField(sNum()),
    lineSpacing: evidenceField(sNum('Standard line spacing: 1, 1.15, 1.5, or 2')),
    spaceBeforePt: evidenceField(sNum()),
    spaceAfterPt: evidenceField(sNum()),
    firstLineIndent: lengthField(),
    alignment: evidenceField(sStr(['justified', 'left', 'center', 'right'])),
    footnoteFontSizePt: evidenceField(sNum()),
    footnoteLineSpacing: evidenceField(sNum('Footnote line spacing: 1, 1.15, 1.5, or 2')),
  }),
  headings: sObj({
    level_1: headingLevelSchema(),
    level_2: headingLevelSchema(),
    level_3: headingLevelSchema(),
    level_4: headingLevelSchema(),
  }),
  numbering: sObj({
    pageNumberPosition: evidenceField(
      sStr([
        'bottom_center',
        'bottom_right',
        'bottom_left',
        'top_center',
        'top_right',
        'top_left',
      ])
    ),
    pageNumberStyle: evidenceField(sStr(['arabic', 'roman_lowercase', 'roman_uppercase'])),
    hideFirstPageNumber: evidenceField(sBool()),
  }),
  visuals: sObj({
    tableVerticalBorders: evidenceField(sStr(['forbid', 'allow'])),
    tableFontSizePt: evidenceField(sNum()),
    tableCaptionFontSizePt: evidenceField(sNum()),
    tableCaptionPosition: evidenceField(sStr(['above', 'below'])),
    figureCaptionFontSizePt: evidenceField(sNum()),
    figureCaptionPosition: evidenceField(sStr(['above', 'below'])),
    blockQuoteFontSizePt: evidenceField(sNum()),
    blockQuoteLineSpacing: evidenceField(sNum('Block quote line spacing: 1, 1.15, 1.5, or 2')),
    blockQuoteLeftIndent: lengthField(),
  }),
  wordLimits: sObj({
    minWords: evidenceField(sInt()),
    maxWords: evidenceField(sInt()),
  }),
});

function compileToGeminiSchema(node: SchemaDslNode): Record<string, unknown> {
  if (node.kind === 'nullable') {
    const inner = compileToGeminiSchema(node.inner);
    return { ...inner, nullable: true };
  }
  switch (node.kind) {
    case 'string':
      return {
        type: 'STRING',
        ...(node.enum ? { enum: [...node.enum] } : {}),
        ...(node.description ? { description: node.description } : {}),
      };
    case 'number':
      return {
        type: 'NUMBER',
        ...(node.description ? { description: node.description } : {}),
      };
    case 'integer':
      return {
        type: 'INTEGER',
        ...(node.description ? { description: node.description } : {}),
      };
    case 'boolean':
      return {
        type: 'BOOLEAN',
        ...(node.description ? { description: node.description } : {}),
      };
    case 'array':
      return {
        type: 'ARRAY',
        items: compileToGeminiSchema(node.items),
        ...(node.description ? { description: node.description } : {}),
      };
    case 'object': {
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [key, child] of Object.entries(node.properties)) {
        properties[key] = compileToGeminiSchema(child);
        required.push(key);
      }
      return {
        type: 'OBJECT',
        properties,
        required,
        ...(node.description ? { description: node.description } : {}),
      };
    }
  }
}

function compileToOpenAiSchema(node: SchemaDslNode): Record<string, unknown> {
  if (node.kind === 'nullable') {
    return {
      anyOf: [compileToOpenAiSchema(node.inner), { type: 'null' }],
    };
  }
  switch (node.kind) {
    case 'string':
      return {
        type: 'string',
        ...(node.enum ? { enum: [...node.enum] } : {}),
        ...(node.description ? { description: node.description } : {}),
      };
    case 'number':
      return {
        type: 'number',
        ...(node.description ? { description: node.description } : {}),
      };
    case 'integer':
      return {
        type: 'integer',
        ...(node.description ? { description: node.description } : {}),
      };
    case 'boolean':
      return {
        type: 'boolean',
        ...(node.description ? { description: node.description } : {}),
      };
    case 'array':
      return {
        type: 'array',
        items: compileToOpenAiSchema(node.items),
        ...(node.description ? { description: node.description } : {}),
      };
    case 'object': {
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [key, child] of Object.entries(node.properties)) {
        properties[key] = compileToOpenAiSchema(child);
        required.push(key);
      }
      return {
        type: 'object',
        additionalProperties: false,
        properties,
        required,
        ...(node.description ? { description: node.description } : {}),
      };
    }
  }
}

export function buildGeminiResponseSchema(): Record<string, unknown> {
  return compileToGeminiSchema(ROOT_RULE_SCHEMA_DSL);
}

export function buildOpenAiStrictJsonSchema(): Record<string, unknown> {
  return compileToOpenAiSchema(ROOT_RULE_SCHEMA_DSL);
}

// --- Deterministic Unit Conversion ---

export function convertLength(
  value: number,
  fromUnit: 'mm' | 'cm' | 'in',
  toUnit: 'mm' | 'cm'
): number {
  const mmValue =
    fromUnit === 'mm'
      ? value
      : fromUnit === 'cm'
      ? value * 10
      : value * 25.4;

  const converted = toUnit === 'mm' ? mmValue : mmValue / 10;
  return Math.round(converted * 100) / 100;
}

// --- Grounding & Anti-Hallucination Validation ---

const GENERIC_QUOTE_BLACKLIST = new Set([
  'yok',
  'belirtilmemis',
  'belirtilmemiş',
  'belirtilmedi',
  'n/a',
  'na',
  'none',
  'null',
  'varsayilan',
  'varsayılan',
  'default',
  'tahmin',
  'bilinmiyor',
  'uygulanmaz',
  'gecerli degil',
  'geçerli değil',
  'unspecified',
  'not specified',
  'not mentioned',
  'not stated',
  'unknown',
  'empty',
  '...',
  '-',
]);

function normalizeForGrounding(text: string): string {
  return text
    .normalize('NFKC')
    // Fold Turkish İ -> i cleanly, then map dotless ı (including Turkish-lowercased ASCII I)
    // to 'i' so both Turkish and English guides ground identically regardless of letter casing.
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/(\d),(\d)/g, '$1.$2')
    // Separate adjacent digit-unit sequences (e.g., "3cm" -> "3 cm", "12pt" -> "12 pt")
    // while keeping alphanumeric labels like "A4" or "H1" intact.
    .replace(/(\d)([\p{L}])/gu, '$1 $2')
    .replace(/[|`*_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeNumericToken(token: string): string {
  if (!/^\d+(?:\.\d+)?$/.test(token) || !token.includes('.')) {
    return token;
  }
  return token.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
}

function extractGroundingTokens(normalized: string): string[] {
  const matches = normalized.match(/[\p{L}\p{N}]+(?:[.,][\p{N}]+)?/gu);
  if (!matches) return [];
  return matches.filter((token) => /\d/.test(token) || token.length >= 2);
}

function isValidEvidenceQuote(
  quote: unknown,
  sourceTextForGrounding?: string
): quote is string {
  if (typeof quote !== 'string') return false;
  const trimmed = quote.trim();
  if (trimmed.length < 3) return false;

  const normalizedQuote = normalizeForGrounding(trimmed);
  if (!normalizedQuote || normalizedQuote.length < 3) return false;
  if (GENERIC_QUOTE_BLACKLIST.has(normalizedQuote)) return false;

  if (sourceTextForGrounding && sourceTextForGrounding.trim().length > 0) {
    const normalizedSource = normalizeForGrounding(sourceTextForGrounding);
    if (!normalizedSource) return false;

    // Fast path: direct normalized substring match
    if (normalizedSource.includes(normalizedQuote)) {
      return true;
    }

    // Token-based grounding check
    const quoteTokens = extractGroundingTokens(normalizedQuote);
    if (quoteTokens.length === 0) return false;

    const sourceTokens = extractGroundingTokens(normalizedSource);
    const sourceTokenSet = new Set(sourceTokens);
    const normalizedSourceNumericSet = new Set(
      sourceTokens.filter((t) => /\d/.test(t)).map(normalizeNumericToken)
    );

    // All numeric tokens in the quote must match a whole numeric token in the source
    // (never substring-matched, so "2" cannot match inside "12" or "2.5").
    const numericTokens = quoteTokens.filter((t) => /\d/.test(t));
    for (const numTok of numericTokens) {
      const normalizedNum = normalizeNumericToken(numTok);
      const found =
        sourceTokenSet.has(numTok) ||
        sourceTokenSet.has(normalizedNum) ||
        normalizedSourceNumericSet.has(normalizedNum);
      if (!found) {
        return false;
      }
    }

    let matchedCount = 0;
    for (const tok of quoteTokens) {
      if (/\d/.test(tok)) {
        const normalizedNum = normalizeNumericToken(tok);
        if (
          sourceTokenSet.has(tok) ||
          sourceTokenSet.has(normalizedNum) ||
          normalizedSourceNumericSet.has(normalizedNum)
        ) {
          matchedCount++;
        }
      } else if (sourceTokenSet.has(tok) || normalizedSource.includes(tok)) {
        matchedCount++;
      }
    }

    const overlapRatio = matchedCount / quoteTokens.length;
    if (quoteTokens.length <= 2) {
      return matchedCount === quoteTokens.length;
    }
    return overlapRatio >= 0.6;
  }

  return true;
}

// --- Field Extraction Helpers ---

const VALID_LINE_SPACINGS = [1, 1.15, 1.5, 2] as const;

function snapValidLineSpacing(raw: unknown): 1 | 1.15 | 1.5 | 2 | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  for (const target of VALID_LINE_SPACINGS) {
    if (Math.abs(raw - target) <= 0.02) {
      return target;
    }
  }
  return null;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function parseEvidenceEntry(
  raw: unknown,
  sourceText?: string
): { value: unknown; evidenceQuote: string } | null {
  if (!isPlainObject(raw)) return null;
  if (raw.value === null || raw.value === undefined) return null;
  if (!isValidEvidenceQuote(raw.evidenceQuote, sourceText)) return null;
  return {
    value: raw.value,
    evidenceQuote: raw.evidenceQuote.trim(),
  };
}

function parseLengthEntry(
  raw: unknown,
  sourceText?: string
): { value: number; unit: 'mm' | 'cm' | 'in'; evidenceQuote: string } | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.value !== 'number' || !Number.isFinite(raw.value)) return null;
  if (raw.unit !== 'mm' && raw.unit !== 'cm' && raw.unit !== 'in') return null;
  if (!isValidEvidenceQuote(raw.evidenceQuote, sourceText)) return null;
  return {
    value: raw.value,
    unit: raw.unit,
    evidenceQuote: raw.evidenceQuote.trim(),
  };
}

function isFiniteInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

const ALIGNMENT_LABELS: Record<ServiceLocale, Record<string, string>> = {
  tr: {
    justified: 'İki Yana Yasla',
    left: 'Sola Hizala',
    center: 'Ortala',
    right: 'Sağa Hizala',
  },
  en: {
    justified: 'Justified',
    left: 'Left',
    center: 'Center',
    right: 'Right',
  },
};

const PAGE_NUMBER_POS_LABELS: Record<ServiceLocale, Record<string, string>> = {
  tr: {
    bottom_center: 'Alt Orta',
    bottom_right: 'Alt Sağ',
    bottom_left: 'Alt Sol',
    top_center: 'Üst Orta',
    top_right: 'Üst Sağ',
    top_left: 'Üst Sol',
  },
  en: {
    bottom_center: 'Bottom Center',
    bottom_right: 'Bottom Right',
    bottom_left: 'Bottom Left',
    top_center: 'Top Center',
    top_right: 'Top Right',
    top_left: 'Top Left',
  },
};

const PAGE_NUMBER_STYLE_LABELS: Record<ServiceLocale, Record<string, string>> = {
  tr: {
    arabic: 'Arapça (1, 2, 3)',
    roman_lowercase: 'Küçük Roma (i, ii, iii)',
    roman_uppercase: 'Büyük Roma (I, II, III)',
  },
  en: {
    arabic: 'Arabic (1, 2, 3)',
    roman_lowercase: 'Lowercase Roman (i, ii, iii)',
    roman_uppercase: 'Uppercase Roman (I, II, III)',
  },
};

const CAPTION_POS_LABELS: Record<ServiceLocale, Record<string, string>> = {
  tr: {
    above: 'Üstte',
    below: 'Altta',
  },
  en: {
    above: 'Above',
    below: 'Below',
  },
};

const CATEGORY_LABELS: Record<ServiceLocale, Record<RuleCategoryKey, string>> = {
  tr: {
    pageSetup: '01 · Sayfa Yapısı ve Boşluklar',
    typography: '02 · Gövde Tipografisi ve Dipnot',
    headings: '03 · Başlık Formatları (H1–H4)',
    numbering: '04 · Sayfa Numaralandırma',
    visuals: '05 · Tablo, Şekil ve Blok Alıntı',
    wordLimits: '06 · Kelime Sınırı',
  },
  en: {
    pageSetup: '01 · Page Setup & Margins',
    typography: '02 · Body Typography & Footnotes',
    headings: '03 · Heading Formats (H1–H4)',
    numbering: '04 · Page Numbering',
    visuals: '05 · Tables, Figures & Block Quotes',
    wordLimits: '06 · Word Limits',
  },
};

function formatLineSpacingValue(spacing: 1 | 1.15 | 1.5 | 2, locale: ServiceLocale): string {
  if (locale === 'en') {
    if (spacing === 1) return 'Single (1.0)';
    if (spacing === 2) return 'Double (2.0)';
  }
  return `${spacing}`;
}

function normalizeEnumString(val: unknown): string {
  return typeof val === 'string' ? val.trim().toLowerCase() : '';
}

function parseAlignment(val: unknown): 'justified' | 'left' | 'center' | 'right' | null {
  const norm = normalizeEnumString(val);
  if (norm === 'justified' || norm === 'justify') return 'justified';
  if (norm === 'left' || norm === 'center' || norm === 'right') return norm;
  return null;
}

/**
 * Validates raw LLM JSON output against domain bounds, enums, and evidence grounding,
 * returning deterministic ExtractedRuleProposal items ready for user review.
 */
export function validateAndBuildRuleProposals(
  rawJson: unknown,
  sourceTextForGrounding?: string,
  locale: ServiceLocale = 'tr'
): ExtractedRuleProposal[] {
  let parsed: unknown = rawJson;
  if (typeof rawJson === 'string') {
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return [];
    }
  }
  if (!isPlainObject(parsed)) return [];

  const isEn = locale === 'en';
  const proposals: ExtractedRuleProposal[] = [];

  const pushProposal = (
    id: string,
    category: RuleCategoryKey,
    fieldLabel: string,
    formattedValue: string,
    evidenceQuote: string,
    applyToForm: (draft: ManualRuleFormState) => void
  ) => {
    proposals.push({
      id,
      category,
      categoryLabel: CATEGORY_LABELS[locale][category],
      fieldLabel,
      formattedValue,
      evidenceQuote,
      selectedByDefault: true,
      applyToForm,
    });
  };

  // --- 01 · Page Setup ---
  const pageSetup = isPlainObject(parsed.pageSetup) ? parsed.pageSetup : null;
  if (pageSetup) {
    const paperEntry = parseEvidenceEntry(pageSetup.paperSize, sourceTextForGrounding);
    if (paperEntry) {
      const pNorm = normalizeEnumString(paperEntry.value);
      const paperMap: Record<string, 'A4' | 'Letter' | 'A5'> = {
        a4: 'A4',
        letter: 'Letter',
        a5: 'A5',
      };
      const resolvedPaper = paperMap[pNorm];
      if (resolvedPaper) {
        pushProposal(
          'pageSetup.paperSize',
          'pageSetup',
          isEn ? 'Paper Size' : 'Kağıt Boyutu',
          resolvedPaper,
          paperEntry.evidenceQuote,
          (d) => {
            d.paperSize = resolvedPaper;
          }
        );
      }
    }

    const orientEntry = parseEvidenceEntry(pageSetup.orientation, sourceTextForGrounding);
    if (orientEntry) {
      const oNorm = normalizeEnumString(orientEntry.value);
      if (oNorm === 'portrait' || oNorm === 'landscape') {
        pushProposal(
          'pageSetup.orientation',
          'pageSetup',
          isEn ? 'Orientation' : 'Yönlendirme',
          isEn
            ? oNorm === 'portrait'
              ? 'Portrait'
              : 'Landscape'
            : oNorm === 'portrait'
            ? 'Dikey'
            : 'Yatay',
          orientEntry.evidenceQuote,
          (d) => {
            d.orientation = oNorm;
          }
        );
      }
    }

    const marginFields: Array<{
      key: string;
      label: string;
      formKey:
        | 'marginTopMm'
        | 'marginBottomMm'
        | 'marginLeftMm'
        | 'marginRightMm'
        | 'marginHeaderMm'
        | 'marginFooterMm'
        | 'marginGutterMm';
    }> = [
      { key: 'marginLeft', label: isEn ? 'Left Margin' : 'Sol Kenar Boşluğu', formKey: 'marginLeftMm' },
      { key: 'marginRight', label: isEn ? 'Right Margin' : 'Sağ Kenar Boşluğu', formKey: 'marginRightMm' },
      { key: 'marginTop', label: isEn ? 'Top Margin' : 'Üst Kenar Boşluğu', formKey: 'marginTopMm' },
      { key: 'marginBottom', label: isEn ? 'Bottom Margin' : 'Alt Kenar Boşluğu', formKey: 'marginBottomMm' },
      { key: 'marginGutter', label: isEn ? 'Gutter Margin' : 'Cilt Payı', formKey: 'marginGutterMm' },
      { key: 'marginHeader', label: isEn ? 'Header Distance' : 'Üstbilgi Mesafesi', formKey: 'marginHeaderMm' },
      { key: 'marginFooter', label: isEn ? 'Footer Distance' : 'Altbilgi Mesafesi', formKey: 'marginFooterMm' },
    ];

    for (const mf of marginFields) {
      const entry = parseLengthEntry(pageSetup[mf.key], sourceTextForGrounding);
      if (!entry) continue;
      const mm = convertLength(entry.value, entry.unit, 'mm');
      if (mm >= 0 && mm <= 150) {
        pushProposal(
          `pageSetup.${mf.key}`,
          'pageSetup',
          mf.label,
          `${mm} mm`,
          entry.evidenceQuote,
          (d) => {
            d[mf.formKey] = mm;
          }
        );
      }
    }

    const protectEntry = parseEvidenceEntry(pageSetup.protectFirstPage, sourceTextForGrounding);
    if (protectEntry && typeof protectEntry.value === 'boolean') {
      const protectVal = protectEntry.value;
      pushProposal(
        'pageSetup.protectFirstPage',
        'pageSetup',
        isEn ? 'First Page (Cover) Protection' : 'İlk Sayfa (Kapak) Koruması',
        isEn ? (protectVal ? 'Yes' : 'No') : protectVal ? 'Koru' : 'Koruma Kapalı',
        protectEntry.evidenceQuote,
        (d) => {
          d.protectFirstPage = protectVal;
        }
      );
    }
  }

  // --- 02 · Typography & Footnotes ---
  const typography = isPlainObject(parsed.typography) ? parsed.typography : null;
  if (typography) {
    let hasValidFontSizePairs = false;
    const pairsEntry = parseEvidenceEntry(typography.fontSizePairs, sourceTextForGrounding);
    if (pairsEntry && Array.isArray(pairsEntry.value)) {
      const seenFonts = new Set<string>();
      const validPairs: Array<{ fontFamily: string; sizePt: number }> = [];
      for (const item of pairsEntry.value) {
        if (!isPlainObject(item)) continue;
        if (typeof item.fontFamily !== 'string') continue;
        const cleanFont = item.fontFamily
          .replace(/[\u0000-\u001F\u007F]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!cleanFont || cleanFont.length > 80) continue;
        if (!isFiniteInRange(item.sizePt, 6, 48)) continue;
        const key = cleanFont.toLowerCase();
        if (!seenFonts.has(key)) {
          seenFonts.add(key);
          const pt = Math.round(item.sizePt * 100) / 100;
          validPairs.push({ fontFamily: cleanFont, sizePt: pt });
        }
      }
      if (validPairs.length > 0 && validPairs.length <= 12) {
        hasValidFontSizePairs = true;
        const formattedPairs = validPairs
          .map((pair) => `${pair.fontFamily} (${pair.sizePt} pt)`)
          .join(', ');
        pushProposal(
          'typography.fontSizePairs',
          'typography',
          isEn ? 'Font–Size Pairs' : 'Yazı Tipi–Punto Eşleşmeleri',
          formattedPairs,
          pairsEntry.evidenceQuote,
          (d) => {
            const synced = syncTypographyFieldsFromPairs(
              validPairs.map((pair) => ({ ...pair }))
            );
            d.fontSizePairs = synced.fontSizePairs;
            d.allowedFonts = synced.allowedFonts;
            d.fontSizePt = synced.fontSizePt;
          }
        );
      }
    }

    // Suppress redundant separate allowedFonts / fontSizePt proposals when valid fontSizePairs is present
    if (!hasValidFontSizePairs) {
      const fontsEntry = parseEvidenceEntry(typography.allowedFonts, sourceTextForGrounding);
      if (fontsEntry && Array.isArray(fontsEntry.value)) {
        const seen = new Set<string>();
        const fonts: string[] = [];
        for (const item of fontsEntry.value) {
          if (typeof item !== 'string') continue;
          const clean = item.trim();
          if (clean.length < 2 || clean.length > 80) continue;
          const key = clean.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            fonts.push(clean);
          }
        }
        if (fonts.length > 0 && fonts.length <= 10) {
          pushProposal(
            'typography.allowedFonts',
            'typography',
            isEn ? 'Font Family' : 'Yazı Tipi (Font)',
            fonts.join(', '),
            fontsEntry.evidenceQuote,
            (d) => {
              d.allowedFonts = [...fonts];
              syncLegacyTypographyDraft(d);
            }
          );
        }
      }

      const fontSizeEntry = parseEvidenceEntry(typography.fontSizePt, sourceTextForGrounding);
      if (fontSizeEntry && isFiniteInRange(fontSizeEntry.value, 5, 72)) {
        const pt = Math.round(fontSizeEntry.value * 100) / 100;
        pushProposal(
          'typography.fontSizePt',
          'typography',
          isEn ? 'Body Font Size' : 'Gövde Yazı Boyutu',
          `${pt} pt`,
          fontSizeEntry.evidenceQuote,
          (d) => {
            d.fontSizePt = pt;
            syncLegacyTypographyDraft(d);
          }
        );
      }
    }

    const lineSpacingEntry = parseEvidenceEntry(typography.lineSpacing, sourceTextForGrounding);
    if (lineSpacingEntry) {
      const snapped = snapValidLineSpacing(lineSpacingEntry.value);
      if (snapped !== null) {
        pushProposal(
          'typography.lineSpacing',
          'typography',
          isEn ? 'Body Line Spacing' : 'Gövde Satır Aralığı',
          formatLineSpacingValue(snapped, locale),
          lineSpacingEntry.evidenceQuote,
          (d) => {
            d.lineSpacing = snapped;
          }
        );
      }
    }

    const spaceBeforeEntry = parseEvidenceEntry(typography.spaceBeforePt, sourceTextForGrounding);
    if (spaceBeforeEntry && isFiniteInRange(spaceBeforeEntry.value, 0, 120)) {
      const pt = Math.round(spaceBeforeEntry.value * 100) / 100;
      pushProposal(
        'typography.spaceBeforePt',
        'typography',
        isEn ? 'Space Before Paragraph' : 'Paragraf Öncesi Boşluk',
        `${pt} pt`,
        spaceBeforeEntry.evidenceQuote,
        (d) => {
          d.spaceBeforePt = pt;
        }
      );
    }

    const spaceAfterEntry = parseEvidenceEntry(typography.spaceAfterPt, sourceTextForGrounding);
    if (spaceAfterEntry && isFiniteInRange(spaceAfterEntry.value, 0, 120)) {
      const pt = Math.round(spaceAfterEntry.value * 100) / 100;
      pushProposal(
        'typography.spaceAfterPt',
        'typography',
        isEn ? 'Space After Paragraph' : 'Paragraf Sonrası Boşluk',
        `${pt} pt`,
        spaceAfterEntry.evidenceQuote,
        (d) => {
          d.spaceAfterPt = pt;
        }
      );
    }

    const indentEntry = parseLengthEntry(typography.firstLineIndent, sourceTextForGrounding);
    if (indentEntry) {
      const cm = convertLength(indentEntry.value, indentEntry.unit, 'cm');
      if (cm >= 0 && cm <= 15) {
        pushProposal(
          'typography.firstLineIndent',
          'typography',
          isEn ? 'First-Line Indent' : 'İlk Satır Girintisi',
          `${cm} cm`,
          indentEntry.evidenceQuote,
          (d) => {
            d.firstLineIndentCm = cm;
          }
        );
      }
    }

    const alignEntry = parseEvidenceEntry(typography.alignment, sourceTextForGrounding);
    if (alignEntry) {
      const aligned = parseAlignment(alignEntry.value);
      if (aligned) {
        pushProposal(
          'typography.alignment',
          'typography',
          isEn ? 'Paragraph Alignment' : 'Paragraf Hizalama',
          ALIGNMENT_LABELS[locale][aligned],
          alignEntry.evidenceQuote,
          (d) => {
            d.alignment = aligned;
          }
        );
      }
    }

    const fnSizeEntry = parseEvidenceEntry(typography.footnoteFontSizePt, sourceTextForGrounding);
    if (fnSizeEntry && isFiniteInRange(fnSizeEntry.value, 5, 72)) {
      const pt = Math.round(fnSizeEntry.value * 100) / 100;
      pushProposal(
        'typography.footnoteFontSizePt',
        'typography',
        isEn ? 'Footnote Font Size' : 'Dipnot Yazı Boyutu',
        `${pt} pt`,
        fnSizeEntry.evidenceQuote,
        (d) => {
          d.footnoteFontSizePt = pt;
        }
      );
    }

    const fnSpacingEntry = parseEvidenceEntry(
      typography.footnoteLineSpacing,
      sourceTextForGrounding
    );
    if (fnSpacingEntry) {
      const snapped = snapValidLineSpacing(fnSpacingEntry.value);
      if (snapped !== null) {
        pushProposal(
          'typography.footnoteLineSpacing',
          'typography',
          isEn ? 'Footnote Line Spacing' : 'Dipnot Satır Aralığı',
          formatLineSpacingValue(snapped, locale),
          fnSpacingEntry.evidenceQuote,
          (d) => {
            d.footnoteLineSpacing = snapped;
          }
        );
      }
    }
  }

  // --- 03 · Headings (H1–H4) ---
  const headings = isPlainObject(parsed.headings) ? parsed.headings : null;
  if (headings) {
    const levelKeys = ['level_1', 'level_2', 'level_3', 'level_4'] as const;
    for (const lvlKey of levelKeys) {
      const lvlObj = isPlainObject(headings[lvlKey]) ? headings[lvlKey] : null;
      if (!lvlObj) continue;
      const hLabel = `H${lvlKey.slice(-1)}`;

      const updateLvl = (
        draft: ManualRuleFormState,
        patch: Partial<HeadingFormDetail>
      ) => {
        draft.headings[lvlKey] = {
          ...draft.headings[lvlKey],
          ...patch,
        };
      };

      const sizeEntry = parseEvidenceEntry(lvlObj.sizePt, sourceTextForGrounding);
      if (sizeEntry && isFiniteInRange(sizeEntry.value, 5, 72)) {
        const pt = Math.round(sizeEntry.value * 100) / 100;
        pushProposal(
          `headings.${lvlKey}.sizePt`,
          'headings',
          isEn ? `${hLabel} Font Size` : `${hLabel} Yazı Boyutu`,
          `${pt} pt`,
          sizeEntry.evidenceQuote,
          (d) => updateLvl(d, { sizePt: pt })
        );
      }

      const boldEntry = parseEvidenceEntry(lvlObj.bold, sourceTextForGrounding);
      if (boldEntry && typeof boldEntry.value === 'boolean') {
        const val = boldEntry.value;
        pushProposal(
          `headings.${lvlKey}.bold`,
          'headings',
          isEn ? `${hLabel} Bold` : `${hLabel} Kalınlık`,
          isEn ? (val ? 'Yes' : 'No') : val ? 'Kalın' : 'Normal',
          boldEntry.evidenceQuote,
          (d) => updateLvl(d, { bold: val })
        );
      }

      const italicEntry = parseEvidenceEntry(lvlObj.italic, sourceTextForGrounding);
      if (italicEntry && typeof italicEntry.value === 'boolean') {
        const val = italicEntry.value;
        pushProposal(
          `headings.${lvlKey}.italic`,
          'headings',
          isEn ? `${hLabel} Italic` : `${hLabel} İtalik`,
          isEn ? (val ? 'Yes' : 'No') : val ? 'İtalik' : 'Düz',
          italicEntry.evidenceQuote,
          (d) => updateLvl(d, { italic: val })
        );
      }

      const caseEntry = parseEvidenceEntry(lvlObj.caseType, sourceTextForGrounding);
      if (caseEntry) {
        const cNorm = normalizeEnumString(caseEntry.value);
        if (cNorm === 'uppercase' || cNorm === 'title_case') {
          pushProposal(
            `headings.${lvlKey}.caseType`,
            'headings',
            isEn ? `${hLabel} Letter Case` : `${hLabel} Harf Düzeni`,
            isEn
              ? cNorm === 'uppercase'
                ? 'ALL CAPS'
                : 'Title Case'
              : cNorm === 'uppercase'
              ? 'TÜMÜ BÜYÜK'
              : 'Baş Harfler Büyük',
            caseEntry.evidenceQuote,
            (d) => updateLvl(d, { caseType: cNorm })
          );
        }
      }

      const hAlignEntry = parseEvidenceEntry(lvlObj.alignment, sourceTextForGrounding);
      if (hAlignEntry) {
        const aligned = parseAlignment(hAlignEntry.value);
        if (aligned) {
          pushProposal(
            `headings.${lvlKey}.alignment`,
            'headings',
            isEn ? `${hLabel} Alignment` : `${hLabel} Hizalama`,
            ALIGNMENT_LABELS[locale][aligned],
            hAlignEntry.evidenceQuote,
            (d) => updateLvl(d, { alignment: aligned })
          );
        }
      }

      const sbEntry = parseEvidenceEntry(lvlObj.spaceBeforePt, sourceTextForGrounding);
      if (sbEntry && isFiniteInRange(sbEntry.value, 0, 120)) {
        const pt = Math.round(sbEntry.value * 100) / 100;
        pushProposal(
          `headings.${lvlKey}.spaceBeforePt`,
          'headings',
          isEn ? `${hLabel} Space Before` : `${hLabel} Önce Boşluk`,
          `${pt} pt`,
          sbEntry.evidenceQuote,
          (d) => updateLvl(d, { spaceBeforePt: pt })
        );
      }

      const saEntry = parseEvidenceEntry(lvlObj.spaceAfterPt, sourceTextForGrounding);
      if (saEntry && isFiniteInRange(saEntry.value, 0, 120)) {
        const pt = Math.round(saEntry.value * 100) / 100;
        pushProposal(
          `headings.${lvlKey}.spaceAfterPt`,
          'headings',
          isEn ? `${hLabel} Space After` : `${hLabel} Sonra Boşluk`,
          `${pt} pt`,
          saEntry.evidenceQuote,
          (d) => updateLvl(d, { spaceAfterPt: pt })
        );
      }

      const pbEntry = parseEvidenceEntry(lvlObj.pageBreakBefore, sourceTextForGrounding);
      if (pbEntry && typeof pbEntry.value === 'boolean') {
        const val = pbEntry.value;
        pushProposal(
          `headings.${lvlKey}.pageBreakBefore`,
          'headings',
          isEn ? `${hLabel} Page Break Before` : `${hLabel} Sayfa Başı`,
          isEn
            ? val
              ? 'Start on New Page'
              : 'Continue on Same Page'
            : val
            ? 'Yeni Sayfadan Başla'
            : 'Aynı Sayfada Devam',
          pbEntry.evidenceQuote,
          (d) => updateLvl(d, { pageBreakBefore: val })
        );
      }
    }
  }

  // --- 04 · Page Numbering ---
  const numbering = isPlainObject(parsed.numbering) ? parsed.numbering : null;
  if (numbering) {
    const posEntry = parseEvidenceEntry(numbering.pageNumberPosition, sourceTextForGrounding);
    if (posEntry) {
      const pNorm = normalizeEnumString(posEntry.value) as ManualRuleFormState['pageNumberPosition'];
      if (pNorm in PAGE_NUMBER_POS_LABELS[locale]) {
        pushProposal(
          'numbering.pageNumberPosition',
          'numbering',
          isEn ? 'Page Number Position' : 'Sayfa Numarası Konumu',
          PAGE_NUMBER_POS_LABELS[locale][pNorm],
          posEntry.evidenceQuote,
          (d) => {
            d.pageNumberPosition = pNorm;
          }
        );
      }
    }

    const styleEntry = parseEvidenceEntry(numbering.pageNumberStyle, sourceTextForGrounding);
    if (styleEntry) {
      const sNorm = normalizeEnumString(styleEntry.value) as ManualRuleFormState['pageNumberStyle'];
      if (sNorm in PAGE_NUMBER_STYLE_LABELS[locale]) {
        pushProposal(
          'numbering.pageNumberStyle',
          'numbering',
          isEn ? 'Page Number Format' : 'Sayfa Numarası Biçimi',
          PAGE_NUMBER_STYLE_LABELS[locale][sNorm],
          styleEntry.evidenceQuote,
          (d) => {
            d.pageNumberStyle = sNorm;
          }
        );
      }
    }

    const hideEntry = parseEvidenceEntry(numbering.hideFirstPageNumber, sourceTextForGrounding);
    if (hideEntry && typeof hideEntry.value === 'boolean') {
      const val = hideEntry.value;
      pushProposal(
        'numbering.hideFirstPageNumber',
        'numbering',
        isEn ? 'First Page Number Visibility' : 'İlk Sayfada Numara Görünürlüğü',
        isEn
          ? val
            ? 'Hide on First Page'
            : 'Show on First Page'
          : val
          ? 'İlk Sayfada Gizle'
          : 'İlk Sayfada Göster',
        hideEntry.evidenceQuote,
        (d) => {
          d.hideFirstPageNumber = val;
        }
      );
    }
  }

  // --- 05 · Visuals & BlockQuote ---
  const visuals = isPlainObject(parsed.visuals) ? parsed.visuals : null;
  if (visuals) {
    const bordersEntry = parseEvidenceEntry(visuals.tableVerticalBorders, sourceTextForGrounding);
    if (bordersEntry) {
      const bNorm = normalizeEnumString(bordersEntry.value);
      if (bNorm === 'forbid' || bNorm === 'allow') {
        pushProposal(
          'visuals.tableVerticalBorders',
          'visuals',
          isEn ? 'Table Vertical Borders' : 'Tablo Dikey Kenarlıkları',
          isEn
            ? bNorm === 'forbid'
              ? 'Forbid (No Vertical Lines)'
              : 'Require (Full Borders)'
            : bNorm === 'forbid'
            ? 'Yasakla (Dikey Çizgisiz)'
            : 'Zorunlu Tut (Tam Kenarlıklı)',
          bordersEntry.evidenceQuote,
          (d) => {
            d.tableVerticalBorders = bNorm;
          }
        );
      }
    }

    const tblSizeEntry = parseEvidenceEntry(visuals.tableFontSizePt, sourceTextForGrounding);
    if (tblSizeEntry && isFiniteInRange(tblSizeEntry.value, 5, 72)) {
      const pt = Math.round(tblSizeEntry.value * 100) / 100;
      pushProposal(
        'visuals.tableFontSizePt',
        'visuals',
        isEn ? 'Table Cell Font Size' : 'Tablo İçi Yazı Boyutu',
        `${pt} pt`,
        tblSizeEntry.evidenceQuote,
        (d) => {
          d.tableFontSizePt = pt;
        }
      );
    }

    const tblCapSizeEntry = parseEvidenceEntry(
      visuals.tableCaptionFontSizePt,
      sourceTextForGrounding
    );
    if (tblCapSizeEntry && isFiniteInRange(tblCapSizeEntry.value, 5, 72)) {
      const pt = Math.round(tblCapSizeEntry.value * 100) / 100;
      pushProposal(
        'visuals.tableCaptionFontSizePt',
        'visuals',
        isEn ? 'Table Caption Font Size' : 'Tablo Başlığı Yazı Boyutu',
        `${pt} pt`,
        tblCapSizeEntry.evidenceQuote,
        (d) => {
          d.tableCaptionFontSizePt = pt;
        }
      );
    }

    const tblCapPosEntry = parseEvidenceEntry(
      visuals.tableCaptionPosition,
      sourceTextForGrounding
    );
    if (tblCapPosEntry) {
      const pos = normalizeEnumString(tblCapPosEntry.value);
      if (pos === 'above' || pos === 'below') {
        pushProposal(
          'visuals.tableCaptionPosition',
          'visuals',
          isEn ? 'Table Caption Position' : 'Tablo Başlığı Konumu',
          isEn
            ? `${CAPTION_POS_LABELS.en[pos]} Table`
            : pos === 'above'
            ? 'Tablo Üstünde'
            : 'Tablo Altında',
          tblCapPosEntry.evidenceQuote,
          (d) => {
            d.tableCaptionPosition = pos;
          }
        );
      }
    }

    const figCapSizeEntry = parseEvidenceEntry(
      visuals.figureCaptionFontSizePt,
      sourceTextForGrounding
    );
    if (figCapSizeEntry && isFiniteInRange(figCapSizeEntry.value, 5, 72)) {
      const pt = Math.round(figCapSizeEntry.value * 100) / 100;
      pushProposal(
        'visuals.figureCaptionFontSizePt',
        'visuals',
        isEn ? 'Figure Caption Font Size' : 'Şekil Başlığı Yazı Boyutu',
        `${pt} pt`,
        figCapSizeEntry.evidenceQuote,
        (d) => {
          d.figureCaptionFontSizePt = pt;
        }
      );
    }

    const figCapPosEntry = parseEvidenceEntry(
      visuals.figureCaptionPosition,
      sourceTextForGrounding
    );
    if (figCapPosEntry) {
      const pos = normalizeEnumString(figCapPosEntry.value);
      if (pos === 'above' || pos === 'below') {
        pushProposal(
          'visuals.figureCaptionPosition',
          'visuals',
          isEn ? 'Figure Caption Position' : 'Şekil Başlığı Konumu',
          isEn ? `${CAPTION_POS_LABELS.en[pos]} Figure` : `Şekil ${CAPTION_POS_LABELS.tr[pos]}`,
          figCapPosEntry.evidenceQuote,
          (d) => {
            d.figureCaptionPosition = pos;
          }
        );
      }
    }

    const bqSizeEntry = parseEvidenceEntry(visuals.blockQuoteFontSizePt, sourceTextForGrounding);
    if (bqSizeEntry && isFiniteInRange(bqSizeEntry.value, 5, 72)) {
      const pt = Math.round(bqSizeEntry.value * 100) / 100;
      pushProposal(
        'visuals.blockQuoteFontSizePt',
        'visuals',
        isEn ? 'Block Quote Font Size' : 'Blok Alıntı Yazı Boyutu',
        `${pt} pt`,
        bqSizeEntry.evidenceQuote,
        (d) => {
          d.blockQuoteFontSizePt = pt;
        }
      );
    }

    const bqSpacingEntry = parseEvidenceEntry(
      visuals.blockQuoteLineSpacing,
      sourceTextForGrounding
    );
    if (bqSpacingEntry) {
      const snapped = snapValidLineSpacing(bqSpacingEntry.value);
      if (snapped !== null) {
        pushProposal(
          'visuals.blockQuoteLineSpacing',
          'visuals',
          isEn ? 'Block Quote Line Spacing' : 'Blok Alıntı Satır Aralığı',
          formatLineSpacingValue(snapped, locale),
          bqSpacingEntry.evidenceQuote,
          (d) => {
            d.blockQuoteLineSpacing = snapped;
          }
        );
      }
    }

    const bqIndentEntry = parseLengthEntry(visuals.blockQuoteLeftIndent, sourceTextForGrounding);
    if (bqIndentEntry) {
      const cm = convertLength(bqIndentEntry.value, bqIndentEntry.unit, 'cm');
      if (cm >= 0 && cm <= 15) {
        pushProposal(
          'visuals.blockQuoteLeftIndent',
          'visuals',
          isEn ? 'Block Quote Left Indent' : 'Blok Alıntı Sol Girinti',
          `${cm} cm`,
          bqIndentEntry.evidenceQuote,
          (d) => {
            d.blockQuoteLeftIndentCm = cm;
          }
        );
      }
    }
  }

  // --- 06 · Word Limits ---
  const wordLimits = isPlainObject(parsed.wordLimits) ? parsed.wordLimits : null;
  if (wordLimits) {
    const minEntry = parseEvidenceEntry(wordLimits.minWords, sourceTextForGrounding);
    const maxEntry = parseEvidenceEntry(wordLimits.maxWords, sourceTextForGrounding);

    const validMin =
      minEntry &&
      typeof minEntry.value === 'number' &&
      Number.isInteger(minEntry.value) &&
      minEntry.value >= 0 &&
      minEntry.value <= 10_000_000
        ? minEntry.value
        : null;
    const validMax =
      maxEntry &&
      typeof maxEntry.value === 'number' &&
      Number.isInteger(maxEntry.value) &&
      maxEntry.value >= 0 &&
      maxEntry.value <= 10_000_000
        ? maxEntry.value
        : null;

    // Reject contradictory min > max pair
    const pairValid = validMin === null || validMax === null || validMin <= validMax;
    if (pairValid) {
      if (validMin !== null && minEntry) {
        pushProposal(
          'wordLimits.minWords',
          'wordLimits',
          isEn ? 'Minimum Word Count' : 'Minimum Kelime Sayısı',
          isEn
            ? `${validMin.toLocaleString('en-US')} words`
            : `${validMin.toLocaleString('tr-TR')} kelime`,
          minEntry.evidenceQuote,
          (d) => {
            d.minWords = validMin;
          }
        );
      }
      if (validMax !== null && maxEntry) {
        pushProposal(
          'wordLimits.maxWords',
          'wordLimits',
          isEn ? 'Maximum Word Count' : 'Maksimum Kelime Sayısı',
          isEn
            ? `${validMax.toLocaleString('en-US')} words`
            : `${validMax.toLocaleString('tr-TR')} kelime`,
          maxEntry.evidenceQuote,
          (d) => {
            d.maxWords = validMax;
          }
        );
      }
    }
  }

  return proposals;
}

function syncLegacyTypographyDraft(draft: ManualRuleFormState): void {
  const pairs: FontSizePair[] =
    draft.allowedFonts.length > 0
      ? draft.allowedFonts.map((fontFamily) => ({
          fontFamily,
          sizePt: draft.fontSizePt,
        }))
      : draft.fontSizePt !== ''
      ? [{ fontFamily: '', sizePt: draft.fontSizePt }]
      : [];
  const synced = syncTypographyFieldsFromPairs(pairs);
  draft.fontSizePairs = synced.fontSizePairs;
  draft.allowedFonts = synced.allowedFonts;
  draft.fontSizePt = synced.fontSizePt;
}

function cloneRuleForm(form: ManualRuleFormState): ManualRuleFormState {
  return {
    ...form,
    allowedFonts: [...form.allowedFonts],
    fontSizePairs: Array.isArray(form.fontSizePairs)
      ? form.fontSizePairs.map((pair) => ({ ...pair }))
      : [],
    headings: {
      level_1: { ...form.headings.level_1 },
      level_2: { ...form.headings.level_2 },
      level_3: { ...form.headings.level_3 },
      level_4: { ...form.headings.level_4 },
    },
  };
}

/**
 * Compiles selected ExtractedRuleProposals onto a cloned ManualRuleFormState,
 * automatically enabling optional module switches when any field in that module is applied.
 */
export function compileProposalsToRuleForm(
  proposals: ExtractedRuleProposal[],
  baseForm: ManualRuleFormState = EMPTY_MANUAL_RULE_FORM
): ManualRuleFormState {
  const draft = cloneRuleForm(baseForm);
  let updatedMinWords = false;
  let updatedMaxWords = false;

  for (const proposal of proposals) {
    proposal.applyToForm(draft);
    if (proposal.id === 'wordLimits.minWords') {
      updatedMinWords = true;
    } else if (proposal.id === 'wordLimits.maxWords') {
      updatedMaxWords = true;
    }

    if (proposal.category === 'headings') {
      draft.headingsEnabled = true;
    } else if (proposal.category === 'numbering') {
      draft.pageNumberingEnabled = true;
    } else if (proposal.category === 'visuals') {
      draft.visualsEnabled = true;
    } else if (proposal.category === 'wordLimits') {
      draft.wordLimitEnabled = true;
    }
  }

  // Guard against inverted word limits when merging onto a non-empty baseForm.
  if (
    draft.minWords !== '' &&
    draft.maxWords !== '' &&
    draft.minWords > draft.maxWords
  ) {
    if (updatedMaxWords && !updatedMinWords) {
      draft.minWords = '';
    } else if (updatedMinWords && !updatedMaxWords) {
      draft.maxWords = '';
    } else {
      draft.minWords = '';
      draft.maxWords = '';
    }
  }

  return draft;
}
