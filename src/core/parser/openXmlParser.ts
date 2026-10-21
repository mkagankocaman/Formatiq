import { DocxZip } from './DocxZip';
import { SafeDOMParser } from './xmlParserShim';
import {
  ThesisAnalysisState,
  DetectedHeadingInfo,
  DetectedTableInfo,
  DetectedFigureInfo,
  DetectedFootnoteInfo,
  DetectedBlockQuoteInfo,
  DetectedBibliographyInfo,
  DetectedPageNumberingInfo,
} from '../../types/thesis';
import { TWIP_TO_MM, TWIP_TO_CM, twipsToLineMultiplier } from './units';
import { parseStylesXml, extractFontFromRFonts } from './styleResolver';
import { extractDocumentSections } from './sectionTokenizer';

export interface ExtractedDocxData {
  text: string;
  fileInfo: ThesisAnalysisState['fileInfo'];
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

/**
 * Finds the first direct child element of `parent` matching `tagName` (or local name).
 * Avoids descending into nested textboxes (<w:txbxContent>) or nested tables.
 */
function getDirectChild(parent: Element | undefined | null, tagName: string): Element | undefined {
  if (!parent || !parent.childNodes) return undefined;
  const localTarget = tagName.includes(':') ? tagName.split(':')[1] : tagName;
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i] as Element;
    if (
      child.nodeType === 1 &&
      (child.nodeName === tagName || child.localName === localTarget)
    ) {
      return child;
    }
  }
  return undefined;
}

/**
 * Returns direct child elements matching `tagName` (or local name).
 */
function getDirectChildren(parent: Element | undefined | null, tagName: string): Element[] {
  if (!parent || !parent.childNodes) return [];
  const localTarget = tagName.includes(':') ? tagName.split(':')[1] : tagName;
  const result: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i] as Element;
    if (
      child.nodeType === 1 &&
      (child.nodeName === tagName || child.localName === localTarget)
    ) {
      result.push(child);
    }
  }
  return result;
}

/**
 * Classifies heading capitalization after stripping leading chapter/section numbers
 * (e.g. "4.8.1. Metin Kısmının Numaralanması" -> "title_case").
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

  // Strip leading numbering/roman prefixes like "4.8.1.", "BÖLÜM I -", "1)"
  const stripped = trimmed
    .replace(/^(?:BÖLÜM\s+[IVXLCDM\d]+\s*[:.\-–—]?\s*|\d+(?:\.\d+)*\.?\s*|[IVXLCDM]+[.)]\s*)/iu, '')
    .trim();

  const targetText = stripped.length > 0 ? stripped : trimmed;
  const firstLetterMatch = targetText.match(/\p{L}/u);
  if (!firstLetterMatch) return 'mixed';

  const firstChar = firstLetterMatch[0];
  if (firstChar === firstChar.toLocaleUpperCase('tr-TR')) {
    return 'title_case';
  }

  return 'lowercase';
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

export async function parseDocxFile(
  fileOrBlob: Blob | File | ArrayBuffer | Uint8Array
): Promise<ExtractedDocxData> {
  const data =
    typeof (fileOrBlob as any)?.arrayBuffer === 'function'
      ? await (fileOrBlob as any).arrayBuffer()
      : fileOrBlob;
  const zip = await DocxZip.loadAsync(data);
  const parser = new SafeDOMParser();

  // 1. Read word/theme/theme1.xml and word/styles.xml to extract style map and document defaults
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

  // 2. Read word/document.xml
  const docFile =
    zip.file('word/document.xml') || zip.file(/^word\/document\.xml$/i)[0];
  const docXmlStr = await docFile?.async('text');
  if (!docXmlStr) {
    throw new Error('Geçerli bir Word belgesi (word/document.xml) bulunamadı.');
  }
  const xmlDoc = parser.parseFromString(docXmlStr, 'text/xml');

  // 3. Margins and Page Setup (<w:pgMar>, <w:pgSz>)
  const margins = {
    top: 25.0,
    bottom: 25.0,
    left: 25.0,
    right: 25.0,
    header: 15.0,
    footer: 15.0,
    gutter: 0.0,
  };
  const pgMarNodes = Array.from(xmlDoc.getElementsByTagName('w:pgMar'));
  // Use the last pgMar node (representing main body section in multi-section documents)
  const pgMar = pgMarNodes.length > 0 ? pgMarNodes[pgMarNodes.length - 1] : null;
  if (pgMar) {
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
  }

  // Detect Paper Size & Orientation from <w:pgSz>
  let detectedPaperSize = 'A4';
  let detectedOrientation: 'portrait' | 'landscape' = 'portrait';
  const pgSzNodes = Array.from(xmlDoc.getElementsByTagName('w:pgSz'));
  const pgSz = pgSzNodes.length > 0 ? pgSzNodes[pgSzNodes.length - 1] : null;
  if (pgSz) {
    const wTwips = parseInt(pgSz.getAttribute('w:w') || '11906', 10);
    const hTwips = parseInt(pgSz.getAttribute('w:h') || '16838', 10);
    const orientAttr = pgSz.getAttribute('w:orient');
    if (orientAttr === 'landscape' || wTwips > hTwips) {
      detectedOrientation = 'landscape';
    }
    const shortSide = Math.min(wTwips, hTwips);
    const longSide = Math.max(wTwips, hTwips);
    if (Math.abs(shortSide - 11906) <= 250 && Math.abs(longSide - 16838) <= 250) {
      detectedPaperSize = 'A4';
    } else if (Math.abs(shortSide - 12240) <= 250 && Math.abs(longSide - 15840) <= 250) {
      detectedPaperSize = 'Letter';
    } else {
      const wMm = Math.round(shortSide * TWIP_TO_MM);
      const hMm = Math.round(longSide * TWIP_TO_MM);
      detectedPaperSize = `${wMm}x${hMm}mm`;
    }
  }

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
  const paragraphNodes = Array.from(xmlDoc.getElementsByTagName('w:p'));

  const fontCharCount: Record<string, number> = {};
  const sizeCharCount: Record<number, number> = {};
  const lineSpacingCount: Record<number, number> = {};
  const spaceBeforeCount: Record<number, number> = {};
  const spaceAfterCount: Record<number, number> = {};
  const indentCount: Record<number, number> = {};
  const alignCount: Record<string, number> = {};

  const detectedHeadings: DetectedHeadingInfo[] = [];
  const detectedBlockQuotesList: DetectedBlockQuoteInfo[] = [];

  const tableFontCharCount: Record<string, number> = {};
  const tableSizeCharCount: Record<number, number> = {};
  const captionSizeCharCount: Record<number, number> = {};

  paragraphNodes.forEach((p, idx) => {
    // Check if this paragraph is inside a table (<w:tbl>) or textbox (<w:txbxContent>)
    let parent: Node | null = p.parentNode;
    let isInsideTable = false;
    while (parent) {
      if (parent.nodeName === 'w:tbl' || parent.nodeName === 'tbl') {
        isInsideTable = true;
        break;
      }
      parent = parent.parentNode;
    }

    const pPr = getDirectChild(p, 'w:pPr');
    // Gather runs directly inside p (or inside w:hyperlink / w:smartTag), avoiding nested textbox runs
    const runs = Array.from(p.getElementsByTagName('w:r')).filter((r) => {
      let rp: Node | null = r.parentNode;
      while (rp && rp !== p) {
        if (rp.nodeName === 'w:p' || rp.nodeName === 'w:txbxContent') return false;
        rp = rp.parentNode;
      }
      return rp === p;
    });

    const hasDrawing =
      p.getElementsByTagName('w:drawing').length > 0 ||
      p.getElementsByTagName('w:pict').length > 0;

    // Extract text from runs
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

    // Resolve Paragraph Style & full inherited properties
    const pStyle =
      getDirectChild(pPr, 'w:pStyle')?.getAttribute('w:val') || 'Normal';
    const styleDefaults = resolveStyleProperties(pStyle);
    const styleNameLower = (styleDefaults.name || '').toLowerCase();
    const pStyleLower = pStyle.toLowerCase();

    // Alignment (explicit w:jc overrides style inheritance)
    const jcAttr = getDirectChild(pPr, 'w:jc')?.getAttribute('w:val');
    const jc = jcAttr || styleDefaults.alignment || 'left';

    // Indentation (explicit w:ind overrides style inheritance)
    const ind = getDirectChild(pPr, 'w:ind');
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

    // Spacing (explicit w:spacing overrides style inheritance)
    let beforePt = styleDefaults.spaceBeforePt;
    let afterPt = styleDefaults.spaceAfterPt;
    let lineSpacingMultiplier = styleDefaults.lineSpacingMultiplier;

    const spacing = getDirectChild(pPr, 'w:spacing');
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
          lineSpacingMultiplier =
            lineRule === 'exact' || lineRule === 'atLeast'
              ? Math.round((lineVal / 240) * 100) / 100
              : twipsToLineMultiplier(lineVal);
        }
      }
      if (lineSpacingMultiplier === 0) lineSpacingMultiplier = 1.0;
    }

    // Check if Caption (Tablo X: ..., Şekil X: ...)
    const isCaption =
      /^(Tablo|Çizelge|Şekil|Sekil|Table|Figure|Resim|Grafik)\s*\d+[.:\s\-–]?/i.test(pText) ||
      /caption|resimyaz|tabloyaz/i.test(pStyleLower) ||
      /caption/i.test(styleNameLower);

    // Filter TOC / Fihrist dot leaders (e.g. "1. Giriş.................... 1")
    const isTocOrLeader =
      /toc|fihrist|tableofcontent|i[cç]indekiler/i.test(pStyleLower) ||
      /toc|table of contents/i.test(styleNameLower) ||
      /\.{3,}|\u2026{2,}/.test(pText) ||
      /\.{2,}\s*\d+$/.test(pText) ||
      /\t\d+$/.test(pText);

    // Filter guidance / descriptive notes and long body sentences
    const isInstructionOrSentence =
      (pText.startsWith('{') && pText.endsWith('}')) ||
      (pText.startsWith('[') && pText.endsWith(']')) ||
      (pText.endsWith('.') && pText.length > 45 && !/^\d+\.\s+[A-ZÇĞİÖŞÜ\s]+$/.test(pText));

    // Check if Heading (via direct outlineLvl, style outlineLvl, Turkish/English style ID or style name)
    const outlineNode = getDirectChild(pPr, 'w:outlineLvl');
    const directOutlineVal = outlineNode
      ? parseInt(outlineNode.getAttribute('w:val') || '-1', 10)
      : -1;
    const outlineVal =
      directOutlineVal >= 0
        ? directOutlineVal
        : styleDefaults.outlineLvl !== undefined
        ? styleDefaults.outlineLvl
        : -1;

    const combinedStyleKey = `${pStyleLower} ${styleNameLower}`;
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
      /^(BÖLÜM\s+[IVXLCDM\d]+|(?:BİRİNCİ|İKİNCİ|ÜÇÜNCÜ|DÖRDÜNCÜ|BEŞİNCİ|ALTINCI)\s*BÖLÜM|\d+\.\s+[A-ZÇĞİÖŞÜ\s]{3,}|GİRİŞ|SONUÇ|ÖZ|ÖNSÖZ|KAYNAKÇA|KAYNAKLAR|REFERENCES|BİBLİYOGRAFYA\s*\/\s*KAYNAKÇA|ÖZET|ABSTRACT|İÇİNDEKİLER|TABLOLAR LİSTESİ|ŞEKİLLER LİSTESİ|KISALTMALAR|EKLER|ÖZGEÇMİŞ)$/iu.test(
        pText
      );
    const isL4Text = /^(\d+\.\d+\.\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText);
    const isL3Text =
      !isL4Text && /^(\d+\.\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText);
    const isL2Text =
      !isL3Text &&
      !isL4Text &&
      /^(\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText);

    let detectedLevel = 0;
    if (pText && !isInsideTable && !isTocOrLeader && !isInstructionOrSentence && !isCaption) {
      if (outlineVal === 0) detectedLevel = 1;
      else if (outlineVal === 1) detectedLevel = 2;
      else if (outlineVal === 2) detectedLevel = 3;
      else if (outlineVal === 3) detectedLevel = 4;
      else if (isH4Style || (isL4Text && pText.length < 120 && !pText.endsWith('.')))
        detectedLevel = 4;
      else if (isH3Style || (isL3Text && pText.length < 120 && !pText.endsWith('.')))
        detectedLevel = 3;
      else if (isH2Style || (isL2Text && pText.length < 120 && !pText.endsWith('.')))
        detectedLevel = 2;
      else if (isH1Style || (isL1Text && pText.length < 90)) detectedLevel = 1;
    }

    const isHeading = detectedLevel > 0;

    // Accumulate body paragraph metrics only for non-table, non-heading, non-TOC, non-caption paragraphs
    if (pText && !isInsideTable && !isHeading && !isTocOrLeader && !isCaption) {
      alignCount[jc] = (alignCount[jc] || 0) + 1;
      spaceBeforeCount[beforePt] = (spaceBeforeCount[beforePt] || 0) + 1;
      spaceAfterCount[afterPt] = (spaceAfterCount[afterPt] || 0) + 1;
      lineSpacingCount[lineSpacingMultiplier] =
        (lineSpacingCount[lineSpacingMultiplier] || 0) + 1;
      if (firstLineCm >= 0 && hangingCm === 0) {
        indentCount[firstLineCm] = (indentCount[firstLineCm] || 0) + 1;
      }
    }

    // Paragraph-level run property defaults (from w:pPr/w:rPr or style inheritance)
    const pRPr = getDirectChild(pPr, 'w:rPr');
    const pRFonts = getDirectChild(pRPr, 'w:rFonts');
    const pFont = extractFontFromRFonts(pRFonts, themeFonts) || styleDefaults.fontFamily;

    const pSzNode = getDirectChild(pRPr, 'w:sz') || getDirectChild(pRPr, 'w:szCs');
    const pSize = pSzNode
      ? parseInt(pSzNode.getAttribute('w:val') || '', 10) / 2
      : styleDefaults.fontSizePt;

    const pBNode = getDirectChild(pRPr, 'w:b');
    const isPBold = pBNode
      ? pBNode.getAttribute('w:val') !== '0' && pBNode.getAttribute('w:val') !== 'false'
      : styleDefaults.bold;

    const pINode = getDirectChild(pRPr, 'w:i');
    const isPItalic = pINode
      ? pINode.getAttribute('w:val') !== '0' && pINode.getAttribute('w:val') !== 'false'
      : styleDefaults.italic;

    // Runs fonts, sizes, bold, italic
    let isHeadingBold = isPBold;
    let isHeadingItalic = isPItalic;
    const runSizeWeights: Record<number, number> = {};
    const runFontWeights: Record<string, number> = {};
    let boldCharWeight = 0;
    let nonBoldCharWeight = 0;

    runs.forEach((r) => {
      let rText = '';
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        rText += ts[t].textContent || '';
      }
      const trimmedRun = rText.trim();
      const charWeight = trimmedRun.length;

      const rPr = getDirectChild(r, 'w:rPr');
      let runFont = pFont;
      let runSize = pSize;
      let runBold = isPBold;

      if (rPr) {
        const rFonts = getDirectChild(rPr, 'w:rFonts');
        const fontName = extractFontFromRFonts(rFonts, themeFonts);
        if (fontName) {
          runFont = fontName;
        }

        const sz = getDirectChild(rPr, 'w:sz') || getDirectChild(rPr, 'w:szCs');
        if (sz) {
          const parsed = parseInt(sz.getAttribute('w:val') || '', 10);
          if (!isNaN(parsed) && parsed > 0) {
            runSize = parsed / 2;
          }
        }

        const b = getDirectChild(rPr, 'w:b');
        if (b) {
          runBold =
            b.getAttribute('w:val') !== '0' && b.getAttribute('w:val') !== 'false';
        }

        const i = getDirectChild(rPr, 'w:i');
        if (i) {
          isHeadingItalic =
            i.getAttribute('w:val') !== '0' && i.getAttribute('w:val') !== 'false';
        }
      }

      if (charWeight > 0) {
        runSizeWeights[runSize] = (runSizeWeights[runSize] || 0) + charWeight;
        runFontWeights[runFont] = (runFontWeights[runFont] || 0) + charWeight;
        if (runBold) boldCharWeight += charWeight;
        else nonBoldCharWeight += charWeight;

        if (isInsideTable) {
          tableFontCharCount[runFont] = (tableFontCharCount[runFont] || 0) + charWeight;
          tableSizeCharCount[runSize] = (tableSizeCharCount[runSize] || 0) + charWeight;
        } else if (isCaption) {
          captionSizeCharCount[runSize] = (captionSizeCharCount[runSize] || 0) + charWeight;
        } else if (!isHeading && !isTocOrLeader) {
          fontCharCount[runFont] = (fontCharCount[runFont] || 0) + charWeight;
          sizeCharCount[runSize] = (sizeCharCount[runSize] || 0) + charWeight;
        }
      }
    });

    if (boldCharWeight + nonBoldCharWeight > 0) {
      isHeadingBold = boldCharWeight >= nonBoldCharWeight;
    }

    const dominantRunSizePt =
      Object.keys(runSizeWeights).length > 0
        ? getDominant<number>(runSizeWeights, pSize)
        : pSize;
    const dominantRunFont =
      Object.keys(runFontWeights).length > 0
        ? getDominant<string>(runFontWeights, pFont)
        : pFont;

    const hasPageBreak =
      styleDefaults.pageBreakBefore ||
      getDirectChild(pPr, 'w:pageBreakBefore') !== undefined ||
      (idx > 0 &&
        paragraphNodes[idx - 1]?.getElementsByTagName('w:br')[0]?.getAttribute('w:type') ===
          'page');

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

    if (isHeading && pText) {
      detectedHeadings.push({
        level: detectedLevel,
        text: pText,
        fontSizePt: dominantRunSizePt,
        bold: isHeadingBold,
        italic: isHeadingItalic,
        alignment: jc === 'center' ? 'center' : jc === 'both' ? 'justified' : jc === 'right' ? 'right' : 'left',
        caseType: classifyHeadingCase(pText),
        pageBreakBefore: hasPageBreak,
        spaceBeforePt: beforePt,
        spaceAfterPt: afterPt,
        indentCm: firstLineCm,
      });
    }

    // Check if paragraph is Block Quote (left indent >= 0.8 cm, non-list, non-bibliography, non-heading)
    const isListParagraph =
      getDirectChild(pPr, 'w:numPr') !== undefined || /list/i.test(combinedStyleKey);
    if (
      pText &&
      !isInsideTable &&
      !isHeading &&
      !isListParagraph &&
      hangingCm === 0 &&
      leftIndentCm >= 0.8 &&
      pText.length > 50
    ) {
      detectedBlockQuotesList.push({
        count: 1,
        fontSizePt: dominantRunSizePt,
        lineSpacing: lineSpacingMultiplier,
        leftIndentCm,
        italic: isHeadingItalic,
      });
    }
  });

  const fullText = paragraphTexts.join('\n\n');

  // Pick dominant typographic features based on character weight
  const detectedFontFamily = getDominant<string>(
    fontCharCount,
    docDefaultFont || 'Times New Roman'
  );
  const detectedFontSizePt = getDominant<number>(
    sizeCharCount,
    docDefaultFontSizePt || 12.0
  );
  const detectedLineSpacing = getDominant<number>(
    lineSpacingCount,
    defaults.defaultLineSpacingMultiplier || 1.5
  );
  const detectedSpaceBeforePt = getDominant<number>(
    spaceBeforeCount,
    defaults.defaultSpaceBeforePt || 0.0
  );
  const detectedSpaceAfterPt = getDominant<number>(
    spaceAfterCount,
    defaults.defaultSpaceAfterPt || 0.0
  );
  const detectedFirstLineIndentCm = getDominant<number>(
    indentCount,
    defaults.defaultFirstLineCm || 0.0
  );
  const detectedAlignment = getDominant<string>(
    alignCount,
    defaults.defaultAlignment || 'both'
  );

  // Dominant table and caption font sizes
  const detectedTableFontSizePt =
    Object.keys(tableSizeCharCount).length > 0
      ? getDominant<number>(tableSizeCharCount, 10.0)
      : undefined;
  const detectedCaptionFontSizePt =
    Object.keys(captionSizeCharCount).length > 0
      ? getDominant<number>(captionSizeCharCount, detectedFontSizePt)
      : undefined;

  // 4. Tables & Figures Caption Position Detection via DOM Adjacency
  const bodyEl = xmlDoc.getElementsByTagName('w:body')[0];
  const bodyChildren = bodyEl ? Array.from(bodyEl.childNodes).filter((n) => n.nodeType === 1) as Element[] : [];

  const getElementText = (el: Element): string => {
    const ts = el.getElementsByTagName('w:t');
    let s = '';
    for (let i = 0; i < ts.length; i++) s += ts[i].textContent || '';
    return s.trim();
  };

  let tableCaptionAboveCount = 0;
  let tableCaptionBelowCount = 0;
  let figureCaptionAboveCount = 0;
  let figureCaptionBelowCount = 0;

  const tableCaptionRegex = /^(Tablo|Çizelge|Table)\s*\d+/i;
  const figureCaptionRegex = /^(Şekil|Sekil|Figure|Resim|Grafik)\s*\d+/i;

  for (let i = 0; i < bodyChildren.length; i++) {
    const child = bodyChildren[i];
    if (child.nodeName === 'w:tbl' || child.localName === 'tbl') {
      // Check up to 2 preceding non-empty paragraphs
      for (let prev = i - 1, checked = 0; prev >= 0 && checked < 2; prev--) {
        const pEl = bodyChildren[prev];
        if (pEl.nodeName !== 'w:p' && pEl.localName !== 'p') break;
        const txt = getElementText(pEl);
        if (!txt) continue;
        checked++;
        if (tableCaptionRegex.test(txt)) {
          tableCaptionAboveCount++;
          break;
        }
      }
      // Check up to 2 following non-empty paragraphs
      for (let next = i + 1, checked = 0; next < bodyChildren.length && checked < 2; next++) {
        const pEl = bodyChildren[next];
        if (pEl.nodeName !== 'w:p' && pEl.localName !== 'p') break;
        const txt = getElementText(pEl);
        if (!txt) continue;
        checked++;
        if (tableCaptionRegex.test(txt)) {
          tableCaptionBelowCount++;
          break;
        }
      }
    } else if (child.nodeName === 'w:p' || child.localName === 'p') {
      const hasFig =
        child.getElementsByTagName('w:drawing').length > 0 ||
        child.getElementsByTagName('w:pict').length > 0;
      if (hasFig) {
        // Check preceding non-empty paragraphs
        for (let prev = i - 1, checked = 0; prev >= 0 && checked < 2; prev--) {
          const pEl = bodyChildren[prev];
          if (pEl.nodeName !== 'w:p' && pEl.localName !== 'p') break;
          const txt = getElementText(pEl);
          if (!txt) continue;
          checked++;
          if (figureCaptionRegex.test(txt)) {
            figureCaptionAboveCount++;
            break;
          }
        }
        // Check following non-empty paragraphs
        for (let next = i + 1, checked = 0; next < bodyChildren.length && checked < 2; next++) {
          const pEl = bodyChildren[next];
          if (pEl.nodeName !== 'w:p' && pEl.localName !== 'p') break;
          const txt = getElementText(pEl);
          if (!txt) continue;
          checked++;
          if (figureCaptionRegex.test(txt)) {
            figureCaptionBelowCount++;
            break;
          }
        }
      }
    }
  }

  const tables = xmlDoc.getElementsByTagName('w:tbl');
  let hasVerticalBorders = false;
  if (tables.length > 0) {
    for (let t = 0; t < tables.length; t++) {
      const tbl = tables[t];
      const borders = tbl.getElementsByTagName('w:tblBorders')[0];
      const insideV = borders?.getElementsByTagName('w:insideV')[0];
      const leftB = borders?.getElementsByTagName('w:left')[0];
      const rightB = borders?.getElementsByTagName('w:right')[0];
      const hasInsideV =
        insideV && insideV.getAttribute('w:val') && insideV.getAttribute('w:val') !== 'none' && insideV.getAttribute('w:val') !== 'nil';
      const hasLeftB =
        leftB && leftB.getAttribute('w:val') && leftB.getAttribute('w:val') !== 'none' && leftB.getAttribute('w:val') !== 'nil';
      const hasRightB =
        rightB && rightB.getAttribute('w:val') && rightB.getAttribute('w:val') !== 'none' && rightB.getAttribute('w:val') !== 'nil';
      if (hasInsideV || hasLeftB || hasRightB) {
        hasVerticalBorders = true;
      }
    }
  }

  const detectedTableCaptionPos: DetectedTableInfo['captionPosition'] =
    tableCaptionAboveCount > 0 || tableCaptionBelowCount > 0
      ? tableCaptionAboveCount >= tableCaptionBelowCount
        ? 'above'
        : 'below'
      : undefined;

  const detectedTables: DetectedTableInfo = {
    count: tables.length,
    hasVerticalBorders,
    captionPosition: detectedTableCaptionPos,
    captionFontSizePt: detectedCaptionFontSizePt,
    fontSizePt: detectedTableFontSizePt,
    hasSources: /Kaynak\s*:/i.test(fullText),
  };

  // 5. Figures Detection (<w:drawing>, <w:pict>)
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
    captionFontSizePt: detectedCaptionFontSizePt,
    fontSizePt: detectedTableFontSizePt,
    hasSources: /Kaynak\s*:/i.test(fullText),
  };

  // 6. Footnotes Detection (word/footnotes.xml)
  let footnoteCount = 0;
  let footnoteSizePt: number | undefined = undefined;
  let footnoteSpacing = 1.0;
  let footnoteFont = detectedFontFamily;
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
      if (id > 0) {
        footnoteCount++;
        const fnParas = Array.from(fn.getElementsByTagName('w:p'));
        fnParas.forEach((p) => {
          const pPr = getDirectChild(p, 'w:pPr');
          const fnStyleId =
            getDirectChild(pPr, 'w:pStyle')?.getAttribute('w:val') || 'FootnoteText';
          const fnStyleDefaults = resolveStyleProperties(fnStyleId);

          // Check line spacing
          const sp = getDirectChild(pPr, 'w:spacing');
          if (sp && sp.getAttribute('w:line')) {
            const lineVal = parseInt(sp.getAttribute('w:line') || '240', 10);
            const mult = twipsToLineMultiplier(lineVal);
            if (mult > 0) fnSpacingCounts[mult] = (fnSpacingCounts[mult] || 0) + 1;
          } else if (fnStyleDefaults.lineSpacingMultiplier) {
            const mult = fnStyleDefaults.lineSpacingMultiplier;
            fnSpacingCounts[mult] = (fnSpacingCounts[mult] || 0) + 1;
          }

          // Check paragraph-level rPr
          const pRPr = getDirectChild(pPr, 'w:rPr');
          let pSz: number | undefined = fnStyleDefaults.fontSizePt;
          const pSzNode = getDirectChild(pRPr, 'w:sz') || getDirectChild(pRPr, 'w:szCs');
          if (pSzNode) {
            const parsed = parseInt(pSzNode.getAttribute('w:val') || '', 10);
            if (!isNaN(parsed) && parsed > 0) pSz = parsed / 2;
          }

          const fnRuns = Array.from(p.getElementsByTagName('w:r'));
          fnRuns.forEach((r) => {
            let text = '';
            const ts = r.getElementsByTagName('w:t');
            for (let t = 0; t < ts.length; t++) text += ts[t].textContent || '';
            const len = text.trim().length;
            if (len === 0) return;

            const rPr = getDirectChild(r, 'w:rPr');
            let rSz = pSz;
            if (rPr) {
              const sz = getDirectChild(rPr, 'w:sz') || getDirectChild(rPr, 'w:szCs');
              if (sz) {
                const pVal = parseInt(sz.getAttribute('w:val') || '', 10);
                if (!isNaN(pVal) && pVal > 0) {
                  rSz = pVal / 2;
                }
              }
              const rf = getDirectChild(rPr, 'w:rFonts');
              const fnName = extractFontFromRFonts(rf, themeFonts);
              if (fnName) {
                fnFontCounts[fnName] = (fnFontCounts[fnName] || 0) + len;
              }
            }

            if (rSz !== undefined) {
              fnSizeCounts[rSz] = (fnSizeCounts[rSz] || 0) + len;
            }
          });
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
  };

  // 7. Page Numbering & Footers/Headers Detection (<w:sectPr>, word/footer*.xml, word/header*.xml)
  let pageNumPosition: DetectedPageNumberingInfo['position'] = undefined;
  let hasFooterXml = false;

  const footerFiles = zip.file(/^word\/footer\d*\.xml$/i);
  const headerFiles = zip.file(/^word\/header\d*\.xml$/i);

  for (const fItem of footerFiles) {
    const fXml = await fItem.async('text');
    if (!fXml) continue;
    hasFooterXml = true;
    const fDoc = parser.parseFromString(fXml, 'text/xml');
    const jcNodes = Array.from(fDoc.getElementsByTagName('w:jc'));
    const jc = jcNodes[0]?.getAttribute('w:val');
    if (jc === 'right') pageNumPosition = 'bottom_right';
    else if (jc === 'left') pageNumPosition = 'bottom_left';
    else pageNumPosition = 'bottom_center';
    break;
  }

  if (!pageNumPosition && headerFiles.length > 0) {
    for (const hItem of headerFiles) {
      const hXml = await hItem.async('text');
      if (!hXml || !/PAGE/i.test(hXml)) continue;
      hasFooterXml = true;
      const hDoc = parser.parseFromString(hXml, 'text/xml');
      const jc = hDoc.getElementsByTagName('w:jc')[0]?.getAttribute('w:val');
      if (jc === 'right') pageNumPosition = 'top_right';
      else if (jc === 'left') pageNumPosition = 'top_left';
      else pageNumPosition = 'top_center';
      break;
    }
  }

  // Extract section page numbering formats from all <w:sectPr> nodes in document order
  const sectPrNodes = Array.from(xmlDoc.getElementsByTagName('w:sectPr'));
  let preliminaryStyle: DetectedPageNumberingInfo['preliminaryStyle'] = undefined;
  let mainBodyStyle: DetectedPageNumberingInfo['mainBodyStyle'] = undefined;
  let mainBodyStartNumber: number | undefined = undefined;
  let hasNumberOnFirstPage: boolean | undefined = undefined;

  sectPrNodes.forEach((sectPr, sIdx) => {
    const pgNumType = getDirectChild(sectPr, 'w:pgNumType');
    const rawFmt = pgNumType?.getAttribute('w:fmt');
    // Per ECMA-376 17.6.12, omitting w:fmt on w:pgNumType defaults to 'decimal' (arabic)
    const fmt = pgNumType ? (mapOpenXmlNumFmt(rawFmt) ?? 'arabic') : undefined;
    const startAttr = pgNumType?.getAttribute('w:start');
    const startNum = startAttr ? parseInt(startAttr, 10) : undefined;

    const titlePg = getDirectChild(sectPr, 'w:titlePg');
    if (titlePg && sIdx === 0) {
      const val = titlePg.getAttribute('w:val');
      hasNumberOnFirstPage = val === '0' || val === 'false';
    }

    if (fmt) {
      if (fmt === 'roman_lowercase' || fmt === 'roman_uppercase') {
        // Prefer roman_lowercase if any preliminary section uses it, otherwise keep roman_uppercase
        if (preliminaryStyle !== 'roman_lowercase') {
          preliminaryStyle = fmt;
        }
      } else if (fmt === 'arabic') {
        mainBodyStyle = 'arabic';
        if (startNum !== undefined && !isNaN(startNum)) {
          mainBodyStartNumber = startNum;
        }
      }
    } else if (sIdx === sectPrNodes.length - 1 && hasFooterXml) {
      // Main body section without explicit pgNumType defaults to arabic in Word
      mainBodyStyle = 'arabic';
    }
  });

  const detectedPageNumbering: DetectedPageNumberingInfo = {
    position: pageNumPosition,
    preliminaryStyle,
    mainBodyStyle,
    mainBodyStartNumber,
    hasNumberOnFirstPage,
    distanceFromBottomMm: margins.footer,
    hasFooterXml,
  };

  // 8. Robust Section-by-Section Text & Word Count Extraction
  const sectionData = extractDocumentSections(structuredParagraphs, fullText);

  // 9. Bibliography Detection from actual structured paragraphs
  let bibFound = false;
  const bibParagraphs: ParagraphData[] = [];

  for (let i = 0; i < structuredParagraphs.length; i++) {
    const p = structuredParagraphs[i];
    const uText = p.text.trim().toLocaleUpperCase('tr-TR');

    // Kaynakça ana başlığı tespiti
    if (
      /^(KAYNAKÇA|KAYNAKLAR|REFERENCES|BIBLIOGRAPHY|BİBLİYOGRAFYA\s*\/\s*KAYNAKÇA)$/iu.test(uText) ||
      /^(\d+\.?\s*(?:KAYNAKÇA|KAYNAKLAR|REFERENCES|BIBLIOGRAPHY))$/iu.test(uText) ||
      (p.style.toLowerCase().includes('heading') &&
        /^(?:KAYNAKÇA|KAYNAKLAR|REFERENCES|BIBLIOGRAPHY)$/i.test(uText))
    ) {
      bibFound = true;
      continue;
    }

    if (bibFound) {
      // Bir sonraki ana bölüm başlığı geldiğinde kaynakça bölümü biter
      if (
        /^(EKLER|EK\s*\d+|ÖZGEÇMİŞ|CURRICULUM VITAE|BÖLÜM\s*\d+|\d+\.\s+[A-ZÇĞİÖŞÜ\s]+)$/iu.test(
          uText
        ) ||
        (p.style.toLowerCase().includes('heading') && uText.length < 80)
      ) {
        break;
      }

      // Şablon açıklama paragraflarını ("[Madde 22...", "Enstitünün sitesinde...") filtrele
      const isTemplateInstruction =
        p.text.startsWith('[') ||
        /Enstitünün sitesinde bulunan|kaynakça stillerinden biri seçilmeli/i.test(p.text);

      if (!p.isInsideTable && !isTemplateInstruction && p.text.length > 15) {
        bibParagraphs.push(p);
      }
    }
  }

  const hasBibText = bibFound || /KAYNAKÇA|KAYNAKLAR|REFERENCES/i.test(fullText);

  let bibHangingIndentCm: number | undefined = undefined;
  let bibLineSpacing: number | undefined = undefined;
  let bibSpaceAfterPt: number | undefined = undefined;
  let bibAlignment: string | undefined = undefined;

  if (bibParagraphs.length > 0) {
    const bibHangingCounts: Record<number, number> = {};
    const bibSpacingCounts: Record<number, number> = {};
    const bibSpaceAfterCounts: Record<number, number> = {};
    const bibAlignCounts: Record<string, number> = {};

    bibParagraphs.forEach((bp) => {
      const hVal =
        bp.hangingCm > 0
          ? bp.hangingCm
          : bp.firstLineCm < 0
          ? Math.abs(bp.firstLineCm)
          : 0;
      bibHangingCounts[hVal] = (bibHangingCounts[hVal] || 0) + 1;
      bibSpacingCounts[bp.lineSpacingMultiplier] =
        (bibSpacingCounts[bp.lineSpacingMultiplier] || 0) + 1;
      bibSpaceAfterCounts[bp.spaceAfterPt] =
        (bibSpaceAfterCounts[bp.spaceAfterPt] || 0) + 1;
      const alignVal = bp.alignment === 'both' ? 'justified' : bp.alignment;
      bibAlignCounts[alignVal] = (bibAlignCounts[alignVal] || 0) + 1;
    });

    bibHangingIndentCm = getDominant<number>(bibHangingCounts, 0);
    bibLineSpacing = getDominant<number>(bibSpacingCounts, 1.0);
    bibSpaceAfterPt = getDominant<number>(bibSpaceAfterCounts, 0);
    bibAlignment = getDominant<string>(bibAlignCounts, 'justified');
  }

  const detectedBibliography: DetectedBibliographyInfo = {
    count: bibParagraphs.length > 0 ? bibParagraphs.length : hasBibText ? 1 : 0,
    hangingIndentCm: bibHangingIndentCm,
    lineSpacing: bibLineSpacing,
    spaceAfterPt: bibSpaceAfterPt,
    alignment: bibAlignment,
  };

  const detectedBlockQuotes: DetectedBlockQuoteInfo = {
    count: detectedBlockQuotesList.length,
    fontSizePt:
      detectedBlockQuotesList.length > 0
        ? detectedBlockQuotesList[0].fontSizePt
        : undefined,
    lineSpacing:
      detectedBlockQuotesList.length > 0
        ? detectedBlockQuotesList[0].lineSpacing
        : undefined,
    leftIndentCm:
      detectedBlockQuotesList.length > 0
        ? detectedBlockQuotesList[0].leftIndentCm
        : undefined,
    italic:
      detectedBlockQuotesList.length > 0
        ? detectedBlockQuotesList[0].italic
        : undefined,
  };

  return {
    text: fullText,
    fileInfo: {
      name: (fileOrBlob as File).name || 'document.docx',
      sizeKb: Math.round(
        ((fileOrBlob as any).size ?? (fileOrBlob as any).byteLength ?? 0) / 1024
      ),
      detectedFontFamily,
      detectedFontSizePt,
      detectedLineSpacing,
      detectedSpaceBeforePt,
      detectedSpaceAfterPt,
      detectedFirstLineIndentCm,
      detectedAlignment,
      detectedMarginsMm: margins,
      detectedPaperSize,
      detectedOrientation,
      abstractWordCount: sectionData.abstractWordCount,
      foreignAbstractWordCount: sectionData.foreignAbstractWordCount,
      keywordsCount: sectionData.keywordsCount,
      totalWordCount: sectionData.totalWordCount,
      headings: detectedHeadings,
      detectedHeadingsCount: detectedHeadings.length,
      tables: detectedTables,
      figures: detectedFigures,
      footnotes: detectedFootnotes,
      blockQuotes: detectedBlockQuotes,
      bibliography: detectedBibliography,
      pageNumbering: detectedPageNumbering,
    },
  };
}
