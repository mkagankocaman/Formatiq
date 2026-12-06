/**
 * Shared Heading Classification, Protected Run Detection, and Turkish Case Utilities
 * Used identically by both OpenXML Parser and AutoFixer so detection and fixing stay 100% aligned.
 */

export const TITLE_CASE_PARTICLES = new Set([
  've', 'veya', 'ile', 'de', 'da', 'ki', 'mi', 'mı', 'mu', 'mü',
  'ya', 'hem', 'ne', 'için', 'gibi', 'kadar', 'göre', 'karşı', 'üzere',
  'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'the', 'a', 'an', 'with', 'by', 'from', 'as', 'is', 'nor'
]);

const LEADING_NUMBER_PREFIX_REGEX =
  /^(?:BÖLÜM\s+[IVXLCDM\d]+\s*[:.\-–—]?\s*|\d+(?:\.\d+)*\.?\s*|[IVXLCDM]+[.)]\s*)/iu;

/**
 * Finds the first direct child element of `parent` matching `tagName` (or local name).
 */
export function getDirectChildElement(
  parent: Element | undefined | null,
  tagName: string
): Element | null {
  if (!parent || !parent.childNodes) return null;
  const localTarget = tagName.includes(':') ? tagName.split(':')[1] : tagName;
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i];
    if (child.nodeType === 1) {
      const el = child as Element;
      const elLocal =
        el.localName || (el.nodeName.includes(':') ? el.nodeName.split(':')[1] : el.nodeName);
      if (el.nodeName === tagName || elLocal === localTarget) {
        return el;
      }
    }
  }
  return null;
}

const SKIP_RUN_CONTAINERS = new Set([
  'txbxContent',
  'pict',
  'drawing',
  'tbl',
  'del',
  'moveFrom',
  'p',
]);

/**
 * Collects visible `<w:r>` runs belonging directly to a paragraph (including hyperlink/ins/smartTag),
 * excluding nested tables, textboxes, drawings, and tracked deletions (`<w:del>` / `<w:moveFrom>`).
 */
export function collectVisibleParagraphRuns(pNode: Element): Element[] {
  const runs: Element[] = [];
  const walk = (node: Element) => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const local =
        el.localName || (el.nodeName.includes(':') ? el.nodeName.split(':')[1] : el.nodeName);
      if (SKIP_RUN_CONTAINERS.has(local)) continue;
      if (local === 'r') {
        runs.push(el);
      } else if (
        local === 'hyperlink' ||
        local === 'ins' ||
        local === 'smartTag' ||
        local === 'fldSimple' ||
        local === 'sdtContent'
      ) {
        walk(el);
      }
    }
  };
  walk(pNode);
  return runs;
}

/**
 * Checks whether a `<w:r>` run has special semantics (superscript, subscript, footnote/endnote reference,
 * math/symbol/monospace font) that must NOT be overwritten by body typography rules.
 */
export function isProtectedRun(r: Element): boolean {
  const rPr = getDirectChildElement(r, 'w:rPr');
  if (!rPr) return false;

  const vertAlign = getDirectChildElement(rPr, 'w:vertAlign');
  const val = vertAlign?.getAttribute('w:val');
  if (val === 'superscript' || val === 'subscript') {
    return true;
  }

  const rStyle = getDirectChildElement(rPr, 'w:rStyle')?.getAttribute('w:val');
  if (rStyle && /footnote|endnote|b[aş]vuru|ref/i.test(rStyle)) {
    return true;
  }
  if (
    getDirectChildElement(r, 'w:footnoteReference') ||
    getDirectChildElement(r, 'w:endnoteReference')
  ) {
    return true;
  }

  const rFonts = getDirectChildElement(rPr, 'w:rFonts');
  if (rFonts) {
    const ascii = (rFonts.getAttribute('w:ascii') || '').toLowerCase();
    const hAnsi = (rFonts.getAttribute('w:hAnsi') || '').toLowerCase();
    const cs = (rFonts.getAttribute('w:cs') || '').toLowerCase();
    const isSpecialFont = [ascii, hAnsi, cs].some(
      (f) =>
        f.includes('math') ||
        f.includes('symbol') ||
        f.includes('wingdings') ||
        f.includes('webdings') ||
        f.includes('consolas') ||
        f.includes('courier')
    );
    if (isSpecialFont) return true;
  }

  return false;
}

/**
 * Classifies heading capitalization after stripping leading numbering/roman prefixes
 * (e.g. "4.8.1. Metin Kısmının Numaralanması" -> "title_case",
 * "4.8.1. Metin kısmının numaralanması" -> "mixed").
 */
export function classifyHeadingCase(
  rawText: string
): 'uppercase' | 'title_case' | 'lowercase' | 'mixed' {
  const trimmed = rawText.trim();
  const hasLetters = /\p{L}/u.test(trimmed);
  if (!hasLetters) return 'mixed';

  if (trimmed === trimmed.toLocaleUpperCase('tr-TR')) {
    return 'uppercase';
  }
  if (trimmed === trimmed.toLocaleLowerCase('tr-TR')) {
    return 'lowercase';
  }

  const stripped = trimmed.replace(LEADING_NUMBER_PREFIX_REGEX, '').trim();
  const targetText = stripped.length > 0 ? stripped : trimmed;

  const words = targetText.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (words.length === 0) return 'mixed';

  let allCapitalized = true;
  let allLower = true;

  words.forEach((rawWord, idx) => {
    const cleanWord = rawWord.replace(/^['"(\[{«\-–—]+|['")\]}».,:;!?]+$/g, '');
    const firstLetterMatch = cleanWord.match(/\p{L}/u);
    if (!firstLetterMatch) return;

    const firstChar = firstLetterMatch[0];
    const isFirstUpper = firstChar === firstChar.toLocaleUpperCase('tr-TR');
    const lowerWord = cleanWord.toLocaleLowerCase('tr-TR');
    const isParticle = idx > 0 && TITLE_CASE_PARTICLES.has(lowerWord);

    if (isFirstUpper) {
      allLower = false;
    } else if (!isParticle) {
      allCapitalized = false;
    }
  });

  if (allLower) return 'lowercase';
  if (allCapitalized) return 'title_case';
  return 'mixed';
}

export interface HeadingDetectInput {
  pText: string;
  pStyle: string;
  styleName?: string;
  outlineLvl?: number;
  isInsideTable?: boolean;
  isTocOrLeader?: boolean;
  isCaption?: boolean;
  isInstructionOrSentence?: boolean;
}

/**
 * Determines heading hierarchy level (1..4) or 0 (non-heading) consistently across Parser and AutoFixer.
 */
export function detectHeadingLevel(input: HeadingDetectInput): 0 | 1 | 2 | 3 | 4 {
  const {
    pText,
    pStyle,
    styleName = '',
    outlineLvl = -1,
    isInsideTable = false,
    isTocOrLeader = false,
    isCaption = false,
    isInstructionOrSentence = false,
  } = input;

  if (!pText || isInsideTable || isTocOrLeader || isInstructionOrSentence || isCaption) {
    return 0;
  }

  if (outlineLvl === 0) return 1;
  if (outlineLvl === 1) return 2;
  if (outlineLvl === 2) return 3;
  if (outlineLvl === 3) return 4;

  const combinedStyleKey = `${pStyle.toLowerCase()} ${styleName.toLowerCase()}`;
  const isH1Style = /(?:^|\s)(?:heading\s*1|ba[sş]?l[iı]?k\s*1|balk1|title)(?:\s|$)/i.test(
    combinedStyleKey
  );
  const isH2Style = /(?:^|\s)(?:heading\s*2|ba[sş]?l[iı]?k\s*2|balk2)(?:\s|$)/i.test(
    combinedStyleKey
  );
  const isH3Style = /(?:^|\s)(?:heading\s*3|ba[sş]?l[iı]?k\s*3|balk3)(?:\s|$)/i.test(
    combinedStyleKey
  );
  const isH4Style = /(?:^|\s)(?:heading\s*4|ba[sş]?l[iı]?k\s*4|balk4)(?:\s|$)/i.test(
    combinedStyleKey
  );

  const isL1Text =
    /^(BÖLÜM\s+[IVXLCDM\d]+.*|[\dIVXLCDM]+\.?\s*BÖLÜM.*|(?:BİRİNCİ|İKİNCİ|ÜÇÜNCÜ|DÖRDÜNCÜ|BEŞİNCİ|ALTINCI)\s*BÖLÜM.*|\d+\.\s+[A-ZÇĞİÖŞÜ\s]{3,}|GİRİŞ|SONUÇ|ÖZ|ÖNSÖZ|KAYNAKÇA|KAYNAKLAR|REFERENCES|BİBLİYOGRAFYA\s*\/\s*KAYNAKÇA|ÖZET|ABSTRACT|İÇİNDEKİLER|TABLOLAR LİSTESİ|ŞEKİLLER LİSTESİ|KISALTMALAR|EKLER|ÖZGEÇMİŞ)$/iu.test(
      pText
    );
  const isL4Text = /^(\d+\.\d+\.\d+\.\d+\.?\s+\p{L})/iu.test(pText);
  const isL3Text = !isL4Text && /^(\d+\.\d+\.\d+\.?\s+\p{L})/iu.test(pText);
  const isL2Text = !isL3Text && !isL4Text && /^(\d+\.\d+\.?\s+\p{L})/iu.test(pText);

  if (isH4Style || (isL4Text && pText.length < 120 && !pText.endsWith('.'))) return 4;
  if (isH3Style || (isL3Text && pText.length < 120 && !pText.endsWith('.'))) return 3;
  if (isH2Style || (isL2Text && pText.length < 120 && !pText.endsWith('.'))) return 2;
  if (isH1Style || (isL1Text && pText.length < 90)) return 1;

  return 0;
}

export interface BlockQuoteDetectInput {
  pText: string;
  pStyle: string;
  styleName?: string;
  leftIndentCm: number;
  hangingCm: number;
  isInsideTable?: boolean;
  isHeading?: boolean;
  isListParagraph?: boolean;
}

/**
 * Classifies block quote paragraphs consistently across OpenXML Parser and AutoFixer,
 * explicitly excluding hanging-indent entries such as Bibliography / Kaynakça paragraphs.
 */
export function isBlockQuoteParagraph(input: BlockQuoteDetectInput): boolean {
  const {
    pText,
    pStyle,
    styleName = '',
    leftIndentCm,
    hangingCm,
    isInsideTable = false,
    isHeading = false,
    isListParagraph = false,
  } = input;
  if (!pText || isInsideTable || isHeading || isListParagraph) return false;
  // Exclude hanging-indent paragraphs (e.g. Bibliography/Kaynakça entries)
  if (hangingCm > 0.05) return false;
  const styleKey = `${pStyle.toLowerCase()} ${styleName.toLowerCase()}`;
  return (leftIndentCm >= 0.8 || /quote|al[iı]nt[iı]|blok/i.test(styleKey)) && pText.length > 50;
}

function paragraphHasPageBreakElement(p: Element): boolean {
  const brs = p.getElementsByTagName('w:br');
  for (let i = 0; i < brs.length; i++) {
    if (brs[i].getAttribute('w:type') === 'page') {
      return true;
    }
  }
  return false;
}

function paragraphHasNonContinuousSectionBreak(p: Element): boolean {
  const pPr = getDirectChildElement(p, 'w:pPr');
  const sectPr = getDirectChildElement(pPr, 'w:sectPr');
  if (!sectPr) return false;
  const typeEl = getDirectChildElement(sectPr, 'w:type');
  const typeVal = (typeEl?.getAttribute('w:val') || '').toLowerCase();
  return typeVal !== 'continuous';
}

function paragraphHasVisibleContent(p: Element): boolean {
  if (
    p.getElementsByTagName('w:drawing').length > 0 ||
    p.getElementsByTagName('w:pict').length > 0
  ) {
    return true;
  }
  const runs = collectVisibleParagraphRuns(p);
  for (const r of runs) {
    const ts = r.getElementsByTagName('w:t');
    for (let i = 0; i < ts.length; i++) {
      if ((ts[i].textContent || '').trim().length > 0) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks whether paragraph `paragraphs[idx]` starts on a new page via:
 * - explicit `<w:pageBreakBefore>` (or inherited style `pageBreakBefore`), OR
 * - any `<w:br w:type="page"/>` or non-continuous `<w:sectPr>` in preceding empty spacer
 *   paragraphs or the immediately preceding non-empty paragraph.
 */
export function hasPrecedingPageBreak(
  paragraphs: Element[],
  idx: number,
  stylePageBreak = false
): boolean {
  const current = paragraphs[idx];
  if (!current) return false;

  const pPr = getDirectChildElement(current, 'w:pPr');
  const pbNode = getDirectChildElement(pPr, 'w:pageBreakBefore');
  if (pbNode) {
    const val = pbNode.getAttribute('w:val');
    if (val !== '0' && val !== 'false') {
      return true;
    }
  } else if (stylePageBreak) {
    return true;
  }

  // Walk backward through empty spacer paragraphs until reaching the nearest content paragraph
  for (let prevIdx = idx - 1; prevIdx >= 0; prevIdx--) {
    const prevP = paragraphs[prevIdx];
    if (!prevP) break;

    if (paragraphHasPageBreakElement(prevP) || paragraphHasNonContinuousSectionBreak(prevP)) {
      return true;
    }

    if (paragraphHasVisibleContent(prevP)) {
      break;
    }
  }

  return false;
}
