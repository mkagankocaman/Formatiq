import { DocxZip } from '../parser/DocxZip';
import { SafeDOMParser, SafeXMLSerializer } from '../parser/xmlParserShim';
import { parseDocxFile } from '../parser/openXmlParser';
import { DocumentRules } from '../../types/document';
import { MM_TO_TWIP, CM_TO_TWIP } from '../parser/units';
import { normalizeAlignment, normalizeCaseRule } from '../auditor/ruleNormalizer';
import {
  isValidValue,
  hasValidAllowed,
  getDirectChild,
  getOrCreateChild,
  getOrCreateChildInPPr,
  ensurePPrFirst,
  ensureRPrFirst,
  applyExplicitFont,
  toTurkishUpper
} from './xmlHelpers';

export interface AutoFixResult {
  fixedBlob: Blob;
  appliedFixes: string[];
  fixedFileName: string;
  originalFileName: string;
}

const SKIP_RUN_CONTAINERS = new Set(['txbxContent', 'pict', 'drawing', 'tbl', 'del']);

/**
 * Checks whether a run has special semantics that should NOT be overwritten with
 * body font family or body font size (e.g. superscripts, subscripts, math, symbols, code).
 */
function isProtectedRun(r: Element): boolean {
  const rPr = getDirectChild(r, 'w:rPr');
  if (!rPr) return false;

  // 1. Superscript (footnotes citations, exponents) or Subscript (chemical formulas)
  const vertAlign = getDirectChild(rPr, 'w:vertAlign');
  const val = vertAlign?.getAttribute('w:val');
  if (val === 'superscript' || val === 'subscript') {
    return true;
  }

  // 2. Footnote / endnote reference styles or characters
  const rStyle = getDirectChild(rPr, 'w:rStyle')?.getAttribute('w:val');
  if (rStyle && /footnote|endnote|b[aş]vuru|ref/i.test(rStyle)) {
    return true;
  }
  if (getDirectChild(r, 'w:footnoteReference') || getDirectChild(r, 'w:endnoteReference')) {
    return true;
  }

  // 3. Special font characters (Math, Symbols, Code)
  const rFonts = getDirectChild(rPr, 'w:rFonts');
  if (rFonts) {
    const ascii = (rFonts.getAttribute('w:ascii') || '').toLowerCase();
    const hAnsi = (rFonts.getAttribute('w:hAnsi') || '').toLowerCase();
    const cs = (rFonts.getAttribute('w:cs') || '').toLowerCase();
    const isSpecialFont = [ascii, hAnsi, cs].some((f) =>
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
 * Checks if a heading paragraph is already preceded by a page break or section break,
 * to prevent injecting redundant <w:pageBreakBefore/> that causes blank pages in Word.
 */
function isPrecededByBreakOrStart(
  p: Element,
  pIdx: number,
  allDirectPs: Element[]
): boolean {
  if (pIdx === 0) return true;

  const prevP = allDirectPs[pIdx - 1];
  if (!prevP) return false;

  // Check if previous paragraph ends with a page break: <w:br w:type="page"/>
  const brs = prevP.getElementsByTagName('w:br');
  for (let i = 0; i < brs.length; i++) {
    if (brs[i].getAttribute('w:type') === 'page') {
      return true;
    }
  }

  // Check if previous paragraph has section break: <w:sectPr>
  const prevPPr = getDirectChild(prevP, 'w:pPr');
  if (prevPPr && getDirectChild(prevPPr, 'w:sectPr')) {
    return true;
  }

  // Check if current paragraph already has pageBreakBefore
  const currPPr = getDirectChild(p, 'w:pPr');
  if (currPPr && getDirectChild(currPPr, 'w:pageBreakBefore')) {
    return true;
  }

  return false;
}

function collectParagraphRuns(pNode: Element): Element[] {
  const runs: Element[] = [];
  const walk = (node: Element) => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const local = el.localName || (el.nodeName.includes(':') ? el.nodeName.split(':')[1] : el.nodeName);
      if (SKIP_RUN_CONTAINERS.has(local)) continue;
      if (local === 'r') {
        runs.push(el);
      } else if (local === 'hyperlink' || local === 'ins' || local === 'smartTag' || local === 'fldSimple') {
        walk(el);
      }
    }
  };
  walk(pNode);
  return runs;
}

function toOoxmlJc(align: string): 'left' | 'center' | 'right' | 'both' {
  const norm = normalizeAlignment(align);
  if (norm === 'justified') return 'both';
  if (norm === 'center') return 'center';
  if (norm === 'right') return 'right';
  return 'left';
}

function applySizeHalfPt(doc: Document, rPr: Element, halfPt: number): void {
  const sz = getOrCreateChild(doc, rPr, 'w:sz');
  sz.setAttribute('w:val', String(halfPt));
  const szCs = getOrCreateChild(doc, rPr, 'w:szCs');
  szCs.setAttribute('w:val', String(halfPt));
}

function applyBooleanRPrToggle(
  doc: Document,
  rPr: Element,
  tagName: 'w:b' | 'w:i',
  exactVal: boolean | null | undefined
): void {
  if (exactVal === true) {
    const el = getOrCreateChild(doc, rPr, tagName);
    el.removeAttribute('w:val');
  } else if (exactVal === false) {
    const existing = getDirectChild(rPr, tagName);
    if (existing) {
      rPr.removeChild(existing);
    }
  }
}

export async function autoFixDocxWithRules(
  fileOrBlob: File | Blob | ArrayBuffer,
  rules: DocumentRules,
  customFileName?: string
): Promise<AutoFixResult> {
  const appliedFixes: string[] = [];
  const originalFileName =
    (fileOrBlob as File).name ||
    customFileName ||
    'belge.docx';

  const baseBlob =
    fileOrBlob instanceof ArrayBuffer
      ? new Blob([fileOrBlob])
      : (fileOrBlob as Blob);

  const zip = await DocxZip.loadAsync(baseBlob);
  const parser = new SafeDOMParser();
  const serializer = new SafeXMLSerializer();

  // 1. Dominant font evaluation
  let detectedFont: string | null = null;
  try {
    const quickParsed = await parseDocxFile(baseBlob);
    detectedFont = quickParsed.fileInfo.detectedFontFamily || null;
  } catch {
    // If parsing fails, detectedFont remains null
  }

  const allowedFonts =
    rules.typography?.allowed_font_families ||
    rules.typography?.body_text?.font_family?.allowed;

  let targetFont: string | null = null;
  let shouldChangeFontFamily = false;

  if (hasValidAllowed(allowedFonts) && allowedFonts) {
    const isDetectedAllowed = Boolean(
      detectedFont &&
        allowedFonts.some(
          (f) => f.trim().toLowerCase() === detectedFont!.trim().toLowerCase()
        )
    );

    if (isDetectedAllowed && detectedFont) {
      targetFont = detectedFont;
      shouldChangeFontFamily = false;
    } else {
      targetFont = allowedFonts[0];
      shouldChangeFontFamily = true;
    }
  }

  // 2. Body Font Size
  let targetFontSizePt: number | null = null;
  if (isValidValue(rules.typography.body_text.size_pt.exact)) {
    targetFontSizePt = rules.typography.body_text.size_pt.exact;
  } else if (isValidValue(rules.typography.body_text.size_pt.min)) {
    targetFontSizePt = rules.typography.body_text.size_pt.min;
  }
  const targetFontSizeHalfPt = targetFontSizePt !== null ? Math.round(targetFontSizePt * 2) : null;

  // Body Line Spacing
  const targetLineSpacing = isValidValue(rules.typography.body_text.line_spacing_value.exact)
    ? rules.typography.body_text.line_spacing_value.exact
    : null;
  const targetLineTwips = targetLineSpacing !== null ? Math.round(targetLineSpacing * 240) : null;

  // Paragraph Spacing
  const targetSpaceBeforePt = isValidValue(rules.typography.body_text.space_before_pt.exact)
    ? rules.typography.body_text.space_before_pt.exact
    : null;
  const targetSpaceBeforeTwips = targetSpaceBeforePt !== null ? Math.round(targetSpaceBeforePt * 20) : null;

  const targetSpaceAfterPt = isValidValue(rules.typography.body_text.space_after_pt.exact)
    ? rules.typography.body_text.space_after_pt.exact
    : null;
  const targetSpaceAfterTwips = targetSpaceAfterPt !== null ? Math.round(targetSpaceAfterPt * 20) : null;

  // First Line Indent
  const targetFirstLineCm = isValidValue(rules.typography.body_text.first_line_indent_cm.exact)
    ? rules.typography.body_text.first_line_indent_cm.exact
    : null;
  const targetFirstLineTwips = targetFirstLineCm !== null ? Math.round(targetFirstLineCm * CM_TO_TWIP) : null;

  // Body Alignment
  const bodyAlignAllowed = rules.typography.body_text.alignment?.allowed;
  const targetBodyAlign = hasValidAllowed(bodyAlignAllowed) && bodyAlignAllowed ? bodyAlignAllowed[0] : null;

  // Margins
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

  // Paper Size & Orientation
  const paperAllowed = rules.page_setup.paper_size?.allowed;
  const targetPaper = hasValidAllowed(paperAllowed) ? paperAllowed[0].toUpperCase() : null;

  const orientAllowed = rules.page_setup.orientation?.allowed;
  const targetOrient = hasValidAllowed(orientAllowed) ? orientAllowed[0].toLowerCase() : null;

  // 1. ================= PAGE MARGINS & SETUP (<w:pgMar>, <w:pgSz>) =================
  const docFile = zip.file('word/document.xml') || zip.file(/^word\/document\.xml$/i)[0];
  const docXmlStr = await docFile?.async('text');
  if (!docXmlStr) {
    throw new Error('Geçerli bir DOCX belgesi bulunamadı (word/document.xml eksik).');
  }

  const xmlDoc = parser.parseFromString(docXmlStr, 'text/xml');

  const sectPrNodes = Array.from(xmlDoc.getElementsByTagName('w:sectPr'));
  sectPrNodes.forEach((sectPr, idx) => {
    // İlk sayfa koruması etkinse ve birden çok bölüm varsa kapak bölümünün marj ve boyutuna dokunma
    if (rules.options?.protect_first_page && sectPrNodes.length > 1 && idx === 0) {
      return;
    }

    const existingPgSz = getDirectChild(sectPr, 'w:pgSz');
    const isLandscape =
      existingPgSz?.getAttribute('w:orient') === 'landscape' ||
      (existingPgSz !== null &&
        Number(existingPgSz.getAttribute('w:w') || 0) >
          Number(existingPgSz.getAttribute('w:h') || 0));

    const finalLandscape = targetOrient === 'landscape' ? true : targetOrient === 'portrait' ? false : isLandscape;

    if (targetPaper || targetOrient) {
      const pgSz = getOrCreateChild(xmlDoc, sectPr, 'w:pgSz');
      let w = 11906; // A4 portrait width
      let h = 16838; // A4 portrait height
      if (targetPaper === 'LETTER') {
        w = 12240;
        h = 15840;
      } else if (targetPaper === 'A5') {
        w = 8390;
        h = 11906;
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
      targetFooterMm !== null
    ) {
      const pgMar = getOrCreateChild(xmlDoc, sectPr, 'w:pgMar');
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
    }
  });

  const marginsUpdatedParts: string[] = [];
  if (targetLeftMm !== null)
    marginsUpdatedParts.push(`Sol ${targetLeftMm} mm (${(targetLeftMm / 10).toFixed(1)} cm)`);
  if (targetRightMm !== null) marginsUpdatedParts.push(`Sağ ${targetRightMm} mm`);
  if (targetTopMm !== null) marginsUpdatedParts.push(`Üst ${targetTopMm} mm`);
  if (targetBottomMm !== null) marginsUpdatedParts.push(`Alt ${targetBottomMm} mm`);

  if (marginsUpdatedParts.length > 0) {
    appliedFixes.push(`Sayfa Kenar Boşlukları: ${marginsUpdatedParts.join(', ')} olarak eşitlendi.`);
  }
  if (targetPaper) {
    appliedFixes.push(`Sayfa Boyutu: ${targetPaper} standardına uyarlandı.`);
  }

  // 2. ================= STYLES DEFINITION (word/styles.xml) =================
  const stylesFile = zip.file('word/styles.xml') || zip.file(/^word\/styles\.xml$/i)[0];
  const stylesXmlStr = await stylesFile?.async('text');
  let stylesDoc: Document | null = null;
  if (stylesXmlStr) {
    stylesDoc = parser.parseFromString(stylesXmlStr, 'text/xml');

    const docDefaults = stylesDoc.getElementsByTagName('w:docDefaults')[0];
    if (docDefaults && (targetFont || targetFontSizeHalfPt !== null)) {
      const rPrDefault = getOrCreateChild(stylesDoc, docDefaults, 'w:rPrDefault');
      const rPr = getOrCreateChild(stylesDoc, rPrDefault, 'w:rPr');

      if (targetFont) {
        const rFonts = getOrCreateChild(stylesDoc, rPr, 'w:rFonts');
        applyExplicitFont(rFonts, targetFont);
      }

      if (targetFontSizeHalfPt !== null) {
        applySizeHalfPt(stylesDoc, rPr, targetFontSizeHalfPt);
      }
    }

    const styles = Array.from(stylesDoc.getElementsByTagName('w:style'));
    styles.forEach((s) => {
      const styleId = (s.getAttribute('w:styleId') || '').toLowerCase();
      const nameNode = getDirectChild(s, 'w:name');
      const styleName = (nameNode?.getAttribute('w:val') || '').toLowerCase();

      if (
        styleId === 'normal' ||
        styleId === 'bodytext' ||
        styleId === 'paragraf' ||
        styleId === 'metin' ||
        styleName === 'normal'
      ) {
        if (targetFont || targetFontSizeHalfPt !== null) {
          const rPr = getOrCreateChild(stylesDoc!, s, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(stylesDoc!, rPr, 'w:rFonts');
            applyExplicitFont(rf, targetFont);
          }
          if (targetFontSizeHalfPt !== null) {
            applySizeHalfPt(stylesDoc!, rPr, targetFontSizeHalfPt);
          }
        }

        if (
          targetLineTwips !== null ||
          targetSpaceBeforeTwips !== null ||
          targetSpaceAfterTwips !== null ||
          targetBodyAlign !== null
        ) {
          const pPr = getOrCreateChild(stylesDoc!, s, 'w:pPr');
          if (
            targetLineTwips !== null ||
            targetSpaceBeforeTwips !== null ||
            targetSpaceAfterTwips !== null
          ) {
            const spacing = getOrCreateChildInPPr(stylesDoc!, pPr, 'w:spacing');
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

          if (targetBodyAlign !== null) {
            const jc = getOrCreateChildInPPr(stylesDoc!, pPr, 'w:jc');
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

      if (headingLevelMatch && rules.heading_system?.levels) {
        const hRule = rules.heading_system.levels[headingLevelMatch];
        if (hRule) {
          const rPr = getOrCreateChild(stylesDoc!, s, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(stylesDoc!, rPr, 'w:rFonts');
            applyExplicitFont(rf, targetFont);
          }
          applyBooleanRPrToggle(stylesDoc!, rPr, 'w:b', hRule.bold?.exact);
          applyBooleanRPrToggle(stylesDoc!, rPr, 'w:i', hRule.italic?.exact);

          if (isValidValue(hRule.size_pt?.exact)) {
            applySizeHalfPt(stylesDoc!, rPr, Math.round(hRule.size_pt.exact * 2));
          }

          if (hasValidAllowed(hRule.alignment?.allowed)) {
            const pPr = getOrCreateChild(stylesDoc!, s, 'w:pPr');
            const jc = getOrCreateChildInPPr(stylesDoc!, pPr, 'w:jc');
            jc.setAttribute('w:val', toOoxmlJc(hRule.alignment.allowed[0]));
          }

          const hHasBefore = isValidValue(hRule.space_before_pt?.exact);
          const hHasAfter = isValidValue(hRule.space_after_pt?.exact);
          if (hHasBefore || hHasAfter) {
            const pPr = getOrCreateChild(stylesDoc!, s, 'w:pPr');
            const spacing = getOrCreateChildInPPr(stylesDoc!, pPr, 'w:spacing');
            if (hHasBefore && hRule.space_before_pt?.exact !== null && hRule.space_before_pt?.exact !== undefined) {
              spacing.setAttribute('w:before', String(Math.round(hRule.space_before_pt.exact * 20)));
            }
            if (hHasAfter && hRule.space_after_pt?.exact !== null && hRule.space_after_pt?.exact !== undefined) {
              spacing.setAttribute('w:after', String(Math.round(hRule.space_after_pt.exact * 20)));
            }
          }
        }
      }
    });

    zip.file('word/styles.xml', serializer.serializeToString(stylesDoc));

    const styleDetails: string[] = [];
    if (targetFont) {
      styleDetails.push(
        shouldChangeFontFamily
          ? `${targetFont} (Yazı tipi uyarlandı)`
          : `${targetFont} (Mevcut geçerli yazı tipi korundu)`
      );
    }
    if (targetFontSizePt) styleDetails.push(`${targetFontSizePt} pt`);
    if (targetLineSpacing) styleDetails.push(`${targetLineSpacing} satır aralığı`);
    if (targetSpaceBeforePt !== null || targetSpaceAfterPt !== null) {
      const parts: string[] = [];
      if (targetSpaceBeforePt !== null) parts.push(`${targetSpaceBeforePt} pt önce`);
      if (targetSpaceAfterPt !== null) parts.push(`${targetSpaceAfterPt} pt sonra`);
      styleDetails.push(`${parts.join(' / ')} boşluk`);
    }
    if (styleDetails.length > 0) {
      appliedFixes.push(`Ana Metin Stilleri: ${styleDetails.join(', ')} olarak güncellendi.`);
    }
  }

  // 3. ================= PARAGRAPHS & HEADINGS IN DOCUMENT =================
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

  // First page (Cover) boundary protection
  let coverEndIdx = -1;
  if (rules.options?.protect_first_page) {
    for (let i = 0; i < directBodyParagraphs.length; i++) {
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

      if (hasPageBr || hasLastRendered || hasSectPr) {
        coverEndIdx = i + 1;
        break;
      }
    }
  }

  let headingsFixedCount = 0;
  let bodyParagraphsFixedCount = 0;

  const applyHeadingFormatting = (
    p: Element,
    pIdx: number,
    runs: Element[],
    levelKey: 'level_1' | 'level_2' | 'level_3' | 'level_4'
  ) => {
    const hRule = rules.heading_system?.levels?.[levelKey];
    if (!hRule) return;

    const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
    ensurePPrFirst(p, pPr);

    if (hasValidAllowed(hRule.alignment?.allowed)) {
      const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
      jc.setAttribute('w:val', toOoxmlJc(hRule.alignment.allowed[0]));
    }

    const hasSpaceBefore = isValidValue(hRule.space_before_pt?.exact);
    const hasSpaceAfter = isValidValue(hRule.space_after_pt?.exact);
    if (hasSpaceBefore || hasSpaceAfter) {
      const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
      if (hasSpaceBefore && hRule.space_before_pt?.exact !== null && hRule.space_before_pt?.exact !== undefined) {
        spacing.setAttribute('w:before', String(Math.round(hRule.space_before_pt.exact * 20)));
      }
      if (hasSpaceAfter && hRule.space_after_pt?.exact !== null && hRule.space_after_pt?.exact !== undefined) {
        spacing.setAttribute('w:after', String(Math.round(hRule.space_after_pt.exact * 20)));
      }
    }

    if (levelKey === 'level_1' && hRule.page_break_before?.exact === true) {
      if (!isPrecededByBreakOrStart(p, pIdx, directBodyParagraphs)) {
        getOrCreateChildInPPr(xmlDoc, pPr, 'w:pageBreakBefore');
      }
    }

    if (hasValidAllowed(hRule.case?.allowed)) {
      const normalizedCases = hRule.case.allowed.map((c) => normalizeCaseRule(c));
      if (normalizedCases.includes('uppercase') && !normalizedCases.includes('title_case')) {
        runs.forEach((r) => {
          const ts = Array.from(r.getElementsByTagName('w:t'));
          ts.forEach((tNode) => {
            if (tNode.textContent) {
              tNode.textContent = toTurkishUpper(tNode.textContent);
            }
          });
        });
      }
    }

    const sizeHalfPt = isValidValue(hRule.size_pt?.exact) ? Math.round(hRule.size_pt.exact * 2) : null;

    runs.forEach((r) => {
      if (isProtectedRun(r)) return;

      const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
      ensureRPrFirst(r, rPr);
      if (targetFont && shouldChangeFontFamily) {
        const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
        applyExplicitFont(rf, targetFont);
      }
      applyBooleanRPrToggle(xmlDoc, rPr, 'w:b', hRule.bold?.exact);
      applyBooleanRPrToggle(xmlDoc, rPr, 'w:i', hRule.italic?.exact);

      if (sizeHalfPt !== null) {
        applySizeHalfPt(xmlDoc, rPr, sizeHalfPt);
      }
    });
  };

  directBodyParagraphs.forEach((p, pIdx) => {
    const existingPPr = getDirectChild(p, 'w:pPr');
    const pStyleNode = existingPPr ? getDirectChild(existingPPr, 'w:pStyle') : null;
    const pStyle = pStyleNode?.getAttribute('w:val') || '';
    const outlineLvlNode = existingPPr ? getDirectChild(existingPPr, 'w:outlineLvl') : null;
    const outlineLvlAttr = outlineLvlNode?.getAttribute('w:val');
    const outlineLvl = outlineLvlAttr !== null && outlineLvlAttr !== undefined ? parseInt(outlineLvlAttr, 10) : null;

    const runs = collectParagraphRuns(p);
    let pText = '';
    runs.forEach((r) => {
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        pText += ts[t].textContent || '';
      }
    });
    pText = pText.trim();

    if (!pText) return;

    // KAPAK SAYFASI DOKUNULMAZLIĞI (Cover Page Complete Exemption)
    if (coverEndIdx >= 0 && pIdx < coverEndIdx) {
      if (targetFont && shouldChangeFontFamily) {
        runs.forEach((r) => {
          if (isProtectedRun(r)) return;
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          applyExplicitFont(rf, targetFont);
        });
      }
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
      /^toc\s*\d*/i.test(pStyle) ||
      hasLeaderTab ||
      /\.{4,}\s*\d+$/.test(pText) ||
      /\t\d+$/.test(pText);

    if (isTocLine) {
      if (targetFont && shouldChangeFontFamily) {
        runs.forEach((r) => {
          if (isProtectedRun(r)) return;
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          applyExplicitFont(rf, targetFont);
        });
      }
      return;
    }

    const jcNode = existingPPr ? getDirectChild(existingPPr, 'w:jc') : null;
    const existingAlignment = jcNode?.getAttribute('w:val') || '';

    const indNode = existingPPr ? getDirectChild(existingPPr, 'w:ind') : null;
    const leftIndentAttr = indNode?.getAttribute('w:left') || indNode?.getAttribute('w:start');
    const leftIndentTwips = leftIndentAttr ? parseInt(leftIndentAttr, 10) : 0;

    const isTableCaption = /^(Tablo|Table|Çizelge)\s+\d+[\.\d]*\s*[:\.\-–—]?/i.test(pText) && pText.length < 250;
    const isFigureCaption = /^(Şekil|Sekil|Figure|Grafik|Resim)\s+\d+[\.\d]*\s*[:\.\-–—]?/i.test(pText) && pText.length < 250;

    const endsWithSentenceStop = /\.\s*$/.test(pText) && pText.length > 85;

    const isStyleL1 =
      /heading\s*1|ba[sş]l[iı]k\s*1|^balk1$/i.test(pStyle) || outlineLvl === 0;
    const isStyleL2 =
      /heading\s*2|ba[sş]l[iı]k\s*2|^balk2$/i.test(pStyle) || outlineLvl === 1;
    const isStyleL3 =
      /heading\s*3|ba[sş]l[iı]k\s*3|^balk3$/i.test(pStyle) || outlineLvl === 2;
    const isStyleL4 =
      /heading\s*4|ba[sş]l[iı]k\s*4|^balk4$/i.test(pStyle) || outlineLvl === 3;

    const isSpecialSectionHeading =
      /^(BÖLÜM\s+[\dIVXLCDM]+.*|[\dIVXLCDM]+\.?\s*BÖLÜM.*|(?:BİRİNCİ|İKİNCİ|ÜÇÜNCÜ|DÖRDÜNCÜ|BEŞİNCİ)\s*BÖLÜM.*|GİRİŞ|SONUÇ)$/iu.test(
        pText
      );

    const isL1 = !isTableCaption && !isFigureCaption && (isStyleL1 || isSpecialSectionHeading);
    const isL2 = !isTableCaption && !isFigureCaption && !isL1 && isStyleL2;
    const isL3 = !isTableCaption && !isFigureCaption && !isL1 && !isL2 && isStyleL3;
    const isL4 = !isTableCaption && !isFigureCaption && !isL1 && !isL2 && !isL3 && isStyleL4;

    if (isL1 && rules.heading_system?.levels?.level_1) {
      headingsFixedCount++;
      applyHeadingFormatting(p, pIdx, runs, 'level_1');
    } else if (isL2 && rules.heading_system?.levels?.level_2) {
      headingsFixedCount++;
      applyHeadingFormatting(p, pIdx, runs, 'level_2');
    } else if (isL3 && rules.heading_system?.levels?.level_3) {
      headingsFixedCount++;
      applyHeadingFormatting(p, pIdx, runs, 'level_3');
    } else if (isL4 && rules.heading_system?.levels?.level_4) {
      headingsFixedCount++;
      applyHeadingFormatting(p, pIdx, runs, 'level_4');
    } else if (isTableCaption || isFigureCaption) {
      const formatRule = isTableCaption
        ? rules.visual_elements?.tables
        : rules.visual_elements?.figures;
      const captionSizePt =
        formatRule && isValidValue(formatRule.caption_font_size_pt?.exact)
          ? formatRule.caption_font_size_pt.exact
          : null;
      const captionSizeHalfPt = captionSizePt !== null ? Math.round(captionSizePt * 2) : null;

      runs.forEach((r) => {
        if (isProtectedRun(r)) return;
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        ensureRPrFirst(r, rPr);
        if (targetFont && shouldChangeFontFamily) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          applyExplicitFont(rf, targetFont);
        }
        if (captionSizeHalfPt !== null) {
          applySizeHalfPt(xmlDoc, rPr, captionSizeHalfPt);
        }
        applyBooleanRPrToggle(xmlDoc, rPr, 'w:b', formatRule?.label_bold?.exact);
      });
    } else {
      // Short / special aligned line protection (e.g. date, signature, centered subheader)
      const isSpecialAlignedLine =
        (existingAlignment === 'center' || existingAlignment === 'right') &&
        pText.length < 80 &&
        !endsWithSentenceStop;

      if (isSpecialAlignedLine) {
        if (targetFont && shouldChangeFontFamily) {
          runs.forEach((r) => {
            if (isProtectedRun(r)) return;
            const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
            ensureRPrFirst(r, rPr);
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            applyExplicitFont(rf, targetFont);
          });
        }
        return;
      }

      // Block Quotes Protection
      const pPrExisting = getDirectChild(p, 'w:pPr');
      const isNumberedOrBulletList = pPrExisting ? getDirectChild(pPrExisting, 'w:numPr') !== null : false;
      const isBlockQuote =
        (leftIndentTwips >= 450 || /quote|al[iı]nt[iı]|blok/i.test(pStyle)) &&
        !isNumberedOrBulletList &&
        pText.length > 35;

      if (isBlockQuote) {
        const bqRule = rules.typography?.block_quotes;
        const bqLineSpacing = isValidValue(bqRule?.line_spacing_value?.exact)
          ? bqRule.line_spacing_value.exact
          : 1.0;
        const bqSizePt = isValidValue(bqRule?.size_pt?.exact) ? bqRule.size_pt.exact : null;
        const bqSizeHalfPt = bqSizePt !== null ? Math.round(bqSizePt * 2) : null;

        const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
        ensurePPrFirst(p, pPr);
        const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
        spacing.setAttribute('w:line', String(Math.round(bqLineSpacing * 240)));
        spacing.setAttribute('w:lineRule', 'auto');

        runs.forEach((r) => {
          if (isProtectedRun(r)) return;
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          if (targetFont && shouldChangeFontFamily) {
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            applyExplicitFont(rf, targetFont);
          }
          if (bqSizeHalfPt !== null) {
            applySizeHalfPt(xmlDoc, rPr, bqSizeHalfPt);
          }
          applyBooleanRPrToggle(xmlDoc, rPr, 'w:i', bqRule?.italic?.exact);
        });
        return;
      }

      // Standard Body Paragraphs
      bodyParagraphsFixedCount++;
      const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
      ensurePPrFirst(p, pPr);

      if (targetBodyAlign !== null) {
        if (existingAlignment !== 'center' && existingAlignment !== 'right') {
          if (targetBodyAlign === 'justified' && pText.length < 45 && !endsWithSentenceStop) {
            // Keep short non-sentence lines intact
          } else {
            const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
            jc.setAttribute('w:val', toOoxmlJc(targetBodyAlign));
          }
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

      if (!isNumberedOrBulletList && pText.length > 50 && targetFirstLineTwips !== null) {
        if (targetFirstLineTwips > 0) {
          const ind = getOrCreateChildInPPr(xmlDoc, pPr, 'w:ind');
          ind.setAttribute('w:firstLine', String(targetFirstLineTwips));
        } else if (targetFirstLineTwips === 0) {
          const ind = getDirectChild(pPr, 'w:ind');
          if (ind) {
            ind.removeAttribute('w:firstLine');
          }
        }
      }

      runs.forEach((r) => {
        if (isProtectedRun(r)) return;
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        ensureRPrFirst(r, rPr);
        if (targetFont && shouldChangeFontFamily) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          applyExplicitFont(rf, targetFont);
        }

        if (targetFontSizeHalfPt !== null) {
          applySizeHalfPt(xmlDoc, rPr, targetFontSizeHalfPt);
        }
      });
    }
  });

  if (coverEndIdx > 0 || (rules.options?.protect_first_page && sectPrNodes.length > 1)) {
    appliedFixes.push('İlk Sayfa (Kapak) korundu: Kapak sayfasının özel sayfa düzeni ve metin yerleşimi korundu.');
  }
  if (headingsFixedCount > 0) {
    appliedFixes.push(`Başlık Hiyerarşisi: ${headingsFixedCount} adet başlık kural standardına uyarlandı.`);
  }
  if (bodyParagraphsFixedCount > 0) {
    appliedFixes.push(`Gövde Metni ve Paragraflar: ${bodyParagraphsFixedCount} adet paragraf kural standardına uyarlandı.`);
  }

  // 4. ================= TABLES =================
  const tables = Array.from(xmlDoc.getElementsByTagName('w:tbl'));
  if (tables.length > 0 && rules.visual_elements?.tables) {
    const tableRule = rules.visual_elements.tables;
    const tableNoVertical = tableRule.has_vertical_borders?.exact === false;
    const tableFontSizePt = isValidValue(tableRule.font_size_pt?.exact) ? tableRule.font_size_pt.exact : null;
    const tableFontSizeHalfPt = tableFontSizePt !== null ? Math.round(tableFontSizePt * 2) : null;

    tables.forEach((tbl) => {
      if (tableNoVertical) {
        const tblPr = getOrCreateChild(xmlDoc, tbl, 'w:tblPr');
        const tblBorders = getOrCreateChild(xmlDoc, tblPr, 'w:tblBorders');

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
      }

      if ((targetFont && shouldChangeFontFamily) || tableFontSizeHalfPt !== null) {
        const tblRuns = Array.from(tbl.getElementsByTagName('w:r'));
        tblRuns.forEach((r) => {
          if (isProtectedRun(r)) return;
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          if (targetFont && shouldChangeFontFamily) {
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            applyExplicitFont(rf, targetFont);
          }
          if (tableFontSizeHalfPt !== null) {
            applySizeHalfPt(xmlDoc, rPr, tableFontSizeHalfPt);
          }
        });
      }
    });

    if (tableNoVertical || tableFontSizePt !== null) {
      appliedFixes.push(
        `Tablo Formatı: ${tables.length} adet tablo ${
          tableNoVertical ? 'dikey çizgisiz' : ''
        } ${tableFontSizePt ? `${tableFontSizePt} pt puntoya` : ''} uyarlandı.`
      );
    }
  }

  // 5. ================= FOOTNOTES =================
  const fnFile = zip.file('word/footnotes.xml') || zip.file(/^word\/footnotes\.xml$/i)[0];
  const footnotesXmlStr = await fnFile?.async('text');
  if (footnotesXmlStr && rules.typography?.footnotes) {
    const fnDoc = parser.parseFromString(footnotesXmlStr, 'text/xml');
    const fnRule = rules.typography.footnotes;
    const footnoteTargetSizePt = isValidValue(fnRule.size_pt?.exact) ? fnRule.size_pt.exact : null;
    const footnoteTargetSizeHalfPt = footnoteTargetSizePt !== null ? Math.round(footnoteTargetSizePt * 2) : null;
    const footnoteLineSpacing = isValidValue(fnRule.line_spacing_value?.exact) ? fnRule.line_spacing_value.exact : null;
    const footnoteLineTwips = footnoteLineSpacing !== null ? Math.round(footnoteLineSpacing * 240) : null;

    const fnParagraphs = Array.from(fnDoc.getElementsByTagName('w:p'));
    fnParagraphs.forEach((p) => {
      if (footnoteLineTwips !== null) {
        const pPr = getOrCreateChild(fnDoc, p, 'w:pPr');
        ensurePPrFirst(p, pPr);
        const spacing = getOrCreateChildInPPr(fnDoc, pPr, 'w:spacing');
        spacing.setAttribute('w:line', String(footnoteLineTwips));
        spacing.setAttribute('w:lineRule', 'auto');
      }

      if ((targetFont && shouldChangeFontFamily) || footnoteTargetSizeHalfPt !== null) {
        const runs = collectParagraphRuns(p);
        runs.forEach((r) => {
          if (isProtectedRun(r)) return;
          const rPr = getOrCreateChild(fnDoc, r, 'w:rPr');
          ensureRPrFirst(r, rPr);
          if (targetFont && shouldChangeFontFamily) {
            const rf = getOrCreateChild(fnDoc, rPr, 'w:rFonts');
            applyExplicitFont(rf, targetFont);
          }
          if (footnoteTargetSizeHalfPt !== null) {
            applySizeHalfPt(fnDoc, rPr, footnoteTargetSizeHalfPt);
          }
        });
      }
    });

    zip.file(fnFile?.name || 'word/footnotes.xml', serializer.serializeToString(fnDoc));
    if (footnoteTargetSizePt !== null || footnoteLineSpacing !== null) {
      appliedFixes.push(
        `Dipnot Formatı: Dipnotlar ${
          footnoteTargetSizePt ? `${footnoteTargetSizePt} pt` : ''
        } ${footnoteLineSpacing ? `${footnoteLineSpacing} satır aralığı` : ''} olarak düzenlendi.`
      );
    }
  }

  // 6. Generate the fixed DOCX Blob
  zip.file(docFile?.name || 'word/document.xml', serializer.serializeToString(xmlDoc));

  const fixedBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const baseName = originalFileName.replace(/\.docx$/i, '');
  const fixedFileName = `${baseName}_duzeltilmis.docx`;

  return {
    fixedBlob,
    appliedFixes,
    fixedFileName,
    originalFileName
  };
}
