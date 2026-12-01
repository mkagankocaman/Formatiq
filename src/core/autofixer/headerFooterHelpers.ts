import {
  WORD_PROCESSING_ML_NS,
  applyExplicitFont,
  ensurePPrFirst,
  ensureRPrFirst,
  getDirectChild,
  getOrCreateChildInPPr,
  getOrCreateChildInRPr,
} from './xmlHelpers';

export function xmlHasPageField(xmlStr: string | undefined): boolean {
  if (!xmlStr) return false;
  return /\bPAGE\b/i.test(xmlStr) || /<w:pgNum\b/i.test(xmlStr);
}

function getLocalName(node: Node): string {
  const el = node as Element;
  if (el.localName) return el.localName;
  const name = el.nodeName || '';
  return name.includes(':') ? name.split(':')[1] : name;
}

function applyRunFontAndSize(
  doc: Document,
  r: Element,
  fontFamily: string | null,
  fontSizeHalfPt: number | null
): void {
  if (!fontFamily && !fontSizeHalfPt) return;
  const rPr = getDirectChild(r, 'w:rPr') || doc.createElementNS(WORD_PROCESSING_ML_NS, 'w:rPr');
  ensureRPrFirst(r, rPr);
  if (fontFamily) {
    const rFonts = getOrCreateChildInRPr(doc, rPr, 'w:rFonts');
    applyExplicitFont(rFonts, fontFamily);
  }
  if (fontSizeHalfPt) {
    const sz = getOrCreateChildInRPr(doc, rPr, 'w:sz');
    sz.setAttribute('w:val', String(fontSizeHalfPt));
    const szCs = getOrCreateChildInRPr(doc, rPr, 'w:szCs');
    szCs.setAttribute('w:val', String(fontSizeHalfPt));
  }
}

export function buildPageNumberParagraph(
  doc: Document,
  align: 'left' | 'center' | 'right',
  fontFamily: string | null,
  fontSizeHalfPt: number | null
): Element {
  const p = doc.createElementNS(WORD_PROCESSING_ML_NS, 'w:p');
  const pPr = doc.createElementNS(WORD_PROCESSING_ML_NS, 'w:pPr');
  const jc = doc.createElementNS(WORD_PROCESSING_ML_NS, 'w:jc');
  jc.setAttribute('w:val', align);
  pPr.appendChild(jc);
  p.appendChild(pPr);

  const makeRun = (childTag: string, attrs?: Record<string, string>, text?: string): Element => {
    const r = doc.createElementNS(WORD_PROCESSING_ML_NS, 'w:r');
    applyRunFontAndSize(doc, r, fontFamily, fontSizeHalfPt);
    const child = doc.createElementNS(WORD_PROCESSING_ML_NS, childTag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => child.setAttribute(k, v));
    }
    if (text !== undefined) {
      child.textContent = text;
    }
    r.appendChild(child);
    return r;
  };

  p.appendChild(makeRun('w:fldChar', { 'w:fldCharType': 'begin' }));
  p.appendChild(makeRun('w:instrText', { 'xml:space': 'preserve' }, ' PAGE '));
  p.appendChild(makeRun('w:fldChar', { 'w:fldCharType': 'separate' }));
  p.appendChild(makeRun('w:t', undefined, '1'));
  p.appendChild(makeRun('w:fldChar', { 'w:fldCharType': 'end' }));

  return p;
}

export function buildPageNumberPartXml(
  kind: 'header' | 'footer',
  align: 'left' | 'center' | 'right',
  fontFamily: string | null,
  fontSizeHalfPt: number | null
): string {
  const rootTag = kind === 'header' ? 'w:hdr' : 'w:ftr';
  const rFontsXml = fontFamily
    ? `<w:rFonts w:ascii="${fontFamily}" w:hAnsi="${fontFamily}" w:cs="${fontFamily}"/>`
    : '';
  const szXml = fontSizeHalfPt
    ? `<w:sz w:val="${fontSizeHalfPt}"/><w:szCs w:val="${fontSizeHalfPt}"/>`
    : '';
  const rPrXml = rFontsXml || szXml ? `<w:rPr>${rFontsXml}${szXml}</w:rPr>` : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<${rootTag} xmlns:w="${WORD_PROCESSING_ML_NS}">
  <w:p>
    <w:pPr>
      <w:jc w:val="${align}"/>
    </w:pPr>
    <w:r>${rPrXml}<w:fldChar w:fldCharType="begin"/></w:r>
    <w:r>${rPrXml}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r>${rPrXml}<w:fldChar w:fldCharType="separate"/></w:r>
    <w:r>${rPrXml}<w:t>1</w:t></w:r>
    <w:r>${rPrXml}<w:fldChar w:fldCharType="end"/></w:r>
  </w:p>
</${rootTag}>`;
}

function isTabOrPtabOnlyRun(el: Element): boolean {
  if (getLocalName(el) !== 'r') return false;
  let hasTab = false;
  for (let i = 0; i < el.childNodes.length; i++) {
    const child = el.childNodes[i];
    if (child.nodeType !== 1) continue;
    const local = getLocalName(child);
    if (local === 'rPr') continue;
    if (local === 'tab' || local === 'ptab') {
      hasTab = true;
    } else {
      return false;
    }
  }
  return hasTab;
}

function isWhitespaceTextOnlyRun(el: Element): boolean {
  if (getLocalName(el) !== 'r') return false;
  let hasTextNode = false;
  for (let i = 0; i < el.childNodes.length; i++) {
    const child = el.childNodes[i];
    if (child.nodeType !== 1) continue;
    const local = getLocalName(child);
    if (local === 'rPr') continue;
    if (local === 't') {
      hasTextNode = true;
      if ((child.textContent || '').trim().length > 0) return false;
    } else {
      return false;
    }
  }
  return hasTextNode;
}

interface PageFieldSpan {
  nodes: Element[];
}

/**
 * Finds all PAGE field nodes inside a paragraph container (`<w:p>` or `<w:sdtContent>`),
 * supporting `<w:fldSimple>`, `<w:pgNum/>`, and multi-run complex `PAGE` fields.
 */
function findPageFieldSpansInContainer(container: Element): PageFieldSpan[] {
  const spans: PageFieldSpan[] = [];
  const children = Array.from(container.childNodes).filter(
    (n) => n.nodeType === 1
  ) as Element[];

  const fieldStack: Array<{ startIdx: number; instr: string }> = [];

  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    const local = getLocalName(el);

    if (local === 'fldSimple') {
      const instr = el.getAttribute('w:instr') || '';
      if (/\bPAGE\b/i.test(instr)) {
        spans.push({ nodes: [el] });
      }
      continue;
    }

    if (local === 'sdt' || local === 'sdtContent' || local === 'hyperlink') {
      spans.push(...findPageFieldSpansInContainer(el));
      continue;
    }

    if (local !== 'r') continue;

    if (el.getElementsByTagName('w:pgNum').length > 0 && fieldStack.length === 0) {
      spans.push({ nodes: [el] });
      continue;
    }

    const fldChars = Array.from(el.getElementsByTagName('w:fldChar'));
    const instrNodes = Array.from(el.getElementsByTagName('w:instrText'));

    for (const fc of fldChars) {
      const fType = (fc.getAttribute('w:fldCharType') || '').toLowerCase();
      if (fType === 'begin') {
        fieldStack.push({ startIdx: i, instr: '' });
      }
    }

    if (fieldStack.length > 0 && instrNodes.length > 0) {
      const top = fieldStack[fieldStack.length - 1];
      for (const instrEl of instrNodes) {
        top.instr += ` ${instrEl.textContent || ''}`;
      }
    }

    for (const fc of fldChars) {
      const fType = (fc.getAttribute('w:fldCharType') || '').toLowerCase();
      if (fType === 'end' && fieldStack.length > 0) {
        const frame = fieldStack.pop()!;
        if (fieldStack.length === 0 && /\bPAGE\b/i.test(frame.instr)) {
          spans.push({ nodes: children.slice(frame.startIdx, i + 1) });
        }
      }
    }
  }

  return spans;
}

function paragraphHasOtherMeaningfulContent(
  p: Element,
  excludedNodes: Set<Node>
): boolean {
  const walk = (node: Element): boolean => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType !== 1) continue;
      if (excludedNodes.has(child)) continue;
      const el = child as Element;
      const local = getLocalName(el);
      if (local === 'pPr' || local === 'rPr') continue;
      if (local === 'drawing' || local === 'pict' || local === 'object') return true;
      if (local === 't' && (el.textContent || '').trim().length > 0) return true;
      if (local === 'instrText' && (el.textContent || '').trim().length > 0) return true;
      if (local === 'fldSimple') return true;
      if (walk(el)) return true;
    }
    return false;
  };
  return walk(p);
}

function partHasMeaningfulContent(root: Element): boolean {
  const emptyExclusions = new Set<Node>();
  const paragraphs = Array.from(root.getElementsByTagName('w:p'));
  for (const p of paragraphs) {
    if (paragraphHasOtherMeaningfulContent(p, emptyExclusions)) {
      return true;
    }
  }
  if (
    root.getElementsByTagName('w:drawing').length > 0 ||
    root.getElementsByTagName('w:pict').length > 0 ||
    root.getElementsByTagName('w:object').length > 0
  ) {
    return true;
  }
  return false;
}

function removePageFieldSpansFromParagraph(
  p: Element,
  spans: PageFieldSpan[],
  root: Element
): void {
  const removedParents = new Set<Element>();

  for (const span of spans) {
    for (const node of span.nodes) {
      const parent = node.parentNode as Element | null;
      if (parent) {
        removedParents.add(parent);
        parent.removeChild(node);
      }
    }
  }

  // Trim trailing alignment tabs/whitespace left behind right before a stripped PAGE field
  for (const parent of removedParents) {
    const children = Array.from(parent.childNodes).filter((n) => n.nodeType === 1) as Element[];
    for (let i = children.length - 1; i >= 0; i--) {
      const c = children[i];
      if (isTabOrPtabOnlyRun(c) || isWhitespaceTextOnlyRun(c)) {
        parent.removeChild(c);
      } else {
        break;
      }
    }
  }

  // If paragraph is now completely empty, remove it unless ECMA-376 requires keeping >= 1 block
  const stillHasContent = paragraphHasOtherMeaningfulContent(p, new Set());
  if (!stillHasContent) {
    if (p.parentNode === root) {
      const siblingBlocks = Array.from(root.childNodes).filter((n) => {
        if (n.nodeType !== 1) return false;
        const local = getLocalName(n);
        return local === 'p' || local === 'tbl';
      });
      if (siblingBlocks.length > 1) {
        root.removeChild(p);
        return;
      }
    }
    // Keep the empty <w:p> shell, removing stray empty tab/ptab runs
    const strayRuns = Array.from(p.childNodes).filter(
      (n) => n.nodeType === 1 && (isTabOrPtabOnlyRun(n as Element) || isWhitespaceTextOnlyRun(n as Element))
    );
    strayRuns.forEach((r) => p.removeChild(r));
  }
}

/**
 * Removes ONLY PAGE fields from an existing header/footer XML part while preserving
 * institutional titles, logos, drawings, tables, and other fields.
 */
export function stripPageFieldsFromPartXml(
  xmlStr: string,
  parser: DOMParser,
  serializer: XMLSerializer
): { xml: string; changed: boolean; hasRemainingContent: boolean } {
  const doc = parser.parseFromString(xmlStr, 'text/xml');
  const root = doc.documentElement;
  if (!root) {
    return { xml: xmlStr, changed: false, hasRemainingContent: false };
  }

  let changed = false;
  const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
  for (const p of paragraphs) {
    const spans = findPageFieldSpansInContainer(p);
    if (spans.length === 0) continue;
    removePageFieldSpansFromParagraph(p, spans, root);
    changed = true;
  }

  const hasRemainingContent = partHasMeaningfulContent(root);
  return {
    xml: changed ? serializer.serializeToString(doc) : xmlStr,
    changed,
    hasRemainingContent,
  };
}

/**
 * Updates or inserts a PAGE field aligned to `align` inside an existing header/footer XML part
 * without destroying existing titles, text, logos, or drawings.
 */
export function upsertPageNumberInPartXml(
  xmlStr: string,
  align: 'left' | 'center' | 'right',
  fontFamily: string | null,
  fontSizeHalfPt: number | null,
  parser: DOMParser,
  serializer: XMLSerializer
): { xml: string; changed: boolean } {
  const doc = parser.parseFromString(xmlStr, 'text/xml');
  const root = doc.documentElement;
  if (!root) {
    return { xml: xmlStr, changed: false };
  }

  const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
  let updatedStandalonePara = false;

  for (const p of paragraphs) {
    const spans = findPageFieldSpansInContainer(p);
    if (spans.length === 0) continue;

    const spanNodes = new Set<Node>();
    spans.forEach((s) => s.nodes.forEach((n) => spanNodes.add(n)));

    const hasOtherContent = paragraphHasOtherMeaningfulContent(p, spanNodes);
    if (!hasOtherContent && !updatedStandalonePara) {
      // Standalone PAGE paragraph: remove old tab/ptab offsets and align cleanly via <w:jc>
      const directChildren = Array.from(p.childNodes).filter(
        (n) => n.nodeType === 1
      ) as Element[];
      for (const child of directChildren) {
        if (!spanNodes.has(child) && (isTabOrPtabOnlyRun(child) || isWhitespaceTextOnlyRun(child))) {
          p.removeChild(child);
        }
      }

      const pPr = getDirectChild(p, 'w:pPr') || doc.createElementNS(WORD_PROCESSING_ML_NS, 'w:pPr');
      ensurePPrFirst(p, pPr);
      const jc = getOrCreateChildInPPr(doc, pPr, 'w:jc');
      jc.setAttribute('w:val', align);

      // Update font/size on PAGE runs when rules specify them
      for (const span of spans) {
        for (const node of span.nodes) {
          if (getLocalName(node) === 'r') {
            applyRunFontAndSize(doc, node, fontFamily, fontSizeHalfPt);
          }
        }
      }

      updatedStandalonePara = true;
    } else {
      // Mixed paragraph (e.g. "Title \t PAGE") or duplicate PAGE: strip only the PAGE field, preserving text
      removePageFieldSpansFromParagraph(p, spans, root);
    }
  }

  if (!updatedStandalonePara) {
    const newPageP = buildPageNumberParagraph(doc, align, fontFamily, fontSizeHalfPt);
    const directBlocks = Array.from(root.childNodes).filter((n) => {
      if (n.nodeType !== 1) return false;
      const local = getLocalName(n);
      return local === 'p' || local === 'tbl';
    }) as Element[];

    // Replace lone completely empty placeholder <w:p/> so we don't add a blank line above the page number
    if (
      directBlocks.length === 1 &&
      getLocalName(directBlocks[0]) === 'p' &&
      !paragraphHasOtherMeaningfulContent(directBlocks[0], new Set())
    ) {
      root.replaceChild(newPageP, directBlocks[0]);
    } else {
      root.appendChild(newPageP);
    }
  }

  return {
    xml: serializer.serializeToString(doc),
    changed: true,
  };
}
