/**
 * XML and Rule Helpers for OpenXML Auto-Fix Engine
 */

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

export function getOrCreateChild(
  doc: Document,
  parent: Element,
  tagName: string
): Element {
  let el = parent.getElementsByTagName(tagName)[0];
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    parent.appendChild(el);
  }
  return el;
}

export function insertInPPrOrder(pPr: Element, newChild: Element): void {
  if (newChild.parentNode === pPr) {
    return;
  }
  const childTag = newChild.nodeName;
  const targetIndex = PPR_SEQUENCE.indexOf(childTag);

  if (targetIndex === -1) {
    pPr.appendChild(newChild);
    return;
  }

  const siblings = Array.from(pPr.children);
  const nextSibling = siblings.find((sibling) => {
    const sIndex = PPR_SEQUENCE.indexOf(sibling.nodeName);
    return sIndex > targetIndex;
  });

  if (nextSibling) {
    pPr.insertBefore(newChild, nextSibling);
  } else {
    pPr.appendChild(newChild);
  }
}

export function getOrCreateChildInPPr(
  doc: Document,
  pPr: Element,
  tagName: string
): Element {
  let el = pPr.getElementsByTagName(tagName)[0];
  if (!el) {
    el = doc.createElementNS(WORD_PROCESSING_ML_NS, tagName);
    insertInPPrOrder(pPr, el);
  }
  return el;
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

export function toTurkishUpper(str: string): string {
  return str.toLocaleUpperCase('tr-TR');
}
