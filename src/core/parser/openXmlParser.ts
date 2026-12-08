import { DocxZip } from './DocxZip';
import { SafeDOMParser } from './xmlParserShim';
import {
  DocumentAnalysisState,
  DetectedHeadingInfo,
  DetectedTableInfo,
  DetectedFigureInfo,
  DetectedFootnoteInfo,
  DetectedBlockQuoteInfo,
  DetectedPageNumberingInfo,
  FontSizePairDistributionItem,
  MarginsSnapshot,
  SectionSetupConsistencyInfo,
  SectionSetupDistribution,
  TypographyDistributionItem,
  TypographyDistributionSet,
  ValueCountItem,
} from '../../types/document';
import { TWIP_TO_MM, TWIP_TO_CM, twipsToLineMultiplier } from './units';
import { parseStylesXml, extractFontFromRFonts } from './styleResolver';
import { extractDocumentSections } from './sectionTokenizer';
import {
  classifyHeadingCase,
  collectVisibleParagraphRuns,
  detectHeadingLevel,
  getDirectChildElement,
  hasPrecedingPageBreak,
  isBlockQuoteParagraph,
  isProtectedRun,
} from './headingClassifier';

export { classifyHeadingCase };

export interface ExtractedDocxData {
  text: string;
  fileInfo: DocumentAnalysisState['fileInfo'];
}

function resolveLineSpacingMultiplier(
  lineVal: number,
  lineRule: string,
  effectiveFontSizePt: number
): number {
  if (lineRule === 'exact' || lineRule === 'atLeast') {
    const pt = effectiveFontSizePt > 0 ? effectiveFontSizePt : 12;
    const mult = Math.round((lineVal / (pt * 20)) * 100) / 100;
    return mult === 0 ? 1.0 : mult;
  }
  return twipsToLineMultiplier(lineVal);
}

function getDominant<T extends string | number>(
  map: Record<string, number>,
  fallback: T
): T {
  let bestKey: string = String(fallback);
  let maxWeight = -1;
  Object.entries(map).forEach(([k, weight]) => {
    if (weight > maxWeight) {
      maxWeight = weight;
      bestKey = k;
    }
  });
  if (typeof fallback === 'number') return Number(bestKey) as T;
  return bestKey as T;
}

function mapOpenXmlNumFmt(
  fmt: string | null | undefined
): 'roman_lowercase' | 'roman_uppercase' | 'arabic' | undefined {
  if (!fmt) return undefined;
  const clean = fmt.trim();
  if (clean === 'lowerRoman') return 'roman_lowercase';
  if (clean === 'upperRoman') return 'roman_uppercase';
  if (clean === 'decimal' || clean === 'arabic') return 'arabic';
  return undefined;
}

function parseMarginsFromSectPr(sectPr: Element | null | undefined): MarginsSnapshot {
  const margins: MarginsSnapshot = {
    top: 25.0,
    bottom: 25.0,
    left: 25.0,
    right: 25.0,
    header: 15.0,
    footer: 15.0,
    gutter: 0.0,
  };
  if (!sectPr) return margins;

  const pgMar = getDirectChildElement(sectPr, 'w:pgMar') || sectPr.getElementsByTagName('w:pgMar')[0];
  if (!pgMar) return margins;

  const leftTwips = parseInt(pgMar.getAttribute('w:left') || '1440', 10);
  const rightTwips = parseInt(pgMar.getAttribute('w:right') || '1440', 10);
  const topTwips = parseInt(pgMar.getAttribute('w:top') || '1440', 10);
  const bottomTwips = parseInt(pgMar.getAttribute('w:bottom') || '1440', 10);
  const headerTwips = parseInt(pgMar.getAttribute('w:header') || '720', 10);
  const footerTwips = parseInt(pgMar.getAttribute('w:footer') || '720', 10);
  const gutterTwips = parseInt(pgMar.getAttribute('w:gutter') || '0', 10);

  margins.left = Math.round(leftTwips * TWIP_TO_MM * 10) / 10;
  margins.right = Math.round(rightTwips * TWIP_TO_MM * 10) / 10;
  margins.top = Math.round(topTwips * TWIP_TO_MM * 10) / 10;
  margins.bottom = Math.round(bottomTwips * TWIP_TO_MM * 10) / 10;
  margins.header = Math.round(headerTwips * TWIP_TO_MM * 10) / 10;
  margins.footer = Math.round(footerTwips * TWIP_TO_MM * 10) / 10;
  margins.gutter = Math.round(gutterTwips * TWIP_TO_MM * 10) / 10;
  return margins;
}

function parsePaperSetupFromSectPr(sectPr: Element | null | undefined): {
  paperSize: string;
  orientation: 'portrait' | 'landscape';
} {
  let paperSize = 'A4';
  let orientation: 'portrait' | 'landscape' = 'portrait';
  if (!sectPr) return { paperSize, orientation };

  const pgSz = getDirectChildElement(sectPr, 'w:pgSz') || sectPr.getElementsByTagName('w:pgSz')[0];
  if (!pgSz) return { paperSize, orientation };

  const wTwips = parseInt(pgSz.getAttribute('w:w') || '11906', 10);
  const hTwips = parseInt(pgSz.getAttribute('w:h') || '16838', 10);
  const orientAttr = pgSz.getAttribute('w:orient');
  if (orientAttr === 'landscape' || wTwips > hTwips) {
    orientation = 'landscape';
  }
  const shortSide = Math.min(wTwips, hTwips);
  const longSide = Math.max(wTwips, hTwips);
  if (Math.abs(shortSide - 11906) <= 250 && Math.abs(longSide - 16838) <= 250) {
    paperSize = 'A4';
  } else if (Math.abs(shortSide - 12240) <= 250 && Math.abs(longSide - 15840) <= 250) {
    paperSize = 'Letter';
  } else if (Math.abs(shortSide - 8390) <= 250 && Math.abs(longSide - 11906) <= 250) {
    paperSize = 'A5';
  } else {
    const wMm = Math.round(shortSide * TWIP_TO_MM);
    const hMm = Math.round(longSide * TWIP_TO_MM);
    paperSize = `${wMm}x${hMm}mm`;
  }
  return { paperSize, orientation };
}

class DistributionTracker<T extends string | number> {
  private map = new Map<string, TypographyDistributionItem<T>>();

  add(value: T, paragraphAdded: boolean, charWeight: number, sampleText?: string): void {
    const key = String(value);
    const existing = this.map.get(key);
    if (existing) {
      if (paragraphAdded) existing.paragraphCount += 1;
      existing.charCount += charWeight;
    } else {
      const snippet = sampleText
        ? sampleText.length > 60
          ? `${sampleText.slice(0, 57)}...`
          : sampleText
        : undefined;
      this.map.set(key, {
        value,
        paragraphCount: paragraphAdded ? 1 : 0,
        charCount: charWeight,
        sampleText: snippet,
      });
    }
  }

  toArray(): TypographyDistributionItem<T>[] {
    return Array.from(this.map.values()).sort((a, b) => b.charCount - a.charCount);
  }

  toWeightRecord(): Record<string, number> {
    const rec: Record<string, number> = {};
    this.map.forEach((item, key) => {
      rec[key] = item.charCount > 0 ? item.charCount : item.paragraphCount;
    });
    return rec;
  }
}

class ValueCountTracker<T extends string | number> {
  private map = new Map<string, ValueCountItem<T>>();

  add(value: T, sampleText?: string, increment = 1): void {
    const key = String(value);
    const existing = this.map.get(key);
    if (existing) {
      existing.count += increment;
    } else {
      const snippet = sampleText
        ? sampleText.length > 60
          ? `${sampleText.slice(0, 57)}...`
          : sampleText
        : undefined;
      this.map.set(key, {
        value,
        count: increment,
        sampleText: snippet,
      });
    }
  }

  toArray(): ValueCountItem<T>[] {
    return Array.from(this.map.values()).sort((a, b) => b.count - a.count);
  }
}

class SectionSetupAccumulator {
  sectionCount = 0;
  paperSizes = new ValueCountTracker<string>();
  orientations = new ValueCountTracker<string>();
  top = new ValueCountTracker<number>();
  bottom = new ValueCountTracker<number>();
  left = new ValueCountTracker<number>();
  right = new ValueCountTracker<number>();
  header = new ValueCountTracker<number>();
  footer = new ValueCountTracker<number>();
  gutter = new ValueCountTracker<number>();

  addSection(
    paperSize: string,
    orientation: string,
    margins: MarginsSnapshot,
    sampleText: string
  ): void {
    this.sectionCount += 1;
    this.paperSizes.add(paperSize, sampleText);
    this.orientations.add(orientation, sampleText);
    this.top.add(margins.top, sampleText);
    this.bottom.add(margins.bottom, sampleText);
    this.left.add(margins.left, sampleText);
    this.right.add(margins.right, sampleText);
    this.header.add(margins.header ?? 15.0, sampleText);
    this.footer.add(margins.footer ?? 15.0, sampleText);
    this.gutter.add(margins.gutter ?? 0.0, sampleText);
  }

  toDistribution(): SectionSetupDistribution {
    return {
      sectionCount: this.sectionCount,
      paperSizes: this.paperSizes.toArray(),
      orientations: this.orientations.toArray(),
      marginsMm: {
        top: this.top.toArray(),
        bottom: this.bottom.toArray(),
        left: this.left.toArray(),
        right: this.right.toArray(),
        header: this.header.toArray(),
        footer: this.footer.toArray(),
        gutter: this.gutter.toArray(),
      },
    };
  }
}

class FontSizePairTracker {
  private map = new Map<string, FontSizePairDistributionItem>();

  add(
    fontFamily: string,
    sizePt: number,
    paragraphAdded: boolean,
    charWeight: number,
    sampleText?: string
  ): void {
    const normalizedKey = `${fontFamily.trim().toLowerCase()}|${sizePt}`;
    const existing = this.map.get(normalizedKey);
    if (existing) {
      if (paragraphAdded) existing.paragraphCount += 1;
      existing.charCount += charWeight;
    } else {
      const snippet = sampleText
        ? sampleText.length > 60
          ? `${sampleText.slice(0, 57)}...`
          : sampleText
        : undefined;
      this.map.set(normalizedKey, {
        key: normalizedKey,
        fontFamily,
        sizePt,
        paragraphCount: paragraphAdded ? 1 : 0,
        charCount: charWeight,
        sampleText: snippet,
      });
    }
  }

  toArray(): FontSizePairDistributionItem[] {
    return Array.from(this.map.values()).sort((a, b) => b.charCount - a.charCount);
  }
}

class BodySetAccumulator {
  bodyParagraphCount = 0;
  fonts = new DistributionTracker<string>();
  sizes = new DistributionTracker<number>();
  fontSizePairs = new FontSizePairTracker();
  lineSpacings = new DistributionTracker<number>();
  spaceBefores = new DistributionTracker<number>();
  spaceAfters = new DistributionTracker<number>();
  firstLineIndents = new DistributionTracker<number>();
  alignments = new DistributionTracker<string>();

  toDistributionSet(): TypographyDistributionSet {
    return {
      bodyParagraphCount: this.bodyParagraphCount,
      fontFamilies: this.fonts.toArray(),
      fontSizesPt: this.sizes.toArray(),
      fontSizePairs: this.fontSizePairs.toArray(),
      lineSpacings: this.lineSpacings.toArray(),
      spaceBeforePts: this.spaceBefores.toArray(),
      spaceAfterPts: this.spaceAfters.toArray(),
      firstLineIndentsCm: this.firstLineIndents.toArray(),
      alignments: this.alignments.toArray(),
    };
  }
}

/**
 * Inspects a header/footer XML string to determine whether it contains a PAGE field
 * and what horizontal alignment ('left' | 'center' | 'right') that field uses.
 */
function inspectHeaderFooterPageField(
  xmlStr: string | undefined,
  parser: DOMParser
): { hasPageField: boolean; align?: 'left' | 'center' | 'right' } {
  if (!xmlStr) return { hasPageField: false };

  const doc = parser.parseFromString(xmlStr, 'text/xml');
  const paragraphs = Array.from(doc.getElementsByTagName('w:p')) as Element[];

  for (const p of paragraphs) {
    let hasPageField = false;
    let tabCountBeforePage = 0;
    let ptabAlign: 'left' | 'center' | 'right' | undefined;

    const fldSimples = Array.from(p.getElementsByTagName('w:fldSimple')) as Element[];
    for (const fs of fldSimples) {
      const instr = fs.getAttribute('w:instr') || '';
      if (/\bPAGE\b/i.test(instr)) {
        hasPageField = true;
        break;
      }
    }

    if (!hasPageField && p.getElementsByTagName('w:pgNum').length > 0) {
      hasPageField = true;
    }

    if (!hasPageField) {
      // Walk runs in order to count tabs before PAGE instrText
      const runs = collectVisibleParagraphRuns(p);
      for (const r of runs) {
        const instrNodes = Array.from(r.getElementsByTagName('w:instrText'));
        const isPageInstr = instrNodes.some((n) => /\bPAGE\b/i.test(n.textContent || ''));
        if (isPageInstr) {
          hasPageField = true;
          break;
        }
        tabCountBeforePage += r.getElementsByTagName('w:tab').length;
        const ptabs = r.getElementsByTagName('w:ptab');
        for (let i = 0; i < ptabs.length; i++) {
          const al = ptabs[i].getAttribute('w:alignment');
          if (al === 'center' || al === 'right' || al === 'left') {
            ptabAlign = al;
          }
        }
      }
    }

    if (hasPageField) {
      const pPr = getDirectChildElement(p, 'w:pPr');
      const jc = getDirectChildElement(pPr, 'w:jc')?.getAttribute('w:val');
      if (jc === 'right' || jc === 'end') return { hasPageField: true, align: 'right' };
      if (jc === 'center') return { hasPageField: true, align: 'center' };
      if (jc === 'left' || jc === 'start') {
        if (ptabAlign) return { hasPageField: true, align: ptabAlign };
        if (tabCountBeforePage >= 2) return { hasPageField: true, align: 'right' };
        if (tabCountBeforePage === 1) return { hasPageField: true, align: 'center' };
        return { hasPageField: true, align: 'left' };
      }

      if (ptabAlign) return { hasPageField: true, align: ptabAlign };
      if (tabCountBeforePage >= 2) return { hasPageField: true, align: 'right' };
      if (tabCountBeforePage === 1) return { hasPageField: true, align: 'center' };
      return { hasPageField: true, align: 'left' };
    }
  }

  return { hasPageField: false };
}

export async function parseDocxFile(
  fileOrBlob: Blob | File | ArrayBuffer | Uint8Array
): Promise<ExtractedDocxData> {
  const data =
    typeof (fileOrBlob as any)?.arrayBuffer === 'function'
      ? await (fileOrBlob as any).arrayBuffer()
      : fileOrBlob;
  const zip = await DocxZip.loadAsync(data);
  const parser = new SafeDOMParser();

  // 1. Read word/theme/theme1.xml and word/styles.xml
  const themeXmlStr =
    (await zip.file('word/theme/theme1.xml')?.async('text')) ||
    (await zip.file(/^word\/theme\/theme\d*\.xml$/i)[0]?.async('text'));
  const stylesXmlStr =
    (await zip.file('word/styles.xml')?.async('text')) ||
    (await zip.file(/^word\/styles\.xml$/i)[0]?.async('text'));

  const { resolveStyleProperties, defaults } = parseStylesXml(stylesXmlStr, themeXmlStr);
  const {
    defaultFont: docDefaultFont,
    defaultFontSizePt: docDefaultFontSizePt,
    themeFonts,
  } = defaults;

  // 1b. Read word/_rels/document.xml.rels to accurately resolve headers & footers
  const relMap: Record<string, { type: string; target: string }> = {};
  const docRelsStr = await zip.file('word/_rels/document.xml.rels')?.async('text');
  if (docRelsStr) {
    const relsDoc = parser.parseFromString(docRelsStr, 'text/xml');
    const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
    relNodes.forEach((rel) => {
      const id = rel.getAttribute('Id') || '';
      const type = rel.getAttribute('Type') || '';
      const rawTarget = rel.getAttribute('Target') || '';
      if (!id || !rawTarget) return;
      const normalizedTarget = rawTarget.startsWith('/')
        ? rawTarget.slice(1)
        : rawTarget.startsWith('word/')
        ? rawTarget
        : `word/${rawTarget}`;
      relMap[id] = { type, target: normalizedTarget };
    });
  }

  // 2. Read word/document.xml
  const docFile =
    zip.file('word/document.xml') || zip.file(/^word\/document\.xml$/i)[0];
  const docXmlStr = await docFile?.async('text');
  if (!docXmlStr) {
    throw new Error('Geçerli bir Word belgesi (word/document.xml) bulunamadı.');
  }
  const xmlDoc = parser.parseFromString(docXmlStr, 'text/xml');

  const bodyEl = xmlDoc.getElementsByTagName('w:body')[0];
  const bodyChildren = bodyEl
    ? (Array.from(bodyEl.childNodes).filter((n) => n.nodeType === 1) as Element[])
    : [];

  // Map every <w:p> element to its section index and determine cover/first-page break boundary
  const sectPrNodes = Array.from(xmlDoc.getElementsByTagName('w:sectPr'));
  const sectionCharWeights: number[] = new Array(Math.max(1, sectPrNodes.length)).fill(0);

  const paragraphNodes = Array.from(xmlDoc.getElementsByTagName('w:p'));
  const paragraphSectionIdx = new Map<Element, number>();

  // Identify direct body paragraphs for cover/first-page boundary
  const directBodyParagraphs: Element[] = [];
  let runningSectIdx = 0;
  for (const child of bodyChildren) {
    const local = child.localName || (child.nodeName.includes(':') ? child.nodeName.split(':')[1] : child.nodeName);
    if (local === 'p') {
      directBodyParagraphs.push(child);
      paragraphSectionIdx.set(child, runningSectIdx);

      const pPr = getDirectChildElement(child, 'w:pPr');
      const runs = collectVisibleParagraphRuns(child);
      let len = 0;
      runs.forEach((r) => {
        const ts = r.getElementsByTagName('w:t');
        for (let t = 0; t < ts.length; t++) len += (ts[t].textContent || '').trim().length;
      });
      if (sectionCharWeights[runningSectIdx] !== undefined) {
        sectionCharWeights[runningSectIdx] += len;
      }

      if (pPr && getDirectChildElement(pPr, 'w:sectPr')) {
        runningSectIdx = Math.min(runningSectIdx + 1, Math.max(0, sectPrNodes.length - 1));
      }
    } else if (local === 'tbl') {
      const tblPs = Array.from(child.getElementsByTagName('w:p'));
      tblPs.forEach((tp) => paragraphSectionIdx.set(tp, runningSectIdx));
    }
  }

  // Pick main body section (largest non-empty character weight; fallback to last section)
  let mainSectionIdx = Math.max(0, sectPrNodes.length - 1);
  if (sectPrNodes.length > 1) {
    let bestWeight = -1;
    sectionCharWeights.forEach((w, sIdx) => {
      // Tie-breaker prefers later section (skipping section 0 cover)
      if (w >= bestWeight && w > 0) {
        bestWeight = w;
        mainSectionIdx = sIdx;
      }
    });
  }

  const mainSectPr = sectPrNodes[mainSectionIdx] || null;
  const firstSectPr = sectPrNodes[0] || null;
  const margins = parseMarginsFromSectPr(mainSectPr);
  const firstPageMarginsMm =
    sectPrNodes.length > 1 ? parseMarginsFromSectPr(firstSectPr) : undefined;
  const { paperSize: detectedPaperSize, orientation: detectedOrientation } =
    parsePaperSetupFromSectPr(mainSectPr);

  // Track page setup & margins distribution across every document section
  const allSectionsAcc = new SectionSetupAccumulator();
  const excludingFirstSectionAcc = new SectionSetupAccumulator();
  sectPrNodes.forEach((sectPr, sIdx) => {
    const sample = `Bölüm ${sIdx + 1}`;
    const sectMargins = parseMarginsFromSectPr(sectPr);
    const sectPaper = parsePaperSetupFromSectPr(sectPr);
    allSectionsAcc.addSection(sectPaper.paperSize, sectPaper.orientation, sectMargins, sample);
    if (sectPrNodes.length > 1 && sIdx > 0) {
      excludingFirstSectionAcc.addSection(
        sectPaper.paperSize,
        sectPaper.orientation,
        sectMargins,
        sample
      );
    }
  });
  const sectionSetupConsistency: SectionSetupConsistencyInfo = {
    allSections: allSectionsAcc.toDistribution(),
    excludingFirstSection:
      sectPrNodes.length > 1 ? excludingFirstSectionAcc.toDistribution() : undefined,
  };

  // Detect cover / distinct first-page boundary on directBodyParagraphs
  let firstPageEndIdx = -1;
  let explicitBreakCount = 0;
  for (let i = 0; i < Math.min(directBodyParagraphs.length, 45); i++) {
    const p = directBodyParagraphs[i];
    const pPr = getDirectChildElement(p, 'w:pPr');
    const hasSectPr = pPr ? getDirectChildElement(pPr, 'w:sectPr') !== null : false;
    const brs = p.getElementsByTagName('w:br');
    let hasPageBr = false;
    for (let b = 0; b < brs.length; b++) {
      if (brs[b].getAttribute('w:type') === 'page') {
        hasPageBr = true;
        break;
      }
    }
    const hasLastRendered = p.getElementsByTagName('w:lastRenderedPageBreak').length > 0;

    if (hasSectPr || hasPageBr) {
      firstPageEndIdx = i + 1;
      explicitBreakCount++;
      break;
    }
    if (hasLastRendered && firstPageEndIdx === -1) {
      // Only treat soft page break as cover boundary if preceding paragraphs are cover-like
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
        firstPageEndIdx = i + 1;
      }
      break;
    }
  }
  const hasDistinctFirstPage =
    firstPageEndIdx > 0 && firstPageEndIdx < directBodyParagraphs.length;

  const directIndexMap = new Map<Element, number>();
  directBodyParagraphs.forEach((p, i) => directIndexMap.set(p, i));

  // Extract structured paragraph objects with formatting & text
  interface ParagraphData {
    text: string;
    style: string;
    fontFamily: string;
    fontSizePt: number;
    bold: boolean;
    italic: boolean;
    alignment: string;
    firstLineCm: number;
    leftIndentCm: number;
    spaceBeforePt: number;
    spaceAfterPt: number;
    lineSpacingMultiplier: number;
    hangingCm: number;
    hasPageBreak: boolean;
    isInsideTable: boolean;
    hasDrawing: boolean;
  }

  const structuredParagraphs: ParagraphData[] = [];
  const paragraphTexts: string[] = [];

  const allBodyAcc = new BodySetAccumulator();
  const afterFirstPageAcc = new BodySetAccumulator();

  const detectedHeadings: DetectedHeadingInfo[] = [];

  let blockQuoteCount = 0;
  const blockQuoteSizeWeights: Record<number, number> = {};
  const blockQuoteLineSpacingWeights: Record<number, number> = {};
  const blockQuoteLeftIndentWeights: Record<number, number> = {};
  let blockQuoteItalicWeight = 0;
  let blockQuoteNonItalicWeight = 0;
  const bqSizeDist = new ValueCountTracker<number>();
  const bqSpacingDist = new ValueCountTracker<number>();
  const bqIndentDist = new ValueCountTracker<number>();

  const tableFontCharCount: Record<string, number> = {};
  const tableSizeCharCount: Record<number, number> = {};
  const tableCaptionSizeCharCount: Record<number, number> = {};
  const figureCaptionSizeCharCount: Record<number, number> = {};
  const tableDistinctSizes = new Map<Element, Map<number, string>>();
  const tableCaptionSizeDist = new ValueCountTracker<number>();
  const figureCaptionSizeDist = new ValueCountTracker<number>();

  const tableCaptionRegex = /^(Tablo|Çizelge|Table)\s*\d+/i;
  const figureCaptionRegex = /^(Şekil|Sekil|Figure|Resim|Grafik)\s*\d+/i;

  paragraphNodes.forEach((p, idx) => {
    let parent: Node | null = p.parentNode;
    let enclosingTable: Element | null = null;
    while (parent) {
      if (parent.nodeName === 'w:tbl' || parent.nodeName === 'tbl') {
        enclosingTable = parent as Element;
        break;
      }
      parent = parent.parentNode;
    }
    const isInsideTable = enclosingTable !== null;

    const directIdx = directIndexMap.get(p);
    const isOnCoverFirstPage =
      hasDistinctFirstPage && directIdx !== undefined && directIdx < firstPageEndIdx;

    const pPr = getDirectChildElement(p, 'w:pPr');
    const runs = collectVisibleParagraphRuns(p);

    const hasDrawing =
      p.getElementsByTagName('w:drawing').length > 0 ||
      p.getElementsByTagName('w:pict').length > 0;

    let pText = '';
    runs.forEach((r) => {
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        pText += ts[t].textContent || '';
      }
    });
    pText = pText.trim();

    if (!pText && !hasDrawing) return;
    if (pText) {
      paragraphTexts.push(pText);
    }

    const pStyle =
      getDirectChildElement(pPr, 'w:pStyle')?.getAttribute('w:val') || 'Normal';
    const styleDefaults = resolveStyleProperties(pStyle);
    const styleNameLower = (styleDefaults.name || '').toLowerCase();
    const pStyleLower = pStyle.toLowerCase();

    const jcAttr = getDirectChildElement(pPr, 'w:jc')?.getAttribute('w:val');
    const jc = jcAttr || styleDefaults.alignment || 'left';

    const ind = getDirectChildElement(pPr, 'w:ind');
    const firstLineAttr = ind?.getAttribute('w:firstLine');
    const hangingAttr = ind?.getAttribute('w:hanging');
    const leftAttr = ind?.getAttribute('w:left') || ind?.getAttribute('w:start');

    const firstLineCm =
      firstLineAttr !== null && firstLineAttr !== undefined && firstLineAttr !== ''
        ? Math.round(parseInt(firstLineAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.firstLineCm;
    const hangingCm =
      hangingAttr !== null && hangingAttr !== undefined && hangingAttr !== ''
        ? Math.round(parseInt(hangingAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.hangingCm;
    const leftIndentCm =
      leftAttr !== null && leftAttr !== undefined && leftAttr !== ''
        ? Math.round(parseInt(leftAttr, 10) * TWIP_TO_CM * 100) / 100
        : styleDefaults.leftIndentCm;

    let beforePt = styleDefaults.spaceBeforePt;
    let afterPt = styleDefaults.spaceAfterPt;
    let lineSpacingMultiplier = styleDefaults.lineSpacingMultiplier;
    let explicitLineVal: number | undefined;
    let explicitLineRule = 'auto';

    const spacing = getDirectChildElement(pPr, 'w:spacing');
    if (spacing) {
      const beforeAttr = spacing.getAttribute('w:before');
      if (beforeAttr !== null && beforeAttr !== '') {
        const beforeTwips = parseInt(beforeAttr, 10);
        if (!isNaN(beforeTwips)) beforePt = Math.round((beforeTwips / 20) * 10) / 10;
      }

      const afterAttr = spacing.getAttribute('w:after');
      if (afterAttr !== null && afterAttr !== '') {
        const afterTwips = parseInt(afterAttr, 10);
        if (!isNaN(afterTwips)) afterPt = Math.round((afterTwips / 20) * 10) / 10;
      }

      const lineAttr = spacing.getAttribute('w:line');
      if (lineAttr !== null && lineAttr !== '') {
        const lineVal = parseInt(lineAttr, 10);
        const lineRule = spacing.getAttribute('w:lineRule') || 'auto';
        if (!isNaN(lineVal) && lineVal > 0) {
          explicitLineVal = lineVal;
          explicitLineRule = lineRule;
          if (lineRule !== 'exact' && lineRule !== 'atLeast') {
            lineSpacingMultiplier = twipsToLineMultiplier(lineVal);
          }
        }
      }
      if (explicitLineVal === undefined && lineSpacingMultiplier === 0) {
        lineSpacingMultiplier = 1.0;
      }
    }

    const isTableCaption =
      tableCaptionRegex.test(pText) ||
      (/tabloyaz/i.test(pStyleLower) && !figureCaptionRegex.test(pText));
    const isFigureCaption =
      figureCaptionRegex.test(pText) ||
      (/resimyaz/i.test(pStyleLower) && !tableCaptionRegex.test(pText));
    const isCaption =
      isTableCaption ||
      isFigureCaption ||
      /^(Tablo|Çizelge|Şekil|Sekil|Table|Figure|Resim|Grafik)\s*\d+[.:\s\-–]?/i.test(pText) ||
      /caption|resimyaz|tabloyaz/i.test(pStyleLower) ||
      /caption/i.test(styleNameLower);

    const isTocOrLeader =
      /toc|fihrist|tableofcontent|i[cç]indekiler/i.test(pStyleLower) ||
      /toc|table of contents/i.test(styleNameLower) ||
      /\.{3,}|\u2026{2,}/.test(pText) ||
      /\.{2,}\s*\d+$/.test(pText) ||
      /\t\d+$/.test(pText);

    const isInstructionOrSentence =
      (pText.startsWith('{') && pText.endsWith('}')) ||
      (pText.startsWith('[') && pText.endsWith(']')) ||
      (pText.endsWith('.') && pText.length > 45 && !/^\d+\.\s+[A-ZÇĞİÖŞÜ\s]+$/.test(pText));

    const outlineNode = getDirectChildElement(pPr, 'w:outlineLvl');
    const directOutlineVal = outlineNode
      ? parseInt(outlineNode.getAttribute('w:val') || '-1', 10)
      : -1;
    const outlineVal =
      directOutlineVal >= 0
        ? directOutlineVal
        : styleDefaults.outlineLvl !== undefined
        ? styleDefaults.outlineLvl
        : -1;

    const detectedLevel = detectHeadingLevel({
      pText,
      pStyle,
      styleName: styleDefaults.name,
      outlineLvl: outlineVal,
      isInsideTable,
      isTocOrLeader,
      isCaption,
      isInstructionOrSentence,
    });
    const isHeading = detectedLevel > 0;

    const isListParagraph =
      getDirectChildElement(pPr, 'w:numPr') !== null ||
      /list/i.test(`${pStyleLower} ${styleNameLower}`);

    const isBlockQuote = isBlockQuoteParagraph({
      pText,
      pStyle,
      styleName: styleDefaults.name,
      leftIndentCm,
      hangingCm,
      isInsideTable,
      isHeading,
      isListParagraph,
    });

    const endsWithSentenceStop = /\.\s*$/.test(pText) && pText.length > 85;
    const isShortSpecialAligned =
      (jc === 'center' || jc === 'right') &&
      pText.length < 80 &&
      !endsWithSentenceStop;

    const isTrackableBodyParagraph =
      Boolean(pText) &&
      !isInsideTable &&
      !isHeading &&
      !isTocOrLeader &&
      !isCaption &&
      !isBlockQuote &&
      !isShortSpecialAligned;

    // Paragraph-level run property defaults
    const pRPr = getDirectChildElement(pPr, 'w:rPr');
    const pRFonts = getDirectChildElement(pRPr, 'w:rFonts');
    const pFont = extractFontFromRFonts(pRFonts, themeFonts) || styleDefaults.fontFamily;

    const pSzNode = getDirectChildElement(pRPr, 'w:sz') || getDirectChildElement(pRPr, 'w:szCs');
    const parsedPSz = pSzNode ? parseInt(pSzNode.getAttribute('w:val') || '', 10) : NaN;
    const pSize = !isNaN(parsedPSz) && parsedPSz > 0 ? parsedPSz / 2 : styleDefaults.fontSizePt;

    const pBNode = getDirectChildElement(pRPr, 'w:b');
    const isPBold = pBNode
      ? pBNode.getAttribute('w:val') !== '0' && pBNode.getAttribute('w:val') !== 'false'
      : styleDefaults.bold;

    const pINode = getDirectChildElement(pPr ? pRPr : null, 'w:i');
    const isPItalic = pINode
      ? pINode.getAttribute('w:val') !== '0' && pINode.getAttribute('w:val') !== 'false'
      : styleDefaults.italic;

    let isHeadingBold = isPBold;
    let isHeadingItalic = isPItalic;
    const runSizeWeights: Record<number, number> = {};
    const runFontWeights: Record<string, number> = {};
    let boldCharWeight = 0;
    let nonBoldCharWeight = 0;
    let italicCharWeight = 0;
    let nonItalicCharWeight = 0;

    const seenFontsInPara = new Set<string>();
    const seenSizesInPara = new Set<number>();
    const seenFontSizePairsInPara = new Set<string>();
    const seenCaptionSizesInPara = new Set<number>();
    const seenBlockQuoteSizesInPara = new Set<number>();

    runs.forEach((r) => {
      let rText = '';
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        rText += ts[t].textContent || '';
      }
      const trimmedRun = rText.trim();
      const charWeight = trimmedRun.length;
      const protectedRun = isProtectedRun(r);

      const rPr = getDirectChildElement(r, 'w:rPr');
      let runFont = pFont;
      let runSize = pSize;
      let runBold = isPBold;
      let runItalic = isPItalic;

      if (rPr) {
        const rFonts = getDirectChildElement(rPr, 'w:rFonts');
        const fontName = extractFontFromRFonts(rFonts, themeFonts);
        if (fontName) runFont = fontName;

        const sz = getDirectChildElement(rPr, 'w:sz') || getDirectChildElement(rPr, 'w:szCs');
        if (sz) {
          const parsed = parseInt(sz.getAttribute('w:val') || '', 10);
          if (!isNaN(parsed) && parsed > 0) runSize = parsed / 2;
        }

        const b = getDirectChildElement(rPr, 'w:b');
        if (b) {
          runBold = b.getAttribute('w:val') !== '0' && b.getAttribute('w:val') !== 'false';
        }

        const i = getDirectChildElement(rPr, 'w:i');
        if (i) {
          runItalic = i.getAttribute('w:val') !== '0' && i.getAttribute('w:val') !== 'false';
        }
      }

      if (charWeight > 0) {
        runSizeWeights[runSize] = (runSizeWeights[runSize] || 0) + charWeight;
        runFontWeights[runFont] = (runFontWeights[runFont] || 0) + charWeight;
        if (!protectedRun) {
          if (runBold) boldCharWeight += charWeight;
          else nonBoldCharWeight += charWeight;
          if (runItalic) italicCharWeight += charWeight;
          else nonItalicCharWeight += charWeight;
        }

        if (isInsideTable && enclosingTable) {
          tableFontCharCount[runFont] = (tableFontCharCount[runFont] || 0) + charWeight;
          tableSizeCharCount[runSize] = (tableSizeCharCount[runSize] || 0) + charWeight;
          if (!protectedRun) {
            let tblSizes = tableDistinctSizes.get(enclosingTable);
            if (!tblSizes) {
              tblSizes = new Map<number, string>();
              tableDistinctSizes.set(enclosingTable, tblSizes);
            }
            if (!tblSizes.has(runSize)) {
              tblSizes.set(runSize, pText);
            }
          }
        } else if (isTableCaption) {
          tableCaptionSizeCharCount[runSize] =
            (tableCaptionSizeCharCount[runSize] || 0) + charWeight;
          if (!protectedRun) seenCaptionSizesInPara.add(runSize);
        } else if (isFigureCaption) {
          figureCaptionSizeCharCount[runSize] =
            (figureCaptionSizeCharCount[runSize] || 0) + charWeight;
          if (!protectedRun) seenCaptionSizesInPara.add(runSize);
        } else if (isBlockQuote) {
          if (!protectedRun) seenBlockQuoteSizesInPara.add(runSize);
        } else if (!isCaption && isTrackableBodyParagraph && !protectedRun) {
          const isNewFontForPara = !seenFontsInPara.has(runFont);
          seenFontsInPara.add(runFont);
          const isNewSizeForPara = !seenSizesInPara.has(runSize);
          seenSizesInPara.add(runSize);
          const pairKey = `${runFont.trim().toLowerCase()}|${runSize}`;
          const isNewPairForPara = !seenFontSizePairsInPara.has(pairKey);
          seenFontSizePairsInPara.add(pairKey);

          allBodyAcc.fonts.add(runFont, isNewFontForPara, charWeight, pText);
          allBodyAcc.sizes.add(runSize, isNewSizeForPara, charWeight, pText);
          allBodyAcc.fontSizePairs.add(runFont, runSize, isNewPairForPara, charWeight, pText);

          if (!isOnCoverFirstPage) {
            afterFirstPageAcc.fonts.add(runFont, isNewFontForPara, charWeight, pText);
            afterFirstPageAcc.sizes.add(runSize, isNewSizeForPara, charWeight, pText);
            afterFirstPageAcc.fontSizePairs.add(runFont, runSize, isNewPairForPara, charWeight, pText);
          }
        }
      }
    });

    if (boldCharWeight + nonBoldCharWeight > 0) {
      isHeadingBold = boldCharWeight >= nonBoldCharWeight;
    }
    if (italicCharWeight + nonItalicCharWeight > 0) {
      isHeadingItalic = italicCharWeight >= nonItalicCharWeight;
    }

    const dominantRunSizePt =
      Object.keys(runSizeWeights).length > 0
        ? getDominant<number>(runSizeWeights, pSize)
        : pSize;
    const dominantRunFont =
      Object.keys(runFontWeights).length > 0
        ? getDominant<string>(runFontWeights, pFont)
        : pFont;

    // Resolve exact/atLeast line spacing relative to the paragraph's effective font size
    if (explicitLineVal !== undefined) {
      const effectiveFontSizePt =
        dominantRunSizePt > 0
          ? dominantRunSizePt
          : pSize > 0
          ? pSize
          : docDefaultFontSizePt || 12;
      lineSpacingMultiplier = resolveLineSpacingMultiplier(
        explicitLineVal,
        explicitLineRule,
        effectiveFontSizePt
      );
      if (lineSpacingMultiplier === 0) lineSpacingMultiplier = 1.0;
    }

    if (isTrackableBodyParagraph) {
      const pWeight = Math.max(1, pText.length);
      const recordBodyPara = (acc: BodySetAccumulator) => {
        acc.bodyParagraphCount += 1;
        acc.alignments.add(jc, true, pWeight, pText);
        acc.lineSpacings.add(lineSpacingMultiplier, true, pWeight, pText);
        acc.spaceBefores.add(beforePt, true, pWeight, pText);
        acc.spaceAfters.add(afterPt, true, pWeight, pText);
        if (!isListParagraph && hangingCm === 0) {
          acc.firstLineIndents.add(firstLineCm, true, pWeight, pText);
        }
      };

      recordBodyPara(allBodyAcc);
      if (!isOnCoverFirstPage) {
        recordBodyPara(afterFirstPageAcc);
      }
    }

    const hasPageBreak = hasPrecedingPageBreak(
      paragraphNodes,
      idx,
      styleDefaults.pageBreakBefore
    );

    structuredParagraphs.push({
      text: pText,
      style: pStyle,
      fontFamily: dominantRunFont,
      fontSizePt: dominantRunSizePt,
      bold: isHeadingBold,
      italic: isHeadingItalic,
      alignment: jc,
      firstLineCm,
      leftIndentCm,
      spaceBeforePt: beforePt,
      spaceAfterPt: afterPt,
      lineSpacingMultiplier,
      hangingCm,
      hasPageBreak,
      isInsideTable,
      hasDrawing,
    });

    if (isHeading && pText && !isOnCoverFirstPage) {
      detectedHeadings.push({
        level: detectedLevel,
        text: pText,
        fontSizePt: dominantRunSizePt,
        bold: isHeadingBold,
        italic: isHeadingItalic,
        alignment:
          jc === 'center'
            ? 'center'
            : jc === 'both'
            ? 'justified'
            : jc === 'right'
            ? 'right'
            : 'left',
        caseType: classifyHeadingCase(pText),
        pageBreakBefore: hasPageBreak,
        spaceBeforePt: beforePt,
        spaceAfterPt: afterPt,
        indentCm: firstLineCm,
      });
    }

    if (!isInsideTable && pText) {
      if (isTableCaption) {
        if (seenCaptionSizesInPara.size > 0) {
          seenCaptionSizesInPara.forEach((sz) => tableCaptionSizeDist.add(sz, pText));
        } else {
          tableCaptionSizeDist.add(dominantRunSizePt, pText);
        }
      } else if (isFigureCaption) {
        if (seenCaptionSizesInPara.size > 0) {
          seenCaptionSizesInPara.forEach((sz) => figureCaptionSizeDist.add(sz, pText));
        } else {
          figureCaptionSizeDist.add(dominantRunSizePt, pText);
        }
      }
    }

    if (isBlockQuote) {
      const bqWeight = Math.max(1, pText.length);
      blockQuoteCount += 1;
      blockQuoteSizeWeights[dominantRunSizePt] =
        (blockQuoteSizeWeights[dominantRunSizePt] || 0) + bqWeight;
      blockQuoteLineSpacingWeights[lineSpacingMultiplier] =
        (blockQuoteLineSpacingWeights[lineSpacingMultiplier] || 0) + bqWeight;
      blockQuoteLeftIndentWeights[leftIndentCm] =
        (blockQuoteLeftIndentWeights[leftIndentCm] || 0) + bqWeight;
      if (isHeadingItalic) blockQuoteItalicWeight += bqWeight;
      else blockQuoteNonItalicWeight += bqWeight;

      if (seenBlockQuoteSizesInPara.size > 0) {
        seenBlockQuoteSizesInPara.forEach((sz) => bqSizeDist.add(sz, pText));
      } else {
        bqSizeDist.add(dominantRunSizePt, pText);
      }
      bqSpacingDist.add(lineSpacingMultiplier, pText);
      bqIndentDist.add(leftIndentCm, pText);
    }
  });

  const fullText = paragraphTexts.join('\n\n');

  // Choose primary body metrics source (excluding cover page if distinct)
  const primaryAcc =
    hasDistinctFirstPage && afterFirstPageAcc.bodyParagraphCount > 0
      ? afterFirstPageAcc
      : allBodyAcc;

  const detectedFontFamily = getDominant<string>(
    primaryAcc.fonts.toWeightRecord(),
    docDefaultFont || 'Times New Roman'
  );
  const detectedFontSizePt = getDominant<number>(
    primaryAcc.sizes.toWeightRecord(),
    docDefaultFontSizePt || 12.0
  );
  const detectedLineSpacing = getDominant<number>(
    primaryAcc.lineSpacings.toWeightRecord(),
    defaults.defaultLineSpacingMultiplier || 1.5
  );
  const detectedSpaceBeforePt = getDominant<number>(
    primaryAcc.spaceBefores.toWeightRecord(),
    defaults.defaultSpaceBeforePt || 0.0
  );
  const detectedSpaceAfterPt = getDominant<number>(
    primaryAcc.spaceAfters.toWeightRecord(),
    defaults.defaultSpaceAfterPt || 0.0
  );
  const detectedFirstLineIndentCm = getDominant<number>(
    primaryAcc.firstLineIndents.toWeightRecord(),
    defaults.defaultFirstLineCm || 0.0
  );
  const detectedAlignment = getDominant<string>(
    primaryAcc.alignments.toWeightRecord(),
    defaults.defaultAlignment || 'both'
  );

  const detectedTableFontSizePt =
    Object.keys(tableSizeCharCount).length > 0
      ? getDominant<number>(tableSizeCharCount, 10.0)
      : undefined;
  const detectedTableCaptionFontSizePt =
    Object.keys(tableCaptionSizeCharCount).length > 0
      ? getDominant<number>(tableCaptionSizeCharCount, detectedFontSizePt)
      : undefined;
  const detectedFigureCaptionFontSizePt =
    Object.keys(figureCaptionSizeCharCount).length > 0
      ? getDominant<number>(figureCaptionSizeCharCount, detectedFontSizePt)
      : undefined;

  // 4. Tables & Figures Caption Position Detection via DOM Adjacency
  const getElementText = (el: Element): string => {
    const ts = el.getElementsByTagName('w:t');
    let s = '';
    for (let i = 0; i < ts.length; i++) s += ts[i].textContent || '';
    return s.trim();
  };

  const isTableBodyEl = (el: Element): boolean =>
    el.nodeName === 'w:tbl' || el.localName === 'tbl';
  const isParaBodyEl = (el: Element): boolean =>
    el.nodeName === 'w:p' || el.localName === 'p';
  const isFigureBodyEl = (el: Element): boolean =>
    isParaBodyEl(el) &&
    (el.getElementsByTagName('w:drawing').length > 0 ||
      el.getElementsByTagName('w:pict').length > 0);

  const findNextNonEmptyBodyIndex = (fromIdx: number): number => {
    for (let k = fromIdx + 1; k < bodyChildren.length; k++) {
      const el = bodyChildren[k];
      if (isParaBodyEl(el) && !isFigureBodyEl(el) && !getElementText(el)) {
        continue;
      }
      return k;
    }
    return -1;
  };

  const elementHasAdjacentCaptionBelow = (
    elIdx: number,
    regex: RegExp
  ): boolean => {
    for (let next = elIdx + 1, checked = 0; next < bodyChildren.length && checked < 2; next++) {
      const pEl = bodyChildren[next];
      if (!isParaBodyEl(pEl)) break;
      const txt = getElementText(pEl);
      if (!txt) continue;
      checked++;
      if (regex.test(txt)) return true;
    }
    return false;
  };

  let tableCaptionAboveCount = 0;
  let tableCaptionBelowCount = 0;
  let tableCaptionMissingCount = 0;
  let figureCaptionAboveCount = 0;
  let figureCaptionBelowCount = 0;
  let figureCaptionMissingCount = 0;

  const claimedTableCaptions = new Set<Element>();
  const claimedFigureCaptions = new Set<Element>();

  for (let i = 0; i < bodyChildren.length; i++) {
    const child = bodyChildren[i];
    if (isTableBodyEl(child)) {
      let aboveEl: Element | null = null;
      for (let prev = i - 1, checked = 0; prev >= 0 && checked < 2; prev--) {
        const pEl = bodyChildren[prev];
        if (!isParaBodyEl(pEl)) break;
        const txt = getElementText(pEl);
        if (!txt) continue;
        checked++;
        if (!claimedTableCaptions.has(pEl) && tableCaptionRegex.test(txt)) {
          aboveEl = pEl;
          break;
        }
      }

      if (aboveEl) {
        tableCaptionAboveCount++;
        claimedTableCaptions.add(aboveEl);
      } else {
        let belowEl: Element | null = null;
        for (let next = i + 1, checked = 0; next < bodyChildren.length && checked < 2; next++) {
          const pEl = bodyChildren[next];
          if (!isParaBodyEl(pEl)) break;
          const txt = getElementText(pEl);
          if (!txt) continue;
          checked++;
          if (!claimedTableCaptions.has(pEl) && tableCaptionRegex.test(txt)) {
            // Guard: if this caption immediately precedes another table that has no below caption,
            // and either a non-empty paragraph separated it from us or above-captions/keepNext are used,
            // leave it for the following table instead of misattributing it below this table.
            const nextAfterCap = findNextNonEmptyBodyIndex(next);
            const precedesNextTable =
              nextAfterCap !== -1 && isTableBodyEl(bodyChildren[nextAfterCap]);
            const capPPr = getDirectChildElement(pEl, 'w:pPr');
            const hasKeepNext = getDirectChildElement(capPPr, 'w:keepNext') !== null;
            if (
              precedesNextTable &&
              !elementHasAdjacentCaptionBelow(nextAfterCap, tableCaptionRegex) &&
              (checked >= 2 || hasKeepNext || tableCaptionAboveCount > 0)
            ) {
              break;
            }
            belowEl = pEl;
            break;
          }
        }

        if (belowEl) {
          tableCaptionBelowCount++;
          claimedTableCaptions.add(belowEl);
        } else {
          tableCaptionMissingCount++;
        }
      }
    } else if (isFigureBodyEl(child)) {
      // If the figure paragraph itself bundles caption text (e.g. inline drawing + "Şekil 1. ..."), count as below
      const ownText = getElementText(child);
      if (ownText && figureCaptionRegex.test(ownText)) {
        figureCaptionBelowCount++;
        claimedFigureCaptions.add(child);
        continue;
      }

      let aboveEl: Element | null = null;
      for (let prev = i - 1, checked = 0; prev >= 0 && checked < 2; prev--) {
        const pEl = bodyChildren[prev];
        if (!isParaBodyEl(pEl) || isFigureBodyEl(pEl)) break;
        const txt = getElementText(pEl);
        if (!txt) continue;
        checked++;
        if (!claimedFigureCaptions.has(pEl) && figureCaptionRegex.test(txt)) {
          aboveEl = pEl;
          break;
        }
      }

      if (aboveEl) {
        figureCaptionAboveCount++;
        claimedFigureCaptions.add(aboveEl);
      } else {
        let belowEl: Element | null = null;
        for (let next = i + 1, checked = 0; next < bodyChildren.length && checked < 2; next++) {
          const pEl = bodyChildren[next];
          if (!isParaBodyEl(pEl) || isFigureBodyEl(pEl)) break;
          const txt = getElementText(pEl);
          if (!txt) continue;
          checked++;
          if (!claimedFigureCaptions.has(pEl) && figureCaptionRegex.test(txt)) {
            const nextAfterCap = findNextNonEmptyBodyIndex(next);
            const precedesNextFigure =
              nextAfterCap !== -1 && isFigureBodyEl(bodyChildren[nextAfterCap]);
            const capPPr = getDirectChildElement(pEl, 'w:pPr');
            const hasKeepNext = getDirectChildElement(capPPr, 'w:keepNext') !== null;
            if (
              precedesNextFigure &&
              !elementHasAdjacentCaptionBelow(nextAfterCap, figureCaptionRegex) &&
              (checked >= 2 || hasKeepNext || figureCaptionAboveCount > 0)
            ) {
              break;
            }
            belowEl = pEl;
            break;
          }
        }

        if (belowEl) {
          figureCaptionBelowCount++;
          claimedFigureCaptions.add(belowEl);
        } else {
          figureCaptionMissingCount++;
        }
      }
    }
  }

  // Table Vertical Borders & Per-Table Font Size Distribution across EVERY <w:tbl>
  const tables = xmlDoc.getElementsByTagName('w:tbl');
  let withVerticalBordersCount = 0;
  let withoutVerticalBordersCount = 0;
  const tableFontSizeDist = new ValueCountTracker<number>();

  if (tables.length > 0) {
    const isActiveBorder = (el: Element | undefined | null) => {
      const val = el?.getAttribute('w:val');
      return Boolean(val && val !== 'none' && val !== 'nil');
    };

    for (let t = 0; t < tables.length; t++) {
      const tbl = tables[t];
      let tblHasVertical = false;
      const tblPr = getDirectChildElement(tbl, 'w:tblPr');
      const borders =
        getDirectChildElement(tblPr, 'w:tblBorders') || tbl.getElementsByTagName('w:tblBorders')[0];
      if (borders) {
        const insideV = getDirectChildElement(borders, 'w:insideV');
        const leftB = getDirectChildElement(borders, 'w:left');
        const rightB = getDirectChildElement(borders, 'w:right');
        if (isActiveBorder(insideV) || isActiveBorder(leftB) || isActiveBorder(rightB)) {
          tblHasVertical = true;
        }
      }

      if (!tblHasVertical) {
        const tcBorders = Array.from(tbl.getElementsByTagName('w:tcBorders'));
        for (const tcB of tcBorders) {
          if (
            isActiveBorder(getDirectChildElement(tcB, 'w:left')) ||
            isActiveBorder(getDirectChildElement(tcB, 'w:right')) ||
            isActiveBorder(getDirectChildElement(tcB, 'w:insideV'))
          ) {
            tblHasVertical = true;
            break;
          }
        }
      }

      if (tblHasVertical) withVerticalBordersCount++;
      else withoutVerticalBordersCount++;

      const distinctSizes = tableDistinctSizes.get(tbl);
      if (distinctSizes) {
        distinctSizes.forEach((sample, sz) => {
          tableFontSizeDist.add(sz, sample || `Tablo ${t + 1}`);
        });
      }
    }
  }
  const hasVerticalBorders = withVerticalBordersCount > 0;

  const detectedTableCaptionPos: DetectedTableInfo['captionPosition'] =
    tableCaptionAboveCount > 0 || tableCaptionBelowCount > 0
      ? tableCaptionAboveCount >= tableCaptionBelowCount
        ? 'above'
        : 'below'
      : undefined;

  const detectedTables: DetectedTableInfo = {
    count: tables.length,
    hasVerticalBorders,
    withVerticalBordersCount,
    withoutVerticalBordersCount,
    captionPosition: detectedTableCaptionPos,
    captionCount: tableCaptionAboveCount + tableCaptionBelowCount,
    captionPositionCounts: {
      above: tableCaptionAboveCount,
      below: tableCaptionBelowCount,
      missing: tableCaptionMissingCount,
    },
    captionFontSizePt: detectedTableCaptionFontSizePt,
    captionSizeDistribution: tableCaptionSizeDist.toArray(),
    fontSizePt: detectedTableFontSizePt,
    fontSizeDistribution: tableFontSizeDist.toArray(),
    hasSources: /Kaynak\s*:/i.test(fullText),
  };

  // 5. Figures Detection
  const drawings = xmlDoc.getElementsByTagName('w:drawing');
  const picts = xmlDoc.getElementsByTagName('w:pict');
  const figureCount = drawings.length + picts.length;
  const detectedFigureCaptionPos: DetectedFigureInfo['captionPosition'] =
    figureCaptionAboveCount > 0 || figureCaptionBelowCount > 0
      ? figureCaptionBelowCount >= figureCaptionAboveCount
        ? 'below'
        : 'above'
      : undefined;

  const detectedFigures: DetectedFigureInfo = {
    count: figureCount,
    captionPosition: detectedFigureCaptionPos,
    captionCount: figureCaptionAboveCount + figureCaptionBelowCount,
    captionPositionCounts: {
      above: figureCaptionAboveCount,
      below: figureCaptionBelowCount,
      missing: figureCaptionMissingCount,
    },
    captionFontSizePt: detectedFigureCaptionFontSizePt,
    captionSizeDistribution: figureCaptionSizeDist.toArray(),
    fontSizePt: detectedTableFontSizePt,
    hasSources: /Kaynak\s*:/i.test(fullText),
  };

  // 6. Footnotes Detection (word/footnotes.xml)
  let footnoteCount = 0;
  let footnoteSizePt: number | undefined = undefined;
  let footnoteSpacing = 1.0;
  let footnoteFont = detectedFontFamily;
  const fnSizeDist = new ValueCountTracker<number>();
  const fnSpacingDist = new ValueCountTracker<number>();
  const fnFontDist = new ValueCountTracker<string>();

  const footnotesXmlStr = await zip.file('word/footnotes.xml')?.async('text');
  if (footnotesXmlStr) {
    const fnDoc = parser.parseFromString(footnotesXmlStr, 'text/xml');
    const fns = fnDoc.getElementsByTagName('w:footnote');
    const fnSizeCounts: Record<number, number> = {};
    const fnFontCounts: Record<string, number> = {};
    const fnSpacingCounts: Record<number, number> = {};

    for (let i = 0; i < fns.length; i++) {
      const fn = fns[i];
      const id = parseInt(fn.getAttribute('w:id') || '0', 10);
      const fnType = (fn.getAttribute('w:type') || '').toLowerCase();
      if (id > 0 && fnType !== 'separator' && fnType !== 'continuationseparator') {
        footnoteCount++;
        const fnParas = Array.from(fn.getElementsByTagName('w:p'));
        fnParas.forEach((p) => {
          const pPr = getDirectChildElement(p, 'w:pPr');
          const fnStyleId =
            getDirectChildElement(pPr, 'w:pStyle')?.getAttribute('w:val') || 'FootnoteText';
          const fnStyleDefaults = resolveStyleProperties(fnStyleId);

          const sp = getDirectChildElement(pPr, 'w:spacing');
          const pRPr = getDirectChildElement(pPr, 'w:rPr');
          let pSz: number | undefined = fnStyleDefaults.fontSizePt;
          const pSzNode =
            getDirectChildElement(pRPr, 'w:sz') || getDirectChildElement(pRPr, 'w:szCs');
          if (pSzNode) {
            const parsed = parseInt(pSzNode.getAttribute('w:val') || '', 10);
            if (!isNaN(parsed) && parsed > 0) pSz = parsed / 2;
          }
          const pFont =
            extractFontFromRFonts(getDirectChildElement(pRPr, 'w:rFonts'), themeFonts) ||
            fnStyleDefaults.fontFamily;

          const paraFnSizeCounts: Record<number, number> = {};
          const seenFnSizesInPara = new Set<number>();
          const seenFnFontsInPara = new Set<string>();
          let fnParaText = '';

          const fnRuns = collectVisibleParagraphRuns(p);
          fnRuns.forEach((r) => {
            let text = '';
            const ts = r.getElementsByTagName('w:t');
            for (let t = 0; t < ts.length; t++) text += ts[t].textContent || '';
            const trimmed = text.trim();
            const len = trimmed.length;
            if (len === 0) return;

            fnParaText += text;
            const protectedRun = isProtectedRun(r);

            const rPr = getDirectChildElement(r, 'w:rPr');
            let rSz = pSz;
            let rFont = pFont;
            if (rPr) {
              const sz = getDirectChildElement(rPr, 'w:sz') || getDirectChildElement(rPr, 'w:szCs');
              if (sz) {
                const pVal = parseInt(sz.getAttribute('w:val') || '', 10);
                if (!isNaN(pVal) && pVal > 0) {
                  rSz = pVal / 2;
                }
              }
              const rf = getDirectChildElement(rPr, 'w:rFonts');
              const fnName = extractFontFromRFonts(rf, themeFonts);
              if (fnName) {
                rFont = fnName;
                fnFontCounts[fnName] = (fnFontCounts[fnName] || 0) + len;
              }
            }

            if (rSz !== undefined) {
              fnSizeCounts[rSz] = (fnSizeCounts[rSz] || 0) + len;
              paraFnSizeCounts[rSz] = (paraFnSizeCounts[rSz] || 0) + len;
              if (!protectedRun) seenFnSizesInPara.add(rSz);
            }
            if (rFont && !protectedRun) {
              seenFnFontsInPara.add(rFont);
            }
          });

          const fnSample = fnParaText.trim() || `Dipnot ${footnoteCount}`;
          if (seenFnSizesInPara.size > 0) {
            seenFnSizesInPara.forEach((sz) => fnSizeDist.add(sz, fnSample));
          } else if (pSz !== undefined) {
            fnSizeDist.add(pSz, fnSample);
          }

          if (seenFnFontsInPara.size > 0) {
            seenFnFontsInPara.forEach((fontName) => fnFontDist.add(fontName, fnSample));
          } else if (pFont) {
            fnFontDist.add(pFont, fnSample);
          }

          if (sp && sp.getAttribute('w:line')) {
            const lineVal = parseInt(sp.getAttribute('w:line') || '240', 10);
            const lineRule = sp.getAttribute('w:lineRule') || 'auto';
            const effectiveFnPt =
              Object.keys(paraFnSizeCounts).length > 0
                ? getDominant<number>(paraFnSizeCounts, pSz || 10)
                : pSz || 10;
            const mult = resolveLineSpacingMultiplier(lineVal, lineRule, effectiveFnPt);
            if (mult > 0) {
              fnSpacingCounts[mult] = (fnSpacingCounts[mult] || 0) + 1;
              fnSpacingDist.add(mult, fnSample);
            }
          } else if (fnStyleDefaults.lineSpacingMultiplier) {
            const mult = fnStyleDefaults.lineSpacingMultiplier;
            fnSpacingCounts[mult] = (fnSpacingCounts[mult] || 0) + 1;
            fnSpacingDist.add(mult, fnSample);
          }
        });
      }
    }

    if (footnoteCount > 0) {
      if (Object.keys(fnSizeCounts).length > 0) {
        footnoteSizePt = getDominant<number>(fnSizeCounts, 10.0);
      } else {
        const fnStyle = resolveStyleProperties('FootnoteText');
        footnoteSizePt = fnStyle.fontSizePt || 10.0;
      }

      if (Object.keys(fnFontCounts).length > 0) {
        footnoteFont = getDominant<string>(fnFontCounts, detectedFontFamily);
      }
      if (Object.keys(fnSpacingCounts).length > 0) {
        footnoteSpacing = getDominant<number>(fnSpacingCounts, 1.0);
      }
    }
  }

  const detectedFootnotes: DetectedFootnoteInfo = {
    count: footnoteCount,
    fontSizePt: footnoteCount > 0 ? footnoteSizePt ?? 10.0 : undefined,
    lineSpacing: footnoteSpacing,
    fontFamily: footnoteFont,
    sizeDistribution: footnoteCount > 0 ? fnSizeDist.toArray() : undefined,
    lineSpacingDistribution: footnoteCount > 0 ? fnSpacingDist.toArray() : undefined,
    fontDistribution: footnoteCount > 0 ? fnFontDist.toArray() : undefined,
  };

  // 7. Page Numbering & Footers/Headers Detection (Relationship + PAGE Field + Tab/Alignment)
  let pageNumPosition: DetectedPageNumberingInfo['position'] = undefined;
  let hasFooterXml = false;

  const inspectRef = async (refEl: Element): Promise<{ hasPageField: boolean; align?: 'left' | 'center' | 'right' }> => {
    const rId = refEl.getAttribute('r:id') || refEl.getAttribute('id') || '';
    const rel = relMap[rId];
    if (!rel) return { hasPageField: false };
    const xmlStr = await zip.file(rel.target)?.async('text');
    return inspectHeaderFooterPageField(xmlStr, parser);
  };

  if (mainSectPr) {
    const footerRefs = Array.from(mainSectPr.getElementsByTagName('w:footerReference'));
    const defaultFooterRef =
      footerRefs.find((el) => (el.getAttribute('w:type') || 'default') === 'default') ||
      footerRefs[0];
    if (defaultFooterRef) {
      hasFooterXml = true;
      const res = await inspectRef(defaultFooterRef);
      if (res.hasPageField && res.align) {
        pageNumPosition = `bottom_${res.align}` as DetectedPageNumberingInfo['position'];
      }
    }

    if (!pageNumPosition) {
      const headerRefs = Array.from(mainSectPr.getElementsByTagName('w:headerReference'));
      const defaultHeaderRef =
        headerRefs.find((el) => (el.getAttribute('w:type') || 'default') === 'default') ||
        headerRefs[0];
      if (defaultHeaderRef) {
        const res = await inspectRef(defaultHeaderRef);
        if (res.hasPageField && res.align) {
          pageNumPosition = `top_${res.align}` as DetectedPageNumberingInfo['position'];
        }
      }
    }
  }

  // Fallback scan across all footer/header XML files ONLY when relMap did not resolve a PAGE field
  if (!pageNumPosition) {
    const footerFiles = zip.file(/^word\/footer\d*\.xml$/i);
    for (const fItem of footerFiles) {
      const fXml = await fItem.async('text');
      if (fXml) hasFooterXml = true;
      const res = inspectHeaderFooterPageField(fXml, parser);
      if (res.hasPageField && res.align) {
        pageNumPosition = `bottom_${res.align}` as DetectedPageNumberingInfo['position'];
        break;
      }
    }
  }
  if (!pageNumPosition) {
    const headerFiles = zip.file(/^word\/header\d*\.xml$/i);
    for (const hItem of headerFiles) {
      const hXml = await hItem.async('text');
      const res = inspectHeaderFooterPageField(hXml, parser);
      if (res.hasPageField && res.align) {
        pageNumPosition = `top_${res.align}` as DetectedPageNumberingInfo['position'];
        break;
      }
    }
  }

  // Extract section page numbering formats & first-page visibility
  let preliminaryStyle: DetectedPageNumberingInfo['preliminaryStyle'] = undefined;
  let mainBodyStyle: DetectedPageNumberingInfo['mainBodyStyle'] = undefined;
  let mainBodyStartNumber: number | undefined = undefined;
  let hasNumberOnFirstPage: boolean | undefined = undefined;

  sectPrNodes.forEach((sectPr, sIdx) => {
    const pgNumType = getDirectChildElement(sectPr, 'w:pgNumType');
    const rawFmt = pgNumType?.getAttribute('w:fmt');
    const fmt = pgNumType ? (mapOpenXmlNumFmt(rawFmt) ?? 'arabic') : undefined;
    const startAttr = pgNumType?.getAttribute('w:start');
    const startNum = startAttr ? parseInt(startAttr, 10) : undefined;

    if (fmt) {
      if (fmt === 'roman_lowercase' || fmt === 'roman_uppercase') {
        if (preliminaryStyle !== 'roman_lowercase') {
          preliminaryStyle = fmt;
        }
      } else if (fmt === 'arabic') {
        mainBodyStyle = 'arabic';
        if (startNum !== undefined && !isNaN(startNum)) {
          mainBodyStartNumber = startNum;
        }
      }
    } else if (sIdx === mainSectionIdx && pageNumPosition) {
      mainBodyStyle = 'arabic';
    }
  });

  if (firstSectPr && pageNumPosition) {
    const titlePg = getDirectChildElement(firstSectPr, 'w:titlePg');
    const titlePgVal = titlePg?.getAttribute('w:val');
    const isTitlePgActive = Boolean(titlePg && titlePgVal !== '0' && titlePgVal !== 'false');

    if (isTitlePgActive) {
      const firstFooterRef = Array.from(firstSectPr.getElementsByTagName('w:footerReference')).find(
        (el) => el.getAttribute('w:type') === 'first'
      );
      const firstHeaderRef = Array.from(firstSectPr.getElementsByTagName('w:headerReference')).find(
        (el) => el.getAttribute('w:type') === 'first'
      );
      const fCheck = firstFooterRef ? await inspectRef(firstFooterRef) : { hasPageField: false };
      const hCheck = firstHeaderRef ? await inspectRef(firstHeaderRef) : { hasPageField: false };
      hasNumberOnFirstPage = fCheck.hasPageField || hCheck.hasPageField;
    } else {
      hasNumberOnFirstPage = true;
    }
  }

  const resolvedPnStyle = (mainBodyStyle || preliminaryStyle) as
    | DetectedPageNumberingInfo['style']
    | undefined;

  const detectedPageNumbering: DetectedPageNumberingInfo = {
    position: pageNumPosition,
    style: resolvedPnStyle,
    preliminaryStyle,
    mainBodyStyle,
    mainBodyStartNumber,
    hasNumberOnFirstPage,
    distanceFromBottomMm: margins.footer,
    hasFooterXml,
  };

  // 8. Word Count Extraction
  const sectionData = extractDocumentSections(structuredParagraphs, fullText);

  const detectedBlockQuotes: DetectedBlockQuoteInfo = {
    count: blockQuoteCount,
    fontSizePt:
      blockQuoteCount > 0
        ? getDominant<number>(blockQuoteSizeWeights, detectedFontSizePt)
        : undefined,
    lineSpacing:
      blockQuoteCount > 0
        ? getDominant<number>(blockQuoteLineSpacingWeights, detectedLineSpacing)
        : undefined,
    leftIndentCm:
      blockQuoteCount > 0
        ? getDominant<number>(blockQuoteLeftIndentWeights, 1.0)
        : undefined,
    italic:
      blockQuoteCount > 0
        ? blockQuoteItalicWeight >= blockQuoteNonItalicWeight
        : undefined,
    sizeDistribution: blockQuoteCount > 0 ? bqSizeDist.toArray() : undefined,
    lineSpacingDistribution: blockQuoteCount > 0 ? bqSpacingDist.toArray() : undefined,
    leftIndentDistribution: blockQuoteCount > 0 ? bqIndentDist.toArray() : undefined,
  };

  return {
    text: fullText,
    fileInfo: {
      name: (fileOrBlob as File).name || 'document.docx',
      sizeKb: Math.round(
        ((fileOrBlob as any).size ?? (fileOrBlob as any).byteLength ?? 0) / 1024
      ),
      sectionCount: sectPrNodes.length,
      detectedFontFamily,
      detectedFontSizePt,
      detectedLineSpacing,
      detectedSpaceBeforePt,
      detectedSpaceAfterPt,
      detectedFirstLineIndentCm,
      detectedAlignment,
      detectedMarginsMm: margins,
      firstPageMarginsMm,
      detectedPaperSize,
      detectedOrientation,
      totalWordCount: sectionData.totalWordCount,
      headings: detectedHeadings,
      detectedHeadingsCount: detectedHeadings.length,
      tables: detectedTables,
      figures: detectedFigures,
      footnotes: detectedFootnotes,
      blockQuotes: detectedBlockQuotes,
      pageNumbering: detectedPageNumbering,
      typographyConsistency: {
        allBody: allBodyAcc.toDistributionSet(),
        excludingFirstPage: hasDistinctFirstPage
          ? afterFirstPageAcc.toDistributionSet()
          : undefined,
        hasDistinctFirstPage: hasDistinctFirstPage || explicitBreakCount > 0,
      },
      sectionSetupConsistency,
    },
  };
}
