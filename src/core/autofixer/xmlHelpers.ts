/**
 * XML and Rule Helpers for OpenXML Auto-Fix Engine
 */
import { TITLE_CASE_PARTICLES, getDirectChildElement } from '../parser/headingClassifier';

export function isValidValue<T>(val: T | null | undefined): val is T {
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (
      trimmed === 'none' ||
      trimmed === '' ||
      trimmed === 'null' ||
      trimmed === 'undefined'
    ) {
      return false;
    }
  }
  return true;
}

export function hasValidAllowed(allowed: string[] | null | undefined): boolean {
  if (!allowed || !Array.isArray(allowed) || allowed.length === 0) return false;
  return allowed.some((a) => isValidValue(a));
}

export const WORD_PROCESSING_ML_NS =
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export const RELATIONSHIPS_NS =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const PPR_SEQUENCE = [
  'w:pStyle',
  'w:keepNext',
  'w:keepLines',
  'w:pageBreakBefore',
  'w:framePr',
  'w:widowControl',
  'w:numPr',
  'w:pBdr',
  'w:shd',
  'w:tabs',
  'w:spacing',
  'w:ind',
  'w:contextualSpacing',
  'w:jc',
  'w:textDirection',
  'w:textAlignment',
  'w:outlineLvl',
  'w:rPr',
  'w:sectPr'
];

// Standard ECMA-376 child ordering inside <w:rPr> (CT_RPr)
const RPR_SEQUENCE = [
  'w:rStyle',
  'w:rFonts',
  'w:b',
  'w:bCs',
  'w:i',
  'w:iCs',
  'w:caps',
  'w:smallCaps',
  'w:strike',
  'w:dstrike',
  'w:outline',
  'w:shadow',
  'w:emboss',
  'w:imprint',
  'w:noProof',
  'w:snapToGrid',
  'w:vanish',
  'w:webHidden',
  'w:color',
  'w:spacing',
  'w:w',
  'w:kern',
  'w:position',
  'w:sz',
  'w:szCs',
  'w:highlight',
  'w:u',
  'w:effect',
  'w:bdr',
  'w:shd',
  'w:fitText',
  'w:vertAlign',
  'w:rtl',
  'w:cs',
  'w:em',
  'w:lang',
  'w:eastAsianLayout',
  'w:specVanish',
  'w:oMath',
  'w:rPrChange',
];

// Standard ECMA-376 child ordering inside <w:tblPr> (CT_TblPr)
const TBLPR_SEQUENCE = [
  'w:tblStyle',
  'w:tblpPr',
  'w:tblOverlap',
  'w:bidiVisual',
  'w:tblStyleRowBandSize',
  'w:tblStyleColBandSize',
  'w:tblW',
  'w:jc',
  'w:tblCellSpacing',
  'w:tblInd',
  'w:tblBorders',
  'w:shd',
  'w:tblLayout',
  'w:tblCellMar',
  'w:tblLook',
  'w:tblCaption',
  'w:tblDescription',
  'w:tblPrChange',
];

// Standard ECMA-376 child ordering inside <w:sectPr>
const SECTPR_SEQUENCE = [
  'w:headerReference',
  'w:footerReference',
  'w:footnotePr',
  'w:endnotePr',
  'w:type',
  'w:pgSz',
  'w:pgMar',
  'w:paperSrc',
  'w:pgBorders',
  'w:lnNumType',
  'w:pgNumType',
  'w:cols',
  'w:formProt',
  'w:vAlign',
  'w:noEndnote',
  'w:titlePg',
  'w:textDirection',
  'w:bidi',
  'w:rtlGutter',
  'w:docGrid',
  'w:printerSettings',
  'w:sectPrChange'
];

export const getDirectChild = getDirectChildElement;

export function getOrCreateChild(
  doc: Document,
  parent: Element,
  tagName: string
): Element {
  let el = getDirectChild(parent, tagName);
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    parent.appendChild(el);
  }
  return el;
}

function insertInOrder(parent: Element, newChild: Element, sequence: string[]): void {
  if (newChild.parentNode === parent) {
    return;
  }
  const childTag = newChild.nodeName;
  const targetIndex = sequence.indexOf(childTag);

  if (targetIndex === -1) {
    parent.appendChild(newChild);
    return;
  }

  let nextSibling: Element | null = null;
  for (let i = 0; i < parent.childNodes.length; i++) {
    const sibling = parent.childNodes[i];
    if (sibling.nodeType !== 1) continue;
    const sEl = sibling as Element;
    const sIndex = sequence.indexOf(sEl.nodeName);
    if (sIndex > targetIndex) {
      nextSibling = sEl;
      break;
    }
  }

  if (nextSibling) {
    parent.insertBefore(newChild, nextSibling);
  } else {
    parent.appendChild(newChild);
  }
}

export function insertInPPrOrder(pPr: Element, newChild: Element): void {
  insertInOrder(pPr, newChild, PPR_SEQUENCE);
}

export function insertInRPrOrder(rPr: Element, newChild: Element): void {
  insertInOrder(rPr, newChild, RPR_SEQUENCE);
}

export function insertInTblPrOrder(tblPr: Element, newChild: Element): void {
  insertInOrder(tblPr, newChild, TBLPR_SEQUENCE);
}

export function insertInSectPrOrder(sectPr: Element, newChild: Element): void {
  insertInOrder(sectPr, newChild, SECTPR_SEQUENCE);
}

export function getOrCreateChildInPPr(
  doc: Document,
  pPr: Element,
  tagName: string
): Element {
  let el = getDirectChild(pPr, tagName);
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    insertInPPrOrder(pPr, el);
  }
  return el;
}

export function getOrCreateChildInRPr(
  doc: Document,
  rPr: Element,
  tagName: string
): Element {
  let el = getDirectChild(rPr, tagName);
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    insertInRPrOrder(rPr, el);
  }
  return el;
}

export function getOrCreateChildInTblPr(
  doc: Document,
  tblPr: Element,
  tagName: string
): Element {
  let el = getDirectChild(tblPr, tagName);
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    insertInTblPrOrder(tblPr, el);
  }
  return el;
}

export function getOrCreateChildInSectPr(
  doc: Document,
  sectPr: Element,
  tagName: string
): Element {
  let el = getDirectChild(sectPr, tagName);
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    insertInSectPrOrder(sectPr, el);
  }
  return el;
}

/**
 * Ensures `<w:tblPr>` is always the first child of `<w:tbl>` per ECMA-376 OpenXML schema.
 */
export function ensureTblPrFirst(tbl: Element, tblPr: Element): void {
  if (tblPr.parentNode !== tbl) {
    if (tbl.firstChild) {
      tbl.insertBefore(tblPr, tbl.firstChild);
    } else {
      tbl.appendChild(tblPr);
    }
  } else if (tbl.firstChild !== tblPr) {
    tbl.insertBefore(tblPr, tbl.firstChild);
  }
}

export function ensurePPrFirst(p: Element, pPr: Element): void {
  if (pPr.parentNode !== p) {
    if (p.firstChild) {
      p.insertBefore(pPr, p.firstChild);
    } else {
      p.appendChild(pPr);
    }
  } else if (p.firstChild !== pPr) {
    p.insertBefore(pPr, p.firstChild);
  }
}

/**
 * Ensures `<w:rPr>` is always the first child of `<w:r>` per ECMA-376 OpenXML schema.
 */
export function ensureRPrFirst(r: Element, rPr: Element): void {
  if (rPr.parentNode !== r) {
    if (r.firstChild) {
      r.insertBefore(rPr, r.firstChild);
    } else {
      r.appendChild(rPr);
    }
  } else if (r.firstChild !== rPr) {
    r.insertBefore(rPr, r.firstChild);
  }
}

/**
 * Sets explicit font family attributes on `<w:rFonts>` and removes theme font overrides
 * (`w:asciiTheme`, `w:hAnsiTheme`, `w:eastAsiaTheme`, `w:cstheme`) so Word respects the font.
 */
export function applyExplicitFont(rFonts: Element, fontName: string): void {
  rFonts.setAttribute('w:ascii', fontName);
  rFonts.setAttribute('w:hAnsi', fontName);
  rFonts.setAttribute('w:cs', fontName);
  rFonts.removeAttribute('w:asciiTheme');
  rFonts.removeAttribute('w:hAnsiTheme');
  rFonts.removeAttribute('w:eastAsiaTheme');
  rFonts.removeAttribute('w:cstheme');
}

export function toTurkishUpper(str: string): string {
  return str.toLocaleUpperCase('tr-TR');
}

/**
 * Converts heading text to Turkish Title Case while preserving leading numbers
 * ("1.2. "), acronyms ("ISO", "TBMM"), and keeping non-initial particles lowercase ("ve", "ile").
 */
export function toTurkishTitleCase(raw: string): string {
  // Split into whitespace and non-whitespace tokens to preserve spacing
  const tokens = raw.split(/(\s+)/);
  let seenWordAfterPrefix = false;

  return tokens
    .map((token) => {
      if (!token || /^\s+$/.test(token)) return token;
      // Preserve pure numbers or section numbers like "1.2.", "I.", "-"
      if (!/\p{L}/u.test(token)) return token;
      // Preserve Roman numerals at prefix positions (e.g. "II.", "IV")
      if (!seenWordAfterPrefix && /^[IVXLCDM]+[.):-]?$/i.test(token)) {
        return token.toLocaleUpperCase('tr-TR');
      }

      // Preserve short all-uppercase acronyms like "API", "TBMM", "ISO"
      const lettersOnly = token.replace(/[^\p{L}]/gu, '');
      if (
        lettersOnly.length >= 2 &&
        lettersOnly.length <= 6 &&
        lettersOnly === lettersOnly.toLocaleUpperCase('tr-TR') &&
        seenWordAfterPrefix
      ) {
        return token;
      }

      const lowerClean = lettersOnly.toLocaleLowerCase('tr-TR');
      const isParticle = seenWordAfterPrefix && TITLE_CASE_PARTICLES.has(lowerClean);
      seenWordAfterPrefix = true;

      if (isParticle) {
        return token.toLocaleLowerCase('tr-TR');
      }

      // Capitalize first letter inside token, lowercase the rest in tr-TR
      const lowerToken = token.toLocaleLowerCase('tr-TR');
      return lowerToken.replace(/\p{L}/u, (ch) => ch.toLocaleUpperCase('tr-TR'));
    })
    .join('');
}
