import { DocxZip } from '../parser/DocxZip';
import { SafeDOMParser, SafeXMLSerializer } from '../parser/xmlParserShim';
import { parseStylesXml, extractFontFromRFonts } from '../parser/styleResolver';
import type { ExtractedDocxData } from '../parser/openXmlParser';
import {
  collectVisibleParagraphRuns,
  detectHeadingLevel,
  hasPrecedingPageBreak,
  isBlockQuoteParagraph,
  isProtectedRun,
} from '../parser/headingClassifier';
import { CompiledFontSizePair, DocumentRules, HeadingLevelDetail } from '../../types/document';
import { MM_TO_TWIP, CM_TO_TWIP, TWIP_TO_CM } from '../parser/units';
import {
  normalizeAlignment,
  normalizeCaptionPosition,
  normalizeCaseRule,
  normalizePageNumStyle,
} from '../auditor/ruleNormalizer';
import type { AuditLocale } from '../auditor/distributionFormatter';
import {
  WORD_PROCESSING_ML_NS,
  RELATIONSHIPS_NS,
  isValidValue,
  hasValidAllowed,
  getDirectChild,
  getOrCreateChild,
  getOrCreateChildInPPr,
  getOrCreateChildInRPr,
  getOrCreateChildInTblPr,
  getOrCreateChildInSectPr,
  insertInSectPrOrder,
  ensurePPrFirst,
  ensureRPrFirst,
  ensureTblPrFirst,
  applyExplicitFont,
  toTurkishUpper,
  toTurkishTitleCase,
} from './xmlHelpers';
import {
  buildPageNumberPartXml,
  stripPageFieldsFromPartXml,
  upsertPageNumberInPartXml,
  xmlHasPageField,
} from './headerFooterHelpers';

export interface AutoFixResult {
  fixedBlob: Blob;
  appliedFixes: string[];
  fixedFileName: string;
  originalFileName: string;
  reparsed?: ExtractedDocxData;
}

function isPrecededByBreakOrStart(
  _p: Element,
  pIdx: number,
  allDirectPs: Element[]
): boolean {
  if (pIdx === 0) return true;
  return hasPrecedingPageBreak(allDirectPs, pIdx);
}

function toOoxmlJc(align: string): 'left' | 'center' | 'right' | 'both' {
  const norm = normalizeAlignment(align);
  if (norm === 'justified') return 'both';
  if (norm === 'center') return 'center';
  if (norm === 'right') return 'right';
  return 'left';
}

function applySizeHalfPt(doc: Document, rPr: Element, halfPt: number): void {
  const sz = getOrCreateChildInRPr(doc, rPr, 'w:sz');
  sz.setAttribute('w:val', String(halfPt));
  const szCs = getOrCreateChildInRPr(doc, rPr, 'w:szCs');
  szCs.setAttribute('w:val', String(halfPt));
}

function hasActiveHeadingRuleFields(hRule?: HeadingLevelDetail): boolean {
  if (!hRule) return false;
  return Boolean(
    isValidValue(hRule.size_pt?.exact) ||
      (hRule.bold?.exact !== null && hRule.bold?.exact !== undefined) ||
      (hRule.italic?.exact !== null && hRule.italic?.exact !== undefined) ||
      hasValidAllowed(hRule.case?.allowed) ||
      hasValidAllowed(hRule.alignment?.allowed) ||
      isValidValue(hRule.space_before_pt?.exact) ||
      isValidValue(hRule.space_after_pt?.exact) ||
      (hRule.page_break_before?.exact !== null && hRule.page_break_before?.exact !== undefined)
  );
}

function applyBooleanRPrToggle(
  doc: Document,
  rPr: Element,
  tagName: 'w:b' | 'w:i',
  exactVal: boolean | null | undefined
): void {
  const csTagName = tagName === 'w:b' ? 'w:bCs' : 'w:iCs';
  if (exactVal === true) {
    const el = getOrCreateChildInRPr(doc, rPr, tagName);
    el.removeAttribute('w:val');
    const csEl = getOrCreateChildInRPr(doc, rPr, csTagName);
    csEl.removeAttribute('w:val');
  } else if (exactVal === false) {
    // Write explicit w:val="0" so bold/italic inherited from parent styles is deterministically disabled
    const el = getOrCreateChildInRPr(doc, rPr, tagName);
    el.setAttribute('w:val', '0');
    const csEl = getOrCreateChildInRPr(doc, rPr, csTagName);
    csEl.setAttribute('w:val', '0');
  }
}

const TABLE_CAPTION_RELOCATE_REGEX = /^(Tablo|Table|Çizelge)\s*\d+[.:\s\-–—]?/i;
const FIGURE_CAPTION_RELOCATE_REGEX = /^(Şekil|Sekil|Figure|Grafik|Resim)\s*\d+[.:\s\-–—]?/i;

function getBodyChildLocalName(el: Element): string {
  return el.localName || (el.nodeName.includes(':') ? el.nodeName.split(':')[1] : el.nodeName);
}

function getParagraphVisibleText(p: Element): string {
  const runs = collectVisibleParagraphRuns(p);
  let text = '';
  for (const r of runs) {
    const ts = r.getElementsByTagName('w:t');
    for (let i = 0; i < ts.length; i++) {
      text += ts[i].textContent || '';
    }
  }
  return text.trim();
}

function isFigureParagraphElement(el: Element): boolean {
  if (getBodyChildLocalName(el) !== 'p') return false;
  return (
    el.getElementsByTagName('w:drawing').length > 0 ||
    el.getElementsByTagName('w:pict').length > 0
  );
}

function isBlankSpacerParagraph(el: Element): boolean {
  if (getBodyChildLocalName(el) !== 'p') return false;
  if (isFigureParagraphElement(el)) return false;
  if (getParagraphVisibleText(el).length > 0) return false;
  const pPr = getDirectChild(el, 'w:pPr');
  if (pPr && getDirectChild(pPr, 'w:sectPr')) return false;
  const brs = el.getElementsByTagName('w:br');
  for (let i = 0; i < brs.length; i++) {
    if (brs[i].getAttribute('w:type') === 'page') return false;
  }
  return true;
}

function findNextNonBlankBodyChild(
  children: Element[],
  fromIdx: number,
  dir: -1 | 1,
  maxBlankSkips = 1
): { el: Element; idx: number } | null {
  let blanks = 0;
  for (let i = fromIdx + dir; i >= 0 && i < children.length; i += dir) {
    const el = children[i];
    if (isBlankSpacerParagraph(el)) {
      blanks++;
      if (blanks > maxBlankSkips) return null;
      continue;
    }
    return { el, idx: i };
  }
  return null;
}

function isCaptionCandidate(el: Element, regex: RegExp): boolean {
  if (getBodyChildLocalName(el) !== 'p') return false;
  if (isFigureParagraphElement(el)) return false;
  const pPr = getDirectChild(el, 'w:pPr');
  if (pPr && getDirectChild(pPr, 'w:sectPr')) return false;
  const text = getParagraphVisibleText(el);
  return text.length > 0 && text.length < 250 && regex.test(text);
}

/**
 * Safely relocates unambiguously adjacent table/figure captions to match `above`/`below` rules.
 * Skips cover-page elements and ambiguous captions sitting between two tables or two figures.
 */
function relocateAdjacentCaptions(
  xmlDoc: Document,
  bodyNode: Element,
  coverEndIdx: number,
  targetTablePos: 'above' | 'below' | null,
  targetFigurePos: 'above' | 'below' | null
): number {
  if (!targetTablePos && !targetFigurePos) return 0;

  const getBodyElements = (): Element[] =>
    Array.from(bodyNode.childNodes).filter(
      (n) => n.nodeType === 1 && getBodyChildLocalName(n as Element) !== 'sectPr'
    ) as Element[];

  // Build cover-page protection set using initial direct body paragraphs
  const protectedNodes = new Set<Element>();
  if (coverEndIdx > 0) {
    let pCounter = 0;
    for (const child of getBodyElements()) {
      if (pCounter < coverEndIdx) {
        protectedNodes.add(child);
      }
      if (getBodyChildLocalName(child) === 'p') {
        pCounter++;
      }
    }
  }

  const movedCaptions = new Set<Element>();
  const initialTargets = getBodyElements().filter((el) => {
    if (protectedNodes.has(el)) return false;
    const local = getBodyChildLocalName(el);
    if (local === 'tbl' && targetTablePos) return true;
    if (local === 'p' && targetFigurePos && isFigureParagraphElement(el)) {
      // Skip paragraphs that already bundle figure + caption text in the same paragraph
      const txt = getParagraphVisibleText(el);
      if (FIGURE_CAPTION_RELOCATE_REGEX.test(txt)) return false;
      return true;
    }
    return false;
  });

  let relocatedCount = 0;

  for (const targetEl of initialTargets) {
    const children = getBodyElements();
    const targetIdx = children.indexOf(targetEl);
    if (targetIdx === -1) continue;

    const isTable = getBodyChildLocalName(targetEl) === 'tbl';
    const desiredPos = isTable ? targetTablePos : targetFigurePos;
    const captionRegex = isTable ? TABLE_CAPTION_RELOCATE_REGEX : FIGURE_CAPTION_RELOCATE_REGEX;
    if (!desiredPos) continue;

    const desiredDir: -1 | 1 = desiredPos === 'above' ? -1 : 1;
    const oppositeDir: -1 | 1 = desiredPos === 'above' ? 1 : -1;

    // If a caption already exists on the desired side, do not move anything
    const desiredNeighbor = findNextNonBlankBodyChild(children, targetIdx, desiredDir, 1);
    if (desiredNeighbor && isCaptionCandidate(desiredNeighbor.el, captionRegex)) {
      continue;
    }

    const oppositeNeighbor = findNextNonBlankBodyChild(children, targetIdx, oppositeDir, 1);
    if (!oppositeNeighbor || movedCaptions.has(oppositeNeighbor.el) || protectedNodes.has(oppositeNeighbor.el)) {
      continue;
    }
    if (!isCaptionCandidate(oppositeNeighbor.el, captionRegex)) {
      continue;
    }

    // Ambiguity guard: skip if the caption sits directly between two tables or two figures
    const farNeighbor = findNextNonBlankBodyChild(children, oppositeNeighbor.idx, oppositeDir, 1);
    if (farNeighbor) {
      const farIsSameKind = isTable
        ? getBodyChildLocalName(farNeighbor.el) === 'tbl'
        : isFigureParagraphElement(farNeighbor.el);
      if (farIsSameKind) {
        continue;
      }
    }

    const capEl = oppositeNeighbor.el;
    if (desiredPos === 'above') {
      bodyNode.insertBefore(capEl, targetEl);
      const capPPr = getOrCreateChild(xmlDoc, capEl, 'w:pPr');
      ensurePPrFirst(capEl, capPPr);
      getOrCreateChildInPPr(xmlDoc, capPPr, 'w:keepNext');
    } else {
      if (targetEl.nextSibling) {
        bodyNode.insertBefore(capEl, targetEl.nextSibling);
      } else {
        bodyNode.appendChild(capEl);
      }
      const capPPr = getDirectChild(capEl, 'w:pPr');
      const keepNext = getDirectChild(capPPr, 'w:keepNext');
      if (capPPr && keepNext) {
        capPPr.removeChild(keepNext);
      }
      if (!isTable) {
        const figPPr = getOrCreateChild(xmlDoc, targetEl, 'w:pPr');
        ensurePPrFirst(targetEl, figPPr);
        getOrCreateChildInPPr(xmlDoc, figPPr, 'w:keepNext');
      }
    }

    movedCaptions.add(capEl);
    relocatedCount++;
  }

  return relocatedCount;
}

/**
 * Scans visible non-cover body runs in `word/document.xml` to select the dominant allowed
 * `(font_family, size_pt)` pair already used in the document, falling back to `validPairs[0]`.
 */
function resolveTargetFontSizePair(
  directBodyParagraphs: Element[],
  coverEndIdx: number,
  validPairs: CompiledFontSizePair[],
  resolveStyleProperties: ReturnType<typeof parseStylesXml>['resolveStyleProperties'],
  defaults: ReturnType<typeof parseStylesXml>['defaults']
): CompiledFontSizePair {
  const pairByFontLower = new Map<string, CompiledFontSizePair>();
  for (const pair of validPairs) {
    const lower = pair.font_family.trim().toLowerCase();
    if (lower && !pairByFontLower.has(lower)) {
      pairByFontLower.set(lower, pair);
    }
  }

  const bodyFontWeights = new Map<string, number>();
  const fallbackFontWeights = new Map<string, number>();

  const addWeight = (map: Map<string, number>, fontName: string | undefined, weight: number) => {
    if (!fontName || weight <= 0) return;
    const lower = fontName.trim().toLowerCase();
    if (!pairByFontLower.has(lower)) return;
    map.set(lower, (map.get(lower) || 0) + weight);
  };

  directBodyParagraphs.forEach((p, pIdx) => {
    if (coverEndIdx >= 0 && pIdx < coverEndIdx) return;

    const existingPPr = getDirectChild(p, 'w:pPr');
    const pStyle = getDirectChild(existingPPr, 'w:pStyle')?.getAttribute('w:val') || 'Normal';
    const styleDefaults = resolveStyleProperties(pStyle);
    const pStyleLower = pStyle.toLowerCase();
    const styleNameLower = (styleDefaults.name || '').toLowerCase();

    const pRPr = existingPPr ? getDirectChild(existingPPr, 'w:rPr') : null;
    const pRFonts = pRPr ? getDirectChild(pRPr, 'w:rFonts') : null;
    const pInheritedFont =
      extractFontFromRFonts(pRFonts, defaults.themeFonts) ||
      styleDefaults.fontFamily ||
      defaults.defaultFont;

    const runs = collectVisibleParagraphRuns(p);
    let pText = '';
    runs.forEach((r) => {
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        pText += ts[t].textContent || '';
      }
    });
    pText = pText.trim();
    if (!pText) return;

    const jcNode = existingPPr ? getDirectChild(existingPPr, 'w:jc') : null;
    const jc = jcNode?.getAttribute('w:val') || styleDefaults.alignment || 'left';
    const indNode = existingPPr ? getDirectChild(existingPPr, 'w:ind') : null;
    const leftAttr = indNode?.getAttribute('w:left') || indNode?.getAttribute('w:start');
    const hangingAttr = indNode?.getAttribute('w:hanging');
    const leftIndentCm =
      leftAttr !== null && leftAttr !== undefined && leftAttr !== ''
        ? Math.round(parseInt(leftAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.leftIndentCm;
    const hangingCm =
      hangingAttr !== null && hangingAttr !== undefined && hangingAttr !== ''
        ? Math.round(parseInt(hangingAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.hangingCm;

    const isCaption =
      /^(Tablo|Çizelge|Şekil|Sekil|Table|Figure|Resim|Grafik)\s*\d+[.:\s\-–—]?/i.test(pText) ||
      /caption|resimyaz|tabloyaz/i.test(`${pStyleLower} ${styleNameLower}`);
    const isTocOrLeader =
      /toc|fihrist|tableofcontent|i[cç]indekiler/i.test(`${pStyleLower} ${styleNameLower}`) ||
      /\.{3,}|\u2026{2,}/.test(pText) ||
      /\.{2,}\s*\d+$/.test(pText) ||
      /\t\d+$/.test(pText);
    const isInstructionOrSentence =
      (pText.startsWith('{') && pText.endsWith('}')) ||
      (pText.startsWith('[') && pText.endsWith(']')) ||
      (pText.endsWith('.') && pText.length > 45 && !/^\d+\.\s+[A-ZÇĞİÖŞÜ\s]+$/.test(pText));

    const outlineNode = existingPPr ? getDirectChild(existingPPr, 'w:outlineLvl') : null;
    const directOutlineVal = outlineNode
      ? parseInt(outlineNode.getAttribute('w:val') || '-1', 10)
      : -1;
    const outlineVal =
      directOutlineVal >= 0
        ? directOutlineVal
        : styleDefaults.outlineLvl !== undefined
        ? styleDefaults.outlineLvl
        : -1;

    const isHeading =
      detectHeadingLevel({
        pText,
        pStyle,
        styleName: styleDefaults.name,
        outlineLvl: outlineVal,
        isInsideTable: false,
        isTocOrLeader,
        isCaption,
        isInstructionOrSentence,
      }) > 0;
    const isListParagraph =
      (existingPPr ? getDirectChild(existingPPr, 'w:numPr') !== null : false) ||
      /list/i.test(`${pStyleLower} ${styleNameLower}`);
    const isBlockQuote = isBlockQuoteParagraph({
      pText,
      pStyle,
      styleName: styleDefaults.name,
      leftIndentCm,
      hangingCm,
      isInsideTable: false,
      isHeading,
      isListParagraph,
    });
    const endsWithSentenceStop = /\.\s*$/.test(pText) && pText.length > 85;
    const isShortSpecialAligned =
      (jc === 'center' || jc === 'right') && pText.length < 80 && !endsWithSentenceStop;

    const isTrackableBody =
      !isHeading && !isTocOrLeader && !isCaption && !isBlockQuote && !isShortSpecialAligned;

    runs.forEach((r) => {
      if (isProtectedRun(r)) return;
      let rText = '';
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) rText += ts[t].textContent || '';
      const charWeight = rText.trim().length;
      if (charWeight <= 0) return;

      const rPr = getDirectChild(r, 'w:rPr');
      const rFonts = rPr ? getDirectChild(rPr, 'w:rFonts') : null;
      const runFont = extractFontFromRFonts(rFonts, defaults.themeFonts) || pInheritedFont;

      addWeight(fallbackFontWeights, runFont, charWeight);
      if (isTrackableBody) {
        addWeight(bodyFontWeights, runFont, charWeight);
      }
    });
  });

  const weightsToUse = bodyFontWeights.size > 0 ? bodyFontWeights : fallbackFontWeights;
  let bestPair: CompiledFontSizePair | null = null;
  let bestWeight = 0;

  for (const pair of validPairs) {
    const lower = pair.font_family.trim().toLowerCase();
    const weight = weightsToUse.get(lower) || 0;
    if (weight > bestWeight) {
      bestWeight = weight;
      bestPair = pair;
    }
  }

  return bestPair ?? validPairs[0];
}

export async function autoFixDocxWithRules(
  fileOrBlob: File | Blob | ArrayBuffer,
  rules: DocumentRules,
  customFileName?: string,
  locale: AuditLocale = 'tr'
): Promise<AutoFixResult> {
  const isEn = locale === 'en';
  const appliedFixes: string[] = [];
  const originalFileName =
    (fileOrBlob as File).name || customFileName || (isEn ? 'document.docx' : 'belge.docx');

  const baseBlob =
    fileOrBlob instanceof ArrayBuffer
      ? new Blob([fileOrBlob])
      : (fileOrBlob as Blob);

  const zip = await DocxZip.loadAsync(baseBlob);
  const parser = new SafeDOMParser();
  const serializer = new SafeXMLSerializer();

  // Read theme & styles for accurate style inheritance and mixed-font resolution
  const themeXmlStr =
    (await zip.file('word/theme/theme1.xml')?.async('text')) ||
    (await zip.file(/^word\/theme\/theme\d*\.xml$/i)[0]?.async('text'));
  const stylesFile = zip.file('word/styles.xml') || zip.file(/^word\/styles\.xml$/i)[0];
  const stylesXmlStr = await stylesFile?.async('text');
  const { resolveStyleProperties, defaults } = parseStylesXml(stylesXmlStr, themeXmlStr);
  const { themeFonts } = defaults;

  // Load word/document.xml early so paired font-size rules can inspect dominant body fonts before editing styles.xml
  const docFile = zip.file('word/document.xml') || zip.file(/^word\/document\.xml$/i)[0];
  const docXmlStr = await docFile?.async('text');
  if (!docXmlStr) {
    throw new Error(
      isEn
        ? 'No valid DOCX document found (word/document.xml is missing).'
        : 'Geçerli bir DOCX belgesi bulunamadı (word/document.xml eksik).'
    );
  }

  const xmlDoc = parser.parseFromString(docXmlStr, 'text/xml');
  const bodyNode = xmlDoc.getElementsByTagName('w:body')[0] || xmlDoc.documentElement;
  const directBodyParagraphs: Element[] = [];
  for (let i = 0; i < bodyNode.childNodes.length; i++) {
    const child = bodyNode.childNodes[i];
    if (child.nodeType === 1) {
      const el = child as Element;
      const local = el.localName || (el.nodeName.includes(':') ? el.nodeName.split(':')[1] : el.nodeName);
      if (local === 'p') {
        directBodyParagraphs.push(el);
      }
    }
  }

  // First page (Cover) boundary protection aligned with parser
  let coverEndIdx = -1;
  if (rules.options?.protect_first_page) {
    for (let i = 0; i < Math.min(directBodyParagraphs.length, 45); i++) {
      const p = directBodyParagraphs[i];
      const pPr = getDirectChild(p, 'w:pPr');
      const hasSectPr = pPr ? getDirectChild(pPr, 'w:sectPr') !== null : false;
      const brs = p.getElementsByTagName('w:br');
      let hasPageBr = false;
      for (let b = 0; b < brs.length; b++) {
        if (brs[b].getAttribute('w:type') === 'page') {
          hasPageBr = true;
          break;
        }
      }
      const hasLastRendered = p.getElementsByTagName('w:lastRenderedPageBreak').length > 0;

      if (hasPageBr || hasSectPr) {
        coverEndIdx = i + 1;
        break;
      }
      if (hasLastRendered && coverEndIdx === -1) {
        const precedingNonEmpty = directBodyParagraphs.slice(0, i + 1).filter((dp) => {
          const rs = collectVisibleParagraphRuns(dp);
          let t = '';
          rs.forEach((r) => {
            const ts = r.getElementsByTagName('w:t');
            for (let j = 0; j < ts.length; j++) t += ts[j].textContent || '';
          });
          return t.trim().length > 0;
        });
        if (precedingNonEmpty.length > 0 && precedingNonEmpty.length <= 20) {
          coverEndIdx = i + 1;
        }
        break;
      }
    }
    // Single-page cover guard: never treat the entire document as a protected cover page
    if (coverEndIdx >= directBodyParagraphs.length) {
      coverEndIdx = -1;
    }
  }

  // 1. Font Configuration (lock to dominant valid font–size pair when font_size_pairs is configured)
  const validFontSizePairs = (rules.typography?.font_size_pairs || []).filter(
    (p): p is CompiledFontSizePair =>
      Boolean(p && typeof p.font_family === 'string' && p.font_family.trim().length > 0)
  );
  const chosenFontSizePair =
    validFontSizePairs.length > 0
      ? resolveTargetFontSizePair(
          directBodyParagraphs,
          coverEndIdx,
          validFontSizePairs,
          resolveStyleProperties,
          defaults
        )
      : null;

  const allowedFontsRaw =
    rules.typography?.allowed_font_families ||
    rules.typography?.body_text?.font_family?.allowed;
  const allowedFonts = hasValidAllowed(allowedFontsRaw) && allowedFontsRaw ? allowedFontsRaw : null;
  const allowedFontSet = chosenFontSizePair
    ? new Set([chosenFontSizePair.font_family.trim().toLowerCase()])
    : allowedFonts
    ? new Set(allowedFonts.map((f) => f.trim().toLowerCase()))
    : null;
  const primaryFont = chosenFontSizePair
    ? chosenFontSizePair.font_family.trim()
    : allowedFonts
    ? allowedFonts[0]
    : null;

  const isFontAllowed = (fontName?: string | null): boolean => {
    if (!allowedFontSet) return true;
    if (!fontName) return false;
    return allowedFontSet.has(fontName.trim().toLowerCase());
  };

  // 2. Body Typography Targets
  let targetFontSizePt: number | null = null;
  if (chosenFontSizePair && isValidValue(chosenFontSizePair.size_pt)) {
    targetFontSizePt = chosenFontSizePair.size_pt;
  } else if (isValidValue(rules.typography.body_text.size_pt.exact)) {
    targetFontSizePt = rules.typography.body_text.size_pt.exact;
  } else if (isValidValue(rules.typography.body_text.size_pt.min)) {
    targetFontSizePt = rules.typography.body_text.size_pt.min;
  }
  const targetFontSizeHalfPt = targetFontSizePt !== null ? Math.round(targetFontSizePt * 2) : null;

  const targetLineSpacing = isValidValue(rules.typography.body_text.line_spacing_value.exact)
    ? rules.typography.body_text.line_spacing_value.exact
    : null;
  const targetLineTwips = targetLineSpacing !== null ? Math.round(targetLineSpacing * 240) : null;

  const targetSpaceBeforePt = isValidValue(rules.typography.body_text.space_before_pt.exact)
    ? rules.typography.body_text.space_before_pt.exact
    : null;
  const targetSpaceBeforeTwips = targetSpaceBeforePt !== null ? Math.round(targetSpaceBeforePt * 20) : null;

  const targetSpaceAfterPt = isValidValue(rules.typography.body_text.space_after_pt.exact)
    ? rules.typography.body_text.space_after_pt.exact
    : null;
  const targetSpaceAfterTwips = targetSpaceAfterPt !== null ? Math.round(targetSpaceAfterPt * 20) : null;

  const targetFirstLineCm = isValidValue(rules.typography.body_text.first_line_indent_cm.exact)
    ? rules.typography.body_text.first_line_indent_cm.exact
    : null;
  const targetFirstLineTwips = targetFirstLineCm !== null ? Math.round(targetFirstLineCm * CM_TO_TWIP) : null;

  const bodyAlignAllowed = rules.typography.body_text.alignment?.allowed;
  const targetBodyAlign = hasValidAllowed(bodyAlignAllowed) && bodyAlignAllowed ? bodyAlignAllowed[0] : null;
  const hasAnyBodyTypographyTarget = Boolean(
    primaryFont ||
      targetFontSizeHalfPt !== null ||
      targetLineTwips !== null ||
      targetSpaceBeforeTwips !== null ||
      targetSpaceAfterTwips !== null ||
      targetFirstLineTwips !== null ||
      targetBodyAlign !== null
  );

  // Margins & Gutter
  const targetLeftMm = isValidValue(rules.page_setup.margins_mm.left.exact)
    ? rules.page_setup.margins_mm.left.exact
    : null;
  const targetRightMm = isValidValue(rules.page_setup.margins_mm.right.exact)
    ? rules.page_setup.margins_mm.right.exact
    : null;
  const targetTopMm = isValidValue(rules.page_setup.margins_mm.top.exact)
    ? rules.page_setup.margins_mm.top.exact
    : null;
  const targetBottomMm = isValidValue(rules.page_setup.margins_mm.bottom.exact)
    ? rules.page_setup.margins_mm.bottom.exact
    : null;
  const targetHeaderMm = isValidValue(rules.page_setup.margins_mm.header.exact)
    ? rules.page_setup.margins_mm.header.exact
    : null;
  const targetFooterMm = isValidValue(rules.page_setup.margins_mm.footer.exact)
    ? rules.page_setup.margins_mm.footer.exact
    : null;
  const targetGutterMm = isValidValue(rules.page_setup.margins_mm.gutter.exact)
    ? rules.page_setup.margins_mm.gutter.exact
    : null;

  const paperAllowed = rules.page_setup.paper_size?.allowed;
  const targetPaper = hasValidAllowed(paperAllowed) && paperAllowed ? paperAllowed[0].toUpperCase() : null;

  const orientAllowed = rules.page_setup.orientation?.allowed;
  const targetOrient = hasValidAllowed(orientAllowed) && orientAllowed ? orientAllowed[0].toLowerCase() : null;

  // ================= 1. PAGE MARGINS, GUTTER & SIZE (<w:pgMar>, <w:pgSz>) =================
  const sectPrNodes = Array.from(xmlDoc.getElementsByTagName('w:sectPr'));
  sectPrNodes.forEach((sectPr, idx) => {
    if (rules.options?.protect_first_page && sectPrNodes.length > 1 && idx === 0) {
      return;
    }

    const existingPgSz = getDirectChild(sectPr, 'w:pgSz');
    const isLandscape =
      existingPgSz?.getAttribute('w:orient') === 'landscape' ||
      (existingPgSz !== null &&
        Number(existingPgSz.getAttribute('w:w') || 0) >
          Number(existingPgSz.getAttribute('w:h') || 0));

    const finalLandscape =
      targetOrient === 'landscape'
        ? true
        : targetOrient === 'portrait'
        ? false
        : isLandscape;

    if (targetPaper || targetOrient) {
      const pgSz = getOrCreateChildInSectPr(xmlDoc, sectPr, 'w:pgSz');
      let w = 11906;
      let h = 16838;
      if (targetPaper === 'LETTER') {
        w = 12240;
        h = 15840;
      } else if (targetPaper === 'A5') {
        w = 8390;
        h = 11906;
      } else if (!targetPaper && existingPgSz) {
        const curW = parseInt(existingPgSz.getAttribute('w:w') || '11906', 10);
        const curH = parseInt(existingPgSz.getAttribute('w:h') || '16838', 10);
        w = Math.min(curW, curH);
        h = Math.max(curW, curH);
      }

      if (finalLandscape) {
        pgSz.setAttribute('w:w', String(Math.max(w, h)));
        pgSz.setAttribute('w:h', String(Math.min(w, h)));
        pgSz.setAttribute('w:orient', 'landscape');
      } else {
        pgSz.setAttribute('w:w', String(Math.min(w, h)));
        pgSz.setAttribute('w:h', String(Math.max(w, h)));
        pgSz.removeAttribute('w:orient');
      }
    }

    if (
      targetLeftMm !== null ||
      targetRightMm !== null ||
      targetTopMm !== null ||
      targetBottomMm !== null ||
      targetHeaderMm !== null ||
      targetFooterMm !== null ||
      targetGutterMm !== null
    ) {
      const pgMar = getOrCreateChildInSectPr(xmlDoc, sectPr, 'w:pgMar');
      if (targetLeftMm !== null)
        pgMar.setAttribute('w:left', String(Math.round(targetLeftMm * MM_TO_TWIP)));
      if (targetRightMm !== null)
        pgMar.setAttribute('w:right', String(Math.round(targetRightMm * MM_TO_TWIP)));
      if (targetTopMm !== null)
        pgMar.setAttribute('w:top', String(Math.round(targetTopMm * MM_TO_TWIP)));
      if (targetBottomMm !== null)
        pgMar.setAttribute('w:bottom', String(Math.round(targetBottomMm * MM_TO_TWIP)));
      if (targetHeaderMm !== null)
        pgMar.setAttribute('w:header', String(Math.round(targetHeaderMm * MM_TO_TWIP)));
      if (targetFooterMm !== null)
        pgMar.setAttribute('w:footer', String(Math.round(targetFooterMm * MM_TO_TWIP)));
      if (targetGutterMm !== null)
        pgMar.setAttribute('w:gutter', String(Math.round(targetGutterMm * MM_TO_TWIP)));
    }
  });

  const marginsUpdatedParts: string[] = [];
  if (targetLeftMm !== null)
    marginsUpdatedParts.push(
      isEn
        ? `Left ${targetLeftMm} mm (${(targetLeftMm / 10).toFixed(1)} cm)`
        : `Sol ${targetLeftMm} mm (${(targetLeftMm / 10).toFixed(1)} cm)`
    );
  if (targetRightMm !== null)
    marginsUpdatedParts.push(isEn ? `Right ${targetRightMm} mm` : `Sağ ${targetRightMm} mm`);
  if (targetTopMm !== null)
    marginsUpdatedParts.push(isEn ? `Top ${targetTopMm} mm` : `Üst ${targetTopMm} mm`);
  if (targetBottomMm !== null)
    marginsUpdatedParts.push(isEn ? `Bottom ${targetBottomMm} mm` : `Alt ${targetBottomMm} mm`);
  if (targetGutterMm !== null)
    marginsUpdatedParts.push(
      isEn ? `Gutter ${targetGutterMm} mm` : `Cilt Payı ${targetGutterMm} mm`
    );
  if (targetHeaderMm !== null)
    marginsUpdatedParts.push(
      isEn ? `Header ${targetHeaderMm} mm` : `Üstbilgi ${targetHeaderMm} mm`
    );
  if (targetFooterMm !== null)
    marginsUpdatedParts.push(
      isEn ? `Footer ${targetFooterMm} mm` : `Altbilgi ${targetFooterMm} mm`
    );

  if (marginsUpdatedParts.length > 0) {
    appliedFixes.push(
      isEn
        ? `Page Margins: standardized to ${marginsUpdatedParts.join(', ')}.`
        : `Sayfa Kenar Boşlukları: ${marginsUpdatedParts.join(', ')} olarak eşitlendi.`
    );
  }
  if (targetPaper) {
    appliedFixes.push(
      isEn
        ? `Paper Size: adjusted to ${targetPaper}.`
        : `Sayfa Boyutu: ${targetPaper} standardına uyarlandı.`
    );
  }
  if (targetOrient) {
    appliedFixes.push(
      isEn
        ? `Page Orientation: updated to ${targetOrient === 'landscape' ? 'Landscape' : 'Portrait'}.`
        : `Sayfa Yönelimi: ${targetOrient === 'landscape' ? 'Yatay' : 'Dikey'} olarak güncellendi.`
    );
  }

  // ================= 2. STYLES DEFINITION (word/styles.xml) =================
  if (stylesXmlStr) {
    const stylesDoc = parser.parseFromString(stylesXmlStr, 'text/xml');

    const docDefaults = stylesDoc.getElementsByTagName('w:docDefaults')[0];
    if (docDefaults) {
      const defFontAllowed = isFontAllowed(defaults.defaultFont);
      if ((primaryFont && !defFontAllowed) || targetFontSizeHalfPt !== null) {
        const rPrDefault = getOrCreateChild(stylesDoc, docDefaults, 'w:rPrDefault');
        const rPr = getOrCreateChild(stylesDoc, rPrDefault, 'w:rPr');
        if (primaryFont && !defFontAllowed) {
          const rFonts = getOrCreateChildInRPr(stylesDoc, rPr, 'w:rFonts');
          applyExplicitFont(rFonts, primaryFont);
        }
        if (targetFontSizeHalfPt !== null) {
          applySizeHalfPt(stylesDoc, rPr, targetFontSizeHalfPt);
        }
      }
    }

    const styles = Array.from(stylesDoc.getElementsByTagName('w:style'));
    styles.forEach((s) => {
      const styleIdRaw = s.getAttribute('w:styleId') || '';
      const styleId = styleIdRaw.toLowerCase();
      const nameNode = getDirectChild(s, 'w:name');
      const styleName = (nameNode?.getAttribute('w:val') || '').toLowerCase();
      const resolvedStyle = resolveStyleProperties(styleIdRaw);
      const styleFontOk = isFontAllowed(resolvedStyle.fontFamily);

      if (
        styleId === 'normal' ||
        styleId === 'bodytext' ||
        styleId === 'paragraf' ||
        styleId === 'metin' ||
        styleName === 'normal'
      ) {
        if ((primaryFont && !styleFontOk) || targetFontSizeHalfPt !== null) {
          const rPr = getOrCreateChild(stylesDoc, s, 'w:rPr');
          if (primaryFont && !styleFontOk) {
            const rf = getOrCreateChildInRPr(stylesDoc, rPr, 'w:rFonts');
            applyExplicitFont(rf, primaryFont);
          }
          if (targetFontSizeHalfPt !== null) {
            applySizeHalfPt(stylesDoc, rPr, targetFontSizeHalfPt);
          }
        }

        if (
          targetLineTwips !== null ||
          targetSpaceBeforeTwips !== null ||
          targetSpaceAfterTwips !== null ||
          targetBodyAlign !== null ||
          targetFirstLineTwips !== null
        ) {
          const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
          if (
            targetLineTwips !== null ||
            targetSpaceBeforeTwips !== null ||
            targetSpaceAfterTwips !== null
          ) {
            const spacing = getOrCreateChildInPPr(stylesDoc, pPr, 'w:spacing');
            if (targetLineTwips !== null) {
              spacing.setAttribute('w:line', String(targetLineTwips));
              spacing.setAttribute('w:lineRule', 'auto');
            }
            if (targetSpaceBeforeTwips !== null) {
              spacing.setAttribute('w:before', String(targetSpaceBeforeTwips));
            }
            if (targetSpaceAfterTwips !== null) {
              spacing.setAttribute('w:after', String(targetSpaceAfterTwips));
            }
          }

          if (targetFirstLineTwips !== null) {
            const ind = getOrCreateChildInPPr(stylesDoc, pPr, 'w:ind');
            ind.setAttribute('w:firstLine', String(Math.max(0, targetFirstLineTwips)));
          }

          if (targetBodyAlign !== null) {
            const jc = getOrCreateChildInPPr(stylesDoc, pPr, 'w:jc');
            jc.setAttribute('w:val', toOoxmlJc(targetBodyAlign));
          }
        }
      }

      const headingLevelMatch =
        styleId === 'heading1' || styleId === 'baslik1' || styleId === 'balk1' || styleName === 'heading 1'
          ? 'level_1'
          : styleId === 'heading2' || styleId === 'baslik2' || styleId === 'balk2' || styleName === 'heading 2'
          ? 'level_2'
          : styleId === 'heading3' || styleId === 'baslik3' || styleId === 'balk3' || styleName === 'heading 3'
          ? 'level_3'
          : styleId === 'heading4' || styleId === 'baslik4' || styleId === 'balk4' || styleName === 'heading 4'
          ? 'level_4'
          : null;

      if (headingLevelMatch) {
        const hRule = rules.heading_system?.levels?.[headingLevelMatch];
        const hasHeadingRule = hasActiveHeadingRuleFields(hRule);
        const needFontFix = Boolean(primaryFont && !styleFontOk);
        if (hasHeadingRule || needFontFix) {
          const needBold = hRule?.bold?.exact !== null && hRule?.bold?.exact !== undefined;
          const needItalic = hRule?.italic?.exact !== null && hRule?.italic?.exact !== undefined;
          const needSize = isValidValue(hRule?.size_pt?.exact);

          if (needFontFix || needBold || needItalic || needSize) {
            const rPr = getOrCreateChild(stylesDoc, s, 'w:rPr');
            if (needFontFix && primaryFont) {
              const rf = getOrCreateChildInRPr(stylesDoc, rPr, 'w:rFonts');
              applyExplicitFont(rf, primaryFont);
            }
            if (needBold) applyBooleanRPrToggle(stylesDoc, rPr, 'w:b', hRule!.bold?.exact);
            if (needItalic) applyBooleanRPrToggle(stylesDoc, rPr, 'w:i', hRule!.italic?.exact);
            if (needSize) {
              applySizeHalfPt(stylesDoc, rPr, Math.round(hRule!.size_pt.exact! * 2));
            }
          }

          if (hRule && hasValidAllowed(hRule.alignment?.allowed)) {
            const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
            const jc = getOrCreateChildInPPr(stylesDoc, pPr, 'w:jc');
            jc.setAttribute('w:val', toOoxmlJc(hRule.alignment.allowed![0]));
          }

          const hHasBefore = isValidValue(hRule?.space_before_pt?.exact);
          const hHasAfter = isValidValue(hRule?.space_after_pt?.exact);
          if (hRule && (hHasBefore || hHasAfter)) {
            const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
            const spacing = getOrCreateChildInPPr(stylesDoc, pPr, 'w:spacing');
            if (hHasBefore && hRule.space_before_pt?.exact != null) {
              spacing.setAttribute('w:before', String(Math.round(hRule.space_before_pt.exact * 20)));
            }
            if (hHasAfter && hRule.space_after_pt?.exact != null) {
              spacing.setAttribute('w:after', String(Math.round(hRule.space_after_pt.exact * 20)));
            }
          }

          if (hRule?.page_break_before?.exact === true) {
            const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
            const pb = getOrCreateChildInPPr(stylesDoc, pPr, 'w:pageBreakBefore');
            pb.removeAttribute('w:val');
          } else if (hRule?.page_break_before?.exact === false) {
            const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
            const pb = getOrCreateChildInPPr(stylesDoc, pPr, 'w:pageBreakBefore');
            pb.setAttribute('w:val', '0');
          }
        }
      }
    });

    zip.file(stylesFile?.name || 'word/styles.xml', serializer.serializeToString(stylesDoc));

    const styleDetails: string[] = [];
    if (primaryFont) {
      styleDetails.push(
        isEn
          ? `Font: ${chosenFontSizePair ? primaryFont : allowedFonts!.join(' / ')}`
          : `Yazı Tipi: ${chosenFontSizePair ? primaryFont : allowedFonts!.join(' / ')}`
      );
    }
    if (targetFontSizePt) styleDetails.push(`${targetFontSizePt} pt`);
    if (targetLineSpacing) {
      styleDetails.push(
        isEn ? `${targetLineSpacing} line spacing` : `${targetLineSpacing} satır aralığı`
      );
    }
    if (targetFirstLineCm !== null) {
      styleDetails.push(
        isEn ? `${targetFirstLineCm} cm indent` : `${targetFirstLineCm} cm girinti`
      );
    }
    if (targetSpaceBeforePt !== null || targetSpaceAfterPt !== null) {
      const parts: string[] = [];
      if (targetSpaceBeforePt !== null) {
        parts.push(isEn ? `${targetSpaceBeforePt} pt before` : `${targetSpaceBeforePt} pt önce`);
      }
      if (targetSpaceAfterPt !== null) {
        parts.push(isEn ? `${targetSpaceAfterPt} pt after` : `${targetSpaceAfterPt} pt sonra`);
      }
      styleDetails.push(isEn ? `${parts.join(' / ')} spacing` : `${parts.join(' / ')} boşluk`);
    }
    if (styleDetails.length > 0) {
      appliedFixes.push(
        isEn
          ? `Body Styles: updated to ${styleDetails.join(', ')}.`
          : `Ana Metin Stilleri: ${styleDetails.join(', ')} olarak güncellendi.`
      );
    }
  }

  // ================= 3. PARAGRAPHS & HEADINGS IN DOCUMENT =================
  let headingsFixedCount = 0;
  let bodyParagraphsFixedCount = 0;
  let mixedFontRunsFixed = 0;

  // Fixes disallowed font family on a run while leaving allowed fonts intact
  const enforceRunFontIfDisallowed = (r: Element, pInheritedFont: string): boolean => {
    if (!primaryFont) return false;
    const rPrExisting = getDirectChild(r, 'w:rPr');
    const rFontsExisting = rPrExisting ? getDirectChild(rPrExisting, 'w:rFonts') : null;
    const explicitRunFont = extractFontFromRFonts(rFontsExisting, themeFonts);
    const effectiveFont = explicitRunFont || pInheritedFont;

    if (!isFontAllowed(effectiveFont)) {
      const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
      ensureRPrFirst(r, rPr);
      const rf = getOrCreateChildInRPr(xmlDoc, rPr, 'w:rFonts');
      applyExplicitFont(rf, primaryFont);
      mixedFontRunsFixed++;
      return true;
    }
    return false;
  };

  const applyHeadingFormatting = (
    p: Element,
    pIdx: number,
    runs: Element[],
    pInheritedFont: string,
    levelKey: 'level_1' | 'level_2' | 'level_3' | 'level_4'
  ) => {
    const hRule = rules.heading_system?.levels?.[levelKey];
    if (!hRule || !hasActiveHeadingRuleFields(hRule)) return;

    const hasAlignment = hasValidAllowed(hRule.alignment?.allowed);
    const hasSpaceBefore = isValidValue(hRule.space_before_pt?.exact);
    const hasSpaceAfter = isValidValue(hRule.space_after_pt?.exact);
    const hasPageBreak =
      hRule.page_break_before?.exact === true || hRule.page_break_before?.exact === false;

    if (hasAlignment || hasSpaceBefore || hasSpaceAfter || hasPageBreak) {
      const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
      ensurePPrFirst(p, pPr);

      if (hasAlignment) {
        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute('w:val', toOoxmlJc(hRule.alignment!.allowed![0]));
      }

      if (hasSpaceBefore || hasSpaceAfter) {
        const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
        if (hasSpaceBefore && hRule.space_before_pt?.exact != null) {
          spacing.setAttribute('w:before', String(Math.round(hRule.space_before_pt.exact * 20)));
        }
        if (hasSpaceAfter && hRule.space_after_pt?.exact != null) {
          spacing.setAttribute('w:after', String(Math.round(hRule.space_after_pt.exact * 20)));
        }
      }

      if (hRule.page_break_before?.exact === true) {
        if (!isPrecededByBreakOrStart(p, pIdx, directBodyParagraphs)) {
          const pb = getOrCreateChildInPPr(xmlDoc, pPr, 'w:pageBreakBefore');
          pb.removeAttribute('w:val');
        }
      } else if (hRule.page_break_before?.exact === false) {
        // Explicitly override any inherited style pageBreakBefore with w:val="0"
        const pb = getOrCreateChildInPPr(xmlDoc, pPr, 'w:pageBreakBefore');
        pb.setAttribute('w:val', '0');

        // Strip manual <w:br w:type="page"/> from preceding empty spacer paragraphs and the
        // immediately preceding content paragraph (without touching a protected cover boundary)
        for (let prevIdx = pIdx - 1; prevIdx >= 0; prevIdx--) {
          if (coverEndIdx > 0 && prevIdx < coverEndIdx) break;
          const prevP = directBodyParagraphs[prevIdx];
          if (!prevP) break;

          const brs = Array.from(prevP.getElementsByTagName('w:br'));
          brs.forEach((br) => {
            if (br.getAttribute('w:type') === 'page' && br.parentNode) {
              br.parentNode.removeChild(br);
            }
          });

          const prevHasContent =
            isFigureParagraphElement(prevP) || getParagraphVisibleText(prevP).length > 0;
          if (prevHasContent) {
            break;
          }
        }
      }
    }

    if (hasValidAllowed(hRule.case?.allowed)) {
      const normalizedCases = hRule.case.allowed!.map((c) => normalizeCaseRule(c));
      if (normalizedCases.includes('uppercase') && !normalizedCases.includes('title_case')) {
        runs.forEach((r) => {
          const ts = Array.from(r.getElementsByTagName('w:t'));
          ts.forEach((tNode) => {
            if (tNode.textContent) {
              tNode.textContent = toTurkishUpper(tNode.textContent);
            }
          });
        });
      } else if (normalizedCases.includes('title_case')) {
        // Transform full heading string cleanly across runs so leading/following particles are respected
        const textNodes: Element[] = [];
        runs.forEach((r) => {
          const ts = Array.from(r.getElementsByTagName('w:t'));
          ts.forEach((t) => textNodes.push(t));
        });
        const joinedText = textNodes.map((n) => n.textContent || '').join('');
        const converted = toTurkishTitleCase(joinedText);
        if (textNodes.length > 0 && converted !== joinedText) {
          let offset = 0;
          textNodes.forEach((node) => {
            const origLen = (node.textContent || '').length;
            node.textContent = converted.slice(offset, offset + origLen);
            offset += origLen;
          });
        }
      }
    }

    const sizeHalfPt = isValidValue(hRule.size_pt?.exact) ? Math.round(hRule.size_pt.exact * 2) : null;

    runs.forEach((r) => {
      if (isProtectedRun(r)) return;

      enforceRunFontIfDisallowed(r, pInheritedFont);

      const needBold = hRule.bold?.exact !== null && hRule.bold?.exact !== undefined;
      const needItalic = hRule.italic?.exact !== null && hRule.italic?.exact !== undefined;
      if (needBold || needItalic || sizeHalfPt !== null) {
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        ensureRPrFirst(r, rPr);
        if (needBold) applyBooleanRPrToggle(xmlDoc, rPr, 'w:b', hRule.bold?.exact);
        if (needItalic) applyBooleanRPrToggle(xmlDoc, rPr, 'w:i', hRule.italic?.exact);
        if (sizeHalfPt !== null) {
          applySizeHalfPt(xmlDoc, rPr, sizeHalfPt);
        }
      }
    });
  };

  directBodyParagraphs.forEach((p, pIdx) => {
    const existingPPr = getDirectChild(p, 'w:pPr');
    const pStyle = getDirectChild(existingPPr, 'w:pStyle')?.getAttribute('w:val') || 'Normal';
    const styleDefaults = resolveStyleProperties(pStyle);
    const pStyleLower = pStyle.toLowerCase();
    const styleNameLower = (styleDefaults.name || '').toLowerCase();

    const pRPr = existingPPr ? getDirectChild(existingPPr, 'w:rPr') : null;
    const pRFonts = pRPr ? getDirectChild(pRPr, 'w:rFonts') : null;
    const pInheritedFont = extractFontFromRFonts(pRFonts, themeFonts) || styleDefaults.fontFamily;

    const outlineLvlNode = existingPPr ? getDirectChild(existingPPr, 'w:outlineLvl') : null;
    const outlineLvlAttr = outlineLvlNode?.getAttribute('w:val');
    const directOutlineLvl =
      outlineLvlAttr !== null && outlineLvlAttr !== undefined ? parseInt(outlineLvlAttr, 10) : -1;
    const outlineLvl =
      directOutlineLvl >= 0
        ? directOutlineLvl
        : styleDefaults.outlineLvl !== undefined
        ? styleDefaults.outlineLvl
        : -1;

    const runs = collectVisibleParagraphRuns(p);
    let pText = '';
    runs.forEach((r) => {
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        pText += ts[t].textContent || '';
      }
    });
    pText = pText.trim();

    if (!pText) return;

    // Cover page complete exemption (preserves custom cover titles, sizes, alignments, and margins)
    if (coverEndIdx >= 0 && pIdx < coverEndIdx) {
      return;
    }

    // TOC Lines protection
    const tabsNode = existingPPr ? getDirectChild(existingPPr, 'w:tabs') : null;
    let hasLeaderTab = false;
    if (tabsNode) {
      const tabEls = tabsNode.getElementsByTagName('w:tab');
      for (let i = 0; i < tabEls.length; i++) {
        const leader = tabEls[i].getAttribute('w:leader');
        if (leader && leader !== 'none') {
          hasLeaderTab = true;
          break;
        }
      }
    }
    const isTocLine =
      /toc|fihrist|tableofcontent|i[cç]indekiler/i.test(`${pStyleLower} ${styleNameLower}`) ||
      hasLeaderTab ||
      /\.{3,}|\u2026{2,}/.test(pText) ||
      /\.{2,}\s*\d+$/.test(pText) ||
      /\t\d+$/.test(pText);

    if (isTocLine) {
      runs.forEach((r) => {
        if (!isProtectedRun(r)) enforceRunFontIfDisallowed(r, pInheritedFont);
      });
      return;
    }

    const jcNode = existingPPr ? getDirectChild(existingPPr, 'w:jc') : null;
    const existingAlignment = jcNode?.getAttribute('w:val') || styleDefaults.alignment || '';

    const indNode = existingPPr ? getDirectChild(existingPPr, 'w:ind') : null;
    const leftIndentAttr = indNode?.getAttribute('w:left') || indNode?.getAttribute('w:start');
    const hangingAttr = indNode?.getAttribute('w:hanging');
    const leftIndentCm =
      leftIndentAttr !== null && leftIndentAttr !== undefined && leftIndentAttr !== ''
        ? Math.round(parseInt(leftIndentAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.leftIndentCm;
    const hangingCm =
      hangingAttr !== null && hangingAttr !== undefined && hangingAttr !== ''
        ? Math.round(parseInt(hangingAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.hangingCm;

    const isTableCaption =
      /^(Tablo|Table|Çizelge)\s*\d+[.:\s\-–—]?/i.test(pText) && pText.length < 250;
    const isFigureCaption =
      /^(Şekil|Sekil|Figure|Grafik|Resim)\s*\d+[.:\s\-–—]?/i.test(pText) && pText.length < 250;
    const isCaption =
      isTableCaption ||
      isFigureCaption ||
      /caption|resimyaz|tabloyaz/i.test(`${pStyleLower} ${styleNameLower}`);

    const isInstructionOrSentence =
      (pText.startsWith('{') && pText.endsWith('}')) ||
      (pText.startsWith('[') && pText.endsWith(']')) ||
      (pText.endsWith('.') && pText.length > 45 && !/^\d+\.\s+[A-ZÇĞİÖŞÜ\s]+$/.test(pText));

    const endsWithSentenceStop = /\.\s*$/.test(pText) && pText.length > 85;

    const detectedHeadingLevel = detectHeadingLevel({
      pText,
      pStyle,
      styleName: styleDefaults.name,
      outlineLvl,
      isInsideTable: false,
      isTocOrLeader: isTocLine,
      isCaption,
      isInstructionOrSentence,
    });

    if (detectedHeadingLevel >= 1 && detectedHeadingLevel <= 4) {
      const levelKey = `level_${detectedHeadingLevel}` as
        | 'level_1'
        | 'level_2'
        | 'level_3'
        | 'level_4';
      const hRule = rules.heading_system?.levels?.[levelKey];
      if (hasActiveHeadingRuleFields(hRule)) {
        headingsFixedCount++;
        applyHeadingFormatting(p, pIdx, runs, pInheritedFont, levelKey);
      } else if (primaryFont) {
        runs.forEach((r) => {
          if (!isProtectedRun(r)) enforceRunFontIfDisallowed(r, pInheritedFont);
        });
      }
    } else if (isCaption) {
      const formatRule = isTableCaption
        ? rules.visual_elements?.tables
        : rules.visual_elements?.figures;
      const captionSizePt =
        formatRule && isValidValue(formatRule.caption_font_size_pt?.exact)
          ? formatRule.caption_font_size_pt.exact
          : null;
      const captionSizeHalfPt = captionSizePt !== null ? Math.round(captionSizePt * 2) : null;
      const hasCaptionLabelBold =
        formatRule?.label_bold?.exact !== null && formatRule?.label_bold?.exact !== undefined;

      runs.forEach((r) => {
        if (isProtectedRun(r)) return;
        enforceRunFontIfDisallowed(r, pInheritedFont);
        if (captionSizeHalfPt !== null || hasCaptionLabelBold) {
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          if (captionSizeHalfPt !== null) {
            applySizeHalfPt(xmlDoc, rPr, captionSizeHalfPt);
          }
          if (hasCaptionLabelBold) {
            applyBooleanRPrToggle(xmlDoc, rPr, 'w:b', formatRule?.label_bold?.exact);
          }
        }
      });
    } else {
      // Short / special aligned line protection (e.g. date, signature, centered subheader)
      const isSpecialAlignedLine =
        (existingAlignment === 'center' || existingAlignment === 'right') &&
        pText.length < 80 &&
        !endsWithSentenceStop;

      if (isSpecialAlignedLine) {
        runs.forEach((r) => {
          if (!isProtectedRun(r)) enforceRunFontIfDisallowed(r, pInheritedFont);
        });
        return;
      }

      // Block Quotes Protection & Formatting (shared classifier excludes hanging-indent Bibliography entries)
      const isNumberedOrBulletList =
        (existingPPr ? getDirectChild(existingPPr, 'w:numPr') !== null : false) ||
        /list/i.test(`${pStyleLower} ${styleNameLower}`);
      const isBlockQuote = isBlockQuoteParagraph({
        pText,
        pStyle,
        styleName: styleDefaults.name,
        leftIndentCm,
        hangingCm,
        isInsideTable: false,
        isHeading: detectedHeadingLevel > 0,
        isListParagraph: isNumberedOrBulletList,
      });

      if (isBlockQuote) {
        const bqRule = rules.typography?.block_quotes;
        const bqLineSpacing = isValidValue(bqRule?.line_spacing_value?.exact)
          ? bqRule.line_spacing_value.exact
          : null;
        const bqSizePt = isValidValue(bqRule?.size_pt?.exact) ? bqRule.size_pt.exact : null;
        const bqSizeHalfPt = bqSizePt !== null ? Math.round(bqSizePt * 2) : null;
        const bqLeftIndentCm = isValidValue(bqRule?.left_indent_cm?.exact)
          ? bqRule.left_indent_cm.exact
          : null;

        if (bqLineSpacing !== null || bqLeftIndentCm !== null) {
          const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
          ensurePPrFirst(p, pPr);
          if (bqLineSpacing !== null) {
            const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
            spacing.setAttribute('w:line', String(Math.round(bqLineSpacing * 240)));
            spacing.setAttribute('w:lineRule', 'auto');
          }
          if (bqLeftIndentCm !== null) {
            const ind = getOrCreateChildInPPr(xmlDoc, pPr, 'w:ind');
            ind.setAttribute('w:left', String(Math.round(bqLeftIndentCm * CM_TO_TWIP)));
          }
        }

        const hasBqItalic =
          bqRule?.italic?.exact !== null && bqRule?.italic?.exact !== undefined;
        runs.forEach((r) => {
          if (isProtectedRun(r)) return;
          enforceRunFontIfDisallowed(r, pInheritedFont);
          if (bqSizeHalfPt !== null || hasBqItalic) {
            const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
            ensureRPrFirst(r, rPr);
            if (bqSizeHalfPt !== null) {
              applySizeHalfPt(xmlDoc, rPr, bqSizeHalfPt);
            }
            if (hasBqItalic) {
              applyBooleanRPrToggle(xmlDoc, rPr, 'w:i', bqRule?.italic?.exact);
            }
          }
        });
        return;
      }

      // Standard Body Paragraphs — skip completely when no body typography rule is active
      if (!hasAnyBodyTypographyTarget) {
        return;
      }

      bodyParagraphsFixedCount++;
      const hasBodyPPrTarget =
        targetBodyAlign !== null ||
        targetLineTwips !== null ||
        targetSpaceBeforeTwips !== null ||
        targetSpaceAfterTwips !== null ||
        (!isNumberedOrBulletList && hangingCm <= 0.05 && targetFirstLineTwips !== null);

      if (hasBodyPPrTarget) {
        const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
        ensurePPrFirst(p, pPr);

        if (targetBodyAlign !== null) {
          const targetJcVal = toOoxmlJc(targetBodyAlign);
          if (targetJcVal === 'both' && pText.length < 45 && !endsWithSentenceStop) {
            // Keep short non-sentence lines from stretching across page width
          } else {
            const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
            jc.setAttribute('w:val', targetJcVal);
          }
        }

        if (targetLineTwips !== null || targetSpaceBeforeTwips !== null || targetSpaceAfterTwips !== null) {
          const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
          if (targetLineTwips !== null) {
            spacing.setAttribute('w:line', String(targetLineTwips));
            spacing.setAttribute('w:lineRule', 'auto');
          }
          if (targetSpaceBeforeTwips !== null) {
            spacing.setAttribute('w:before', String(targetSpaceBeforeTwips));
          }
          if (targetSpaceAfterTwips !== null) {
            spacing.setAttribute('w:after', String(targetSpaceAfterTwips));
          }
        }

        if (!isNumberedOrBulletList && hangingCm <= 0.05 && targetFirstLineTwips !== null) {
          const ind = getOrCreateChildInPPr(xmlDoc, pPr, 'w:ind');
          ind.setAttribute('w:firstLine', String(Math.max(0, targetFirstLineTwips)));
        }
      }

      runs.forEach((r) => {
        if (isProtectedRun(r)) return;
        enforceRunFontIfDisallowed(r, pInheritedFont);

        if (targetFontSizeHalfPt !== null) {
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          applySizeHalfPt(xmlDoc, rPr, targetFontSizeHalfPt);
        }
      });
    }
  });

  if (coverEndIdx > 0 || (rules.options?.protect_first_page && sectPrNodes.length > 1)) {
    appliedFixes.push(
      isEn
        ? 'First Page (Cover) Protected: custom cover page layout and text formatting were preserved.'
        : 'İlk Sayfa (Kapak) korundu: Kapak sayfasının özel sayfa düzeni ve metin yerleşimi korundu.'
    );
  }
  if (headingsFixedCount > 0) {
    appliedFixes.push(
      isEn
        ? `Heading Hierarchy: ${headingsFixedCount} ${headingsFixedCount === 1 ? 'heading' : 'headings'} standardized to rule settings.`
        : `Başlık Hiyerarşisi: ${headingsFixedCount} adet başlık kural standardına uyarlandı.`
    );
  }
  if (bodyParagraphsFixedCount > 0) {
    appliedFixes.push(
      isEn
        ? `Body Text & Paragraphs: ${bodyParagraphsFixedCount} ${bodyParagraphsFixedCount === 1 ? 'paragraph' : 'paragraphs'} standardized to rule settings.`
        : `Gövde Metni ve Paragraflar: ${bodyParagraphsFixedCount} adet paragraf kural standardına uyarlandı.`
    );
  }
  if (mixedFontRunsFixed > 0 && primaryFont) {
    appliedFixes.push(
      isEn
        ? `Font Standardization: ${mixedFontRunsFixed} non-compliant text ${mixedFontRunsFixed === 1 ? 'run' : 'runs'} converted to '${primaryFont}'.`
        : `Yazı Tipi Eşitleme: ${mixedFontRunsFixed} aykırı metin parçası '${primaryFont}' fontuna çevrildi.`
    );
  }

  // ================= 4. TABLES (Table & Cell Borders + Typography) =================
  const tables = Array.from(xmlDoc.getElementsByTagName('w:tbl'));
  if (tables.length > 0 && (rules.visual_elements?.tables || primaryFont)) {
    const tableRule = rules.visual_elements?.tables;
    const tableBorderRule = tableRule?.has_vertical_borders?.exact;
    const tableNoVertical = tableBorderRule === false;
    const tableAllBorders = tableBorderRule === true;
    const tableFontSizePt = isValidValue(tableRule?.font_size_pt?.exact)
      ? tableRule!.font_size_pt.exact
      : null;
    const tableFontSizeHalfPt = tableFontSizePt !== null ? Math.round(tableFontSizePt * 2) : null;

    tables.forEach((tbl) => {
      if (tableNoVertical) {
        const tblPr = getOrCreateChild(xmlDoc, tbl, 'w:tblPr');
        ensureTblPrFirst(tbl, tblPr);
        const tblBorders = getOrCreateChildInTblPr(xmlDoc, tblPr, 'w:tblBorders');

        const insideV = getOrCreateChild(xmlDoc, tblBorders, 'w:insideV');
        insideV.setAttribute('w:val', 'none');
        const leftB = getOrCreateChild(xmlDoc, tblBorders, 'w:left');
        leftB.setAttribute('w:val', 'none');
        const rightB = getOrCreateChild(xmlDoc, tblBorders, 'w:right');
        rightB.setAttribute('w:val', 'none');

        const topB = getOrCreateChild(xmlDoc, tblBorders, 'w:top');
        if (!topB.getAttribute('w:val') || topB.getAttribute('w:val') === 'none') {
          topB.setAttribute('w:val', 'single');
          topB.setAttribute('w:sz', '4');
          topB.setAttribute('w:space', '0');
          topB.setAttribute('w:color', 'auto');
        }
        const bottomB = getOrCreateChild(xmlDoc, tblBorders, 'w:bottom');
        if (!bottomB.getAttribute('w:val') || bottomB.getAttribute('w:val') === 'none') {
          bottomB.setAttribute('w:val', 'single');
          bottomB.setAttribute('w:sz', '4');
          bottomB.setAttribute('w:space', '0');
          bottomB.setAttribute('w:color', 'auto');
        }

        // Also clear vertical borders on individual table cells (<w:tcBorders>)
        const cellBorders = Array.from(tbl.getElementsByTagName('w:tcBorders'));
        cellBorders.forEach((tcB) => {
          ['w:left', 'w:right', 'w:insideV'].forEach((edge) => {
            const node = getDirectChild(tcB, edge);
            if (node) node.setAttribute('w:val', 'none');
          });
        });
      } else if (tableAllBorders) {
        const tblPr = getOrCreateChild(xmlDoc, tbl, 'w:tblPr');
        ensureTblPrFirst(tbl, tblPr);
        const tblBorders = getOrCreateChildInTblPr(xmlDoc, tblPr, 'w:tblBorders');
        ['w:top', 'w:left', 'w:bottom', 'w:right', 'w:insideH', 'w:insideV'].forEach((edge) => {
          const b = getOrCreateChild(xmlDoc, tblBorders, edge);
          if (!b.getAttribute('w:val') || b.getAttribute('w:val') === 'none' || b.getAttribute('w:val') === 'nil') {
            b.setAttribute('w:val', 'single');
            b.setAttribute('w:sz', '4');
            b.setAttribute('w:space', '0');
            b.setAttribute('w:color', 'auto');
          }
        });
      }

      if (primaryFont || tableFontSizeHalfPt !== null) {
        const tblParagraphs = Array.from(tbl.getElementsByTagName('w:p'));
        tblParagraphs.forEach((cellP) => {
          const cellPPr = getDirectChild(cellP, 'w:pPr');
          const cellStyle =
            getDirectChild(cellPPr, 'w:pStyle')?.getAttribute('w:val') || 'Normal';
          const cellStyleDefaults = resolveStyleProperties(cellStyle);
          const cellPRPr = cellPPr ? getDirectChild(cellPPr, 'w:rPr') : null;
          const cellPRFonts = cellPRPr ? getDirectChild(cellPRPr, 'w:rFonts') : null;
          const cellInheritedFont =
            extractFontFromRFonts(cellPRFonts, themeFonts) ||
            cellStyleDefaults.fontFamily ||
            defaults.defaultFont;

          const cellRuns = collectVisibleParagraphRuns(cellP);
          cellRuns.forEach((r) => {
            if (isProtectedRun(r)) return;
            enforceRunFontIfDisallowed(r, cellInheritedFont);
            if (tableFontSizeHalfPt !== null) {
              const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
              ensureRPrFirst(r, rPr);
              applySizeHalfPt(xmlDoc, rPr, tableFontSizeHalfPt);
            }
          });
        });
      }
    });

    if (tableNoVertical || tableAllBorders || tableFontSizePt !== null) {
      if (isEn) {
        const tblParts: string[] = [];
        if (tableNoVertical) tblParts.push('no vertical borders');
        else if (tableAllBorders) tblParts.push('all borders');
        if (tableFontSizePt !== null) tblParts.push(`${tableFontSizePt} pt`);
        appliedFixes.push(
          `Table Formatting: ${tables.length} ${tables.length === 1 ? 'table' : 'tables'} updated (${tblParts.join(', ')}).`
        );
      } else {
        appliedFixes.push(
          `Tablo Formatı: ${tables.length} adet tablo ${
            tableNoVertical ? 'dikey çizgisiz' : tableAllBorders ? 'tam kenarlıklı' : ''
          } ${tableFontSizePt ? `${tableFontSizePt} pt puntoya` : ''} uyarlandı.`
        );
      }
    }
  }

  // ================= 4b. SAFE ADJACENT TABLE / FIGURE CAPTION RELOCATION =================
  if (rules.visual_elements) {
    const targetTableCapPos =
      normalizeCaptionPosition(rules.visual_elements.tables?.caption_position?.allowed?.[0]) ?? null;
    const targetFigureCapPos =
      normalizeCaptionPosition(rules.visual_elements.figures?.caption_position?.allowed?.[0]) ?? null;

    if (targetTableCapPos || targetFigureCapPos) {
      const relocatedCaptions = relocateAdjacentCaptions(
        xmlDoc,
        bodyNode,
        coverEndIdx,
        targetTableCapPos,
        targetFigureCapPos
      );
      if (relocatedCaptions > 0) {
        appliedFixes.push(
          isEn
            ? `Caption Position: ${relocatedCaptions} adjacent table/figure ${relocatedCaptions === 1 ? 'caption' : 'captions'} moved to target position.`
            : `Başlık Konumu: ${relocatedCaptions} adet bitişik tablo/şekil başlığı hedef konuma taşındı.`
        );
      }
    }
  }

  // ================= 5. FOOTNOTES (Preserving separator / continuationSeparator) =================
  const fnFile = zip.file('word/footnotes.xml') || zip.file(/^word\/footnotes\.xml$/i)[0];
  const footnotesXmlStr = await fnFile?.async('text');
  if (footnotesXmlStr && rules.typography?.footnotes) {
    const fnDoc = parser.parseFromString(footnotesXmlStr, 'text/xml');
    const fnRule = rules.typography.footnotes;
    const footnoteTargetSizePt = isValidValue(fnRule.size_pt?.exact) ? fnRule.size_pt.exact : null;
    const footnoteTargetSizeHalfPt = footnoteTargetSizePt !== null ? Math.round(footnoteTargetSizePt * 2) : null;
    const footnoteLineSpacing = isValidValue(fnRule.line_spacing_value?.exact) ? fnRule.line_spacing_value.exact : null;
    const footnoteLineTwips = footnoteLineSpacing !== null ? Math.round(footnoteLineSpacing * 240) : null;

    const footnoteNodes = Array.from(fnDoc.getElementsByTagName('w:footnote'));
    let userFootnotesTouched = 0;

    footnoteNodes.forEach((fn) => {
      const fnId = parseInt(fn.getAttribute('w:id') || '0', 10);
      const fnType = (fn.getAttribute('w:type') || '').toLowerCase();
      // Skip Word's internal footnote separator lines (w:id="-1" / "0" or separator types)
      if (fnId <= 0 || fnType === 'separator' || fnType === 'continuationseparator') {
        return;
      }

      userFootnotesTouched++;
      const fnParagraphs = Array.from(fn.getElementsByTagName('w:p'));
      fnParagraphs.forEach((p) => {
        if (footnoteLineTwips !== null) {
          const pPr = getOrCreateChild(fnDoc, p, 'w:pPr');
          ensurePPrFirst(p, pPr);
          const spacing = getOrCreateChildInPPr(fnDoc, pPr, 'w:spacing');
          spacing.setAttribute('w:line', String(footnoteLineTwips));
          spacing.setAttribute('w:lineRule', 'auto');
        }

        if (primaryFont || footnoteTargetSizeHalfPt !== null) {
          const runs = collectVisibleParagraphRuns(p);
          runs.forEach((r) => {
            if (isProtectedRun(r)) return;
            const rPr = getOrCreateChild(fnDoc, r, 'w:rPr');
            ensureRPrFirst(r, rPr);
            if (primaryFont) {
              const rf = getOrCreateChildInRPr(fnDoc, rPr, 'w:rFonts');
              const curFont = extractFontFromRFonts(rf, themeFonts) || defaults.defaultFont;
              if (!isFontAllowed(curFont)) {
                applyExplicitFont(rf, primaryFont);
              }
            }
            if (footnoteTargetSizeHalfPt !== null) {
              applySizeHalfPt(fnDoc, rPr, footnoteTargetSizeHalfPt);
            }
          });
        }
      });
    });

    if (userFootnotesTouched > 0) {
      zip.file(fnFile?.name || 'word/footnotes.xml', serializer.serializeToString(fnDoc));
      if (footnoteTargetSizePt !== null || footnoteLineSpacing !== null) {
        if (isEn) {
          const fnParts: string[] = [];
          if (footnoteTargetSizePt !== null) fnParts.push(`${footnoteTargetSizePt} pt`);
          if (footnoteLineSpacing !== null) fnParts.push(`${footnoteLineSpacing} line spacing`);
          appliedFixes.push(
            `Footnote Formatting: footnotes updated to ${fnParts.join(', ')}.`
          );
        } else {
          appliedFixes.push(
            `Dipnot Formatı: Dipnotlar ${
              footnoteTargetSizePt ? `${footnoteTargetSizePt} pt` : ''
            } ${footnoteLineSpacing ? `${footnoteLineSpacing} satır aralığı` : ''} olarak düzenlendi.`
          );
        }
      }
    }
  }

  // ================= 6. PAGE NUMBERING (LOSSLESS HEADER/FOOTER UPDATE) =================
  if (rules.page_numbering && sectPrNodes.length > 0) {
    const pnRule = rules.page_numbering;
    const pnParts: string[] = [];

    // Load relationships & content types lazily so both 6b (hide_on_first_page) and 6c (position) can edit parts losslessly
    const relsPath = 'word/_rels/document.xml.rels';
    const relsXmlStr =
      (await zip.file(relsPath)?.async('text')) ||
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
    const relsDoc = parser.parseFromString(relsXmlStr, 'text/xml');
    const relsRoot = relsDoc.documentElement;
    const existingRels = Array.from(relsDoc.getElementsByTagName('Relationship'));

    const relTargetById: Record<string, string> = {};
    const relIdByTarget: Record<string, string> = {};
    let maxRidNum = 0;
    existingRels.forEach((rel) => {
      const id = rel.getAttribute('Id') || '';
      const tgt = rel.getAttribute('Target') || '';
      if (!id || !tgt) return;
      const normalizedTgt = tgt.startsWith('/')
        ? tgt.slice(1)
        : tgt.startsWith('word/')
        ? tgt
        : `word/${tgt}`;
      relTargetById[id] = normalizedTgt;
      relIdByTarget[normalizedTgt] = id;
      const numMatch = id.match(/^rId(\d+)$/);
      if (numMatch) maxRidNum = Math.max(maxRidNum, parseInt(numMatch[1], 10));
    });

    let relsModified = false;
    const ctFile = zip.file('[Content_Types].xml');
    const ctXmlStr = await ctFile?.async('text');
    const ctDoc = ctXmlStr ? parser.parseFromString(ctXmlStr, 'text/xml') : null;
    let ctModified = false;

    const ensurePartRegistered = (
      partPath: string,
      relTarget: string,
      kind: 'header' | 'footer'
    ): string => {
      if (ctDoc) {
        const typesRoot = ctDoc.documentElement;
        const partName = `/${partPath}`;
        const contentType =
          kind === 'header'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml';
        const existingOverrides = Array.from(ctDoc.getElementsByTagName('Override'));
        if (!existingOverrides.some((ov) => ov.getAttribute('PartName') === partName)) {
          const ov = ctDoc.createElementNS(
            typesRoot.namespaceURI || 'http://schemas.openxmlformats.org/package/2006/content-types',
            'Override'
          );
          ov.setAttribute('PartName', partName);
          ov.setAttribute('ContentType', contentType);
          typesRoot.appendChild(ov);
          ctModified = true;
        }
      }

      if (relIdByTarget[partPath]) {
        return relIdByTarget[partPath];
      }

      maxRidNum += 1;
      const newRid = `rId${maxRidNum}`;
      const relType =
        kind === 'header'
          ? 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header'
          : 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer';
      const relEl = relsDoc.createElementNS(
        relsRoot.namespaceURI || 'http://schemas.openxmlformats.org/package/2006/relationships',
        'Relationship'
      );
      relEl.setAttribute('Id', newRid);
      relEl.setAttribute('Type', relType);
      relEl.setAttribute('Target', relTarget);
      relsRoot.appendChild(relEl);
      relTargetById[newRid] = partPath;
      relIdByTarget[partPath] = newRid;
      relsModified = true;
      return newRid;
    };

    const getRefRid = (refEl: Element): string =>
      refEl.getAttribute('r:id') || refEl.getAttribute('id') || '';

    // 6a. Page Number Format Style (<w:pgNumType w:fmt="..."/>)
    const targetStyleRaw = hasValidAllowed(pnRule.style?.allowed) ? pnRule.style!.allowed![0] : null;
    const targetStyleNorm = targetStyleRaw ? normalizePageNumStyle(targetStyleRaw) : undefined;
    if (targetStyleNorm) {
      const ooxmlFmt =
        targetStyleNorm === 'roman_lowercase'
          ? 'lowerRoman'
          : targetStyleNorm === 'roman_uppercase'
          ? 'upperRoman'
          : 'decimal';
      sectPrNodes.forEach((sectPr, idx) => {
        if (rules.options?.protect_first_page && sectPrNodes.length > 1 && idx === 0) return;
        const pgNumType = getOrCreateChildInSectPr(xmlDoc, sectPr, 'w:pgNumType');
        pgNumType.setAttribute('w:fmt', ooxmlFmt);
      });
      pnParts.push(isEn ? `Style: ${ooxmlFmt}` : `Stil: ${ooxmlFmt}`);
    }

    // 6b. Hide Page Number on First Page (<w:titlePg/>) while preserving first-page logos/titles
    const hideFirstPage = pnRule.hide_on_first_page?.exact;
    if (hideFirstPage !== null && hideFirstPage !== undefined) {
      const firstSectPr = sectPrNodes[0];
      if (hideFirstPage === true) {
        getOrCreateChildInSectPr(xmlDoc, firstSectPr, 'w:titlePg');
        for (const refTag of ['w:footerReference', 'w:headerReference'] as const) {
          const refs = Array.from(firstSectPr.getElementsByTagName(refTag));
          for (const ref of refs) {
            if (ref.getAttribute('w:type') !== 'first') continue;
            const firstRid = getRefRid(ref);
            const firstPath = relTargetById[firstRid];
            const firstXml = firstPath ? await zip.file(firstPath)?.async('text') : undefined;
            if (!firstPath || !firstXml) {
              firstSectPr.removeChild(ref);
              continue;
            }
            if (!xmlHasPageField(firstXml)) {
              // No PAGE field on first page header/footer -> keep institutional cover header/footer intact
              continue;
            }
            const stripped = stripPageFieldsFromPartXml(firstXml, parser, serializer);
            if (stripped.hasRemainingContent) {
              zip.file(firstPath, stripped.xml);
            } else {
              firstSectPr.removeChild(ref);
            }
          }
        }
        pnParts.push(isEn ? 'Hidden on First Page' : 'İlk Sayfada Gizli');
      } else {
        const titlePg = getDirectChild(firstSectPr, 'w:titlePg');
        if (titlePg) firstSectPr.removeChild(titlePg);
        pnParts.push(isEn ? 'Visible on First Page' : 'İlk Sayfada Görünür');
      }
    }

    // 6c. Page Number Position (bottom_* / top_*) without destroying existing header/footer content
    const targetPosRaw = hasValidAllowed(pnRule.position?.allowed) ? pnRule.position!.allowed![0] : null;
    if (targetPosRaw && /^(top|bottom)_(left|center|right)$/i.test(targetPosRaw)) {
      const [vert, horiz] = targetPosRaw.toLowerCase().split('_') as [
        'top' | 'bottom',
        'left' | 'center' | 'right'
      ];
      const isTop = vert === 'top';
      const targetKind: 'header' | 'footer' = isTop ? 'header' : 'footer';
      const oppositeKind: 'header' | 'footer' = isTop ? 'footer' : 'header';
      const targetRefTag = isTop ? 'w:headerReference' : 'w:footerReference';
      const oppositeRefTag = isTop ? 'w:footerReference' : 'w:headerReference';

      // Track rIds referenced by protected cover section 0 so we never mutate shared parts in place
      const protectedRids = new Set<string>();
      if (rules.options?.protect_first_page && sectPrNodes.length > 1) {
        const coverSect = sectPrNodes[0];
        ['w:headerReference', 'w:footerReference'].forEach((tag) => {
          Array.from(coverSect.getElementsByTagName(tag)).forEach((r) => {
            const rid = getRefRid(r);
            if (rid) protectedRids.add(rid);
          });
        });
      }

      const freshTargetPartPath = isTop ? 'word/header_formatiq.xml' : 'word/footer_formatiq.xml';
      const freshTargetRelTarget = isTop ? 'header_formatiq.xml' : 'footer_formatiq.xml';
      let freshTargetRid: string | null = null;
      let cloneCounter = 0;

      const updatedPartCache = new Map<string, string>();
      const clonedRidByOriginalRid = new Map<string, string>();

      for (let sIdx = 0; sIdx < sectPrNodes.length; sIdx++) {
        const sectPr = sectPrNodes[sIdx];
        if (rules.options?.protect_first_page && sectPrNodes.length > 1 && sIdx === 0) continue;

        // 1. Strip ONLY PAGE fields from opposite-side default header/footer, keeping titles/logos intact
        const oppRefs = Array.from(sectPr.getElementsByTagName(oppositeRefTag));
        for (const opp of oppRefs) {
          if ((opp.getAttribute('w:type') || 'default') !== 'default') continue;
          const oppRid = getRefRid(opp);
          const oppPath = relTargetById[oppRid];
          if (!oppPath) continue;

          const oppXml = updatedPartCache.get(oppPath) ?? (await zip.file(oppPath)?.async('text'));
          if (!oppXml || !xmlHasPageField(oppXml)) continue;

          const stripped = stripPageFieldsFromPartXml(oppXml, parser, serializer);
          if (stripped.hasRemainingContent) {
            if (protectedRids.has(oppRid)) {
              let cleanRid = clonedRidByOriginalRid.get(`opp:${oppRid}`);
              if (!cleanRid) {
                cloneCounter += 1;
                const cleanRelTarget = `${oppositeKind}_formatiq_clean_${cloneCounter}.xml`;
                const cleanPartPath = `word/${cleanRelTarget}`;
                zip.file(cleanPartPath, stripped.xml);
                cleanRid = ensurePartRegistered(cleanPartPath, cleanRelTarget, oppositeKind);
                clonedRidByOriginalRid.set(`opp:${oppRid}`, cleanRid);
              }
              opp.setAttributeNS(RELATIONSHIPS_NS, 'r:id', cleanRid);
            } else {
              zip.file(oppPath, stripped.xml);
              updatedPartCache.set(oppPath, stripped.xml);
            }
          } else {
            sectPr.removeChild(opp);
          }
        }

        // 2. Update existing default target header/footer in-place (or clone if shared with cover), or create fresh part
        const curRefs = Array.from(sectPr.getElementsByTagName(targetRefTag));
        let defaultRef = curRefs.find((r) => (r.getAttribute('w:type') || 'default') === 'default');
        const existingRid = defaultRef ? getRefRid(defaultRef) : '';
        const existingPath = existingRid ? relTargetById[existingRid] : undefined;
        const existingXml = existingPath
          ? updatedPartCache.get(existingPath) ?? (await zip.file(existingPath)?.async('text'))
          : undefined;

        if (defaultRef && existingPath && existingXml) {
          if (protectedRids.has(existingRid)) {
            let clonedRid = clonedRidByOriginalRid.get(`tgt:${existingRid}`);
            if (!clonedRid) {
              cloneCounter += 1;
              const clonedRelTarget = `${targetKind}_formatiq_${cloneCounter}.xml`;
              const clonedPartPath = `word/${clonedRelTarget}`;
              const upserted = upsertPageNumberInPartXml(
                existingXml,
                horiz,
                primaryFont,
                targetFontSizeHalfPt,
                parser,
                serializer
              );
              zip.file(clonedPartPath, upserted.xml);
              clonedRid = ensurePartRegistered(clonedPartPath, clonedRelTarget, targetKind);
              clonedRidByOriginalRid.set(`tgt:${existingRid}`, clonedRid);
            }
            defaultRef.setAttributeNS(RELATIONSHIPS_NS, 'r:id', clonedRid);
          } else if (!updatedPartCache.has(existingPath)) {
            const upserted = upsertPageNumberInPartXml(
              existingXml,
              horiz,
              primaryFont,
              targetFontSizeHalfPt,
              parser,
              serializer
            );
            zip.file(existingPath, upserted.xml);
            updatedPartCache.set(existingPath, upserted.xml);
          }
        } else {
          if (!freshTargetRid) {
            const partXml = buildPageNumberPartXml(
              targetKind,
              horiz,
              primaryFont,
              targetFontSizeHalfPt
            );
            zip.file(freshTargetPartPath, partXml);
            freshTargetRid = ensurePartRegistered(
              freshTargetPartPath,
              freshTargetRelTarget,
              targetKind
            );
          }
          if (!defaultRef) {
            defaultRef = xmlDoc.createElementNS(WORD_PROCESSING_ML_NS, targetRefTag);
            defaultRef.setAttribute('w:type', 'default');
            insertInSectPrOrder(sectPr, defaultRef);
          }
          defaultRef.setAttributeNS(RELATIONSHIPS_NS, 'r:id', freshTargetRid);
        }
      }

      pnParts.push(isEn ? `Position: ${targetPosRaw}` : `Konum: ${targetPosRaw}`);
    }

    if (ctDoc && ctModified) {
      zip.file('[Content_Types].xml', serializer.serializeToString(ctDoc));
    }
    if (relsModified) {
      zip.file(relsPath, serializer.serializeToString(relsDoc));
    }

    if (pnParts.length > 0) {
      appliedFixes.push(
        isEn
          ? `Page Numbering: configured as ${pnParts.join(', ')}.`
          : `Sayfa Numaralandırma: ${pnParts.join(', ')} olarak ayarlandı.`
      );
    }
  }

  // ================= 7. GENERATE FIXED DOCX BLOB =================
  zip.file(docFile?.name || 'word/document.xml', serializer.serializeToString(xmlDoc));

  const fixedBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const baseName = originalFileName
    .replace(/\.docx$/i, '')
    .replace(/_(duzeltilmis|fixed)$/i, '');
  const fixedFileName = isEn ? `${baseName}_fixed.docx` : `${baseName}_duzeltilmis.docx`;

  return {
    fixedBlob,
    appliedFixes,
    fixedFileName,
    originalFileName
  };
}
