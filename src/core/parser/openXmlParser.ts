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
  DetectedPageNumberingInfo
} from '../../types/thesis';
import { TWIP_TO_MM, TWIP_TO_CM, twipsToLineMultiplier } from './units';
import { parseStylesXml } from './styleResolver';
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

export async function parseDocxFile(fileOrBlob: Blob | File | ArrayBuffer | Uint8Array): Promise<ExtractedDocxData> {
  const data = typeof (fileOrBlob as any)?.arrayBuffer === 'function'
    ? await (fileOrBlob as any).arrayBuffer()
    : fileOrBlob;
  const zip = await DocxZip.loadAsync(data);
  const parser = new SafeDOMParser();

  // 1. Read word/styles.xml to extract style map and document defaults
  const stylesXmlStr =
    (await zip.file('word/styles.xml')?.async('text')) ||
    (await zip.file(/^word\/styles\.xml$/i)[0]?.async('text'));
  const { resolveStyleProperties, defaults } = parseStylesXml(stylesXmlStr);
  const { defaultFont: docDefaultFont, defaultFontSizePt: docDefaultFontSizePt } = defaults;

  // 2. Read word/document.xml
  const docFile =
    zip.file('word/document.xml') || zip.file(/^word\/document\.xml$/i)[0];
  const docXmlStr = await docFile?.async('text');
  if (!docXmlStr) {
    throw new Error('Geçerli bir Word belgesi (word/document.xml) bulunamadı.');
  }
  const xmlDoc = parser.parseFromString(docXmlStr, 'text/xml');

  // 2. Margins and Page Setup (<w:pgMar>)
  const margins = {
    top: 25.0,
    bottom: 25.0,
    left: 25.0,
    right: 25.0,
    header: 15.0,
    footer: 15.0,
    gutter: 0.0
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

  // Detect Paper Size from <w:pgSz>
  let detectedPaperSize = 'A4';
  const pgSzNodes = Array.from(xmlDoc.getElementsByTagName('w:pgSz'));
  const pgSz = pgSzNodes.length > 0 ? pgSzNodes[pgSzNodes.length - 1] : null;
  if (pgSz) {
    const wTwips = parseInt(pgSz.getAttribute('w:w') || '11906', 10);
    const hTwips = parseInt(pgSz.getAttribute('w:h') || '16838', 10);
    const shortSide = Math.min(wTwips, hTwips);
    const longSide = Math.max(wTwips, hTwips);
    // A4: 11906 x 16838 twips (210 x 297 mm)
    // Letter: 12240 x 15840 twips (8.5 x 11 in)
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

  // Track table-specific fonts/sizes and caption fonts/sizes
  const tableFontCharCount: Record<string, number> = {};
  const tableSizeCharCount: Record<number, number> = {};
  const captionSizeCharCount: Record<number, number> = {};

  paragraphNodes.forEach((p, idx) => {
    // Check if this paragraph is inside a table (<w:tbl>)
    let parent: Node | null = p.parentNode;
    let isInsideTable = false;
    while (parent) {
      if (parent.nodeName === 'w:tbl' || parent.nodeName === 'tbl') {
        isInsideTable = true;
        break;
      }
      parent = parent.parentNode;
    }

    const pPr = p.getElementsByTagName('w:pPr')[0];
    const runs = Array.from(p.getElementsByTagName('w:r'));
    
    // Extract text from runs
    let pText = '';
    runs.forEach(r => {
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        pText += ts[t].textContent || '';
      }
    });
    pText = pText.trim();

    if (!pText) return;
    paragraphTexts.push(pText);

    // Resolve Paragraph Style & defaults
    const pStyle = pPr?.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || 'Normal';
    const styleDefaults = resolveStyleProperties(pStyle);

    // Alignment
    const jc = pPr?.getElementsByTagName('w:jc')[0]?.getAttribute('w:val') || 'both';
    if (!isInsideTable) {
      alignCount[jc] = (alignCount[jc] || 0) + 1;
    }

    // Indentation
    const ind = pPr?.getElementsByTagName('w:ind')[0];
    const firstLineTwips = ind ? parseInt(ind.getAttribute('w:firstLine') || '0', 10) : 0;
    const hangingTwips = ind ? parseInt(ind.getAttribute('w:hanging') || '0', 10) : 0;
    const leftTwips = ind ? parseInt(ind.getAttribute('w:left') || '0', 10) : 0;

    const firstLineCm = Math.round(firstLineTwips * TWIP_TO_CM * 100) / 100;
    const hangingCm = Math.round(hangingTwips * TWIP_TO_CM * 100) / 100;
    const leftIndentCm = Math.round(leftTwips * TWIP_TO_CM * 100) / 100;
    if (firstLineCm > 0 && !isInsideTable) {
      indentCount[firstLineCm] = (indentCount[firstLineCm] || 0) + 1;
    }

    // Spacing
    let beforePt = 0;
    let afterPt = 0;
    let lineSpacingMultiplier = 1.5;
    const spacing = pPr?.getElementsByTagName('w:spacing')[0];
    if (spacing) {
      const beforeTwips = parseInt(spacing.getAttribute('w:before') || '0', 10);
      const afterTwips = parseInt(spacing.getAttribute('w:after') || '0', 10);
      const lineVal = parseInt(spacing.getAttribute('w:line') || '240', 10);
      const lineRule = spacing.getAttribute('w:lineRule') || 'auto';

      beforePt = Math.round((beforeTwips / 20) * 10) / 10;
      afterPt = Math.round((afterTwips / 20) * 10) / 10;
      if (lineRule === 'exact' || lineRule === 'atLeast') {
        lineSpacingMultiplier = Math.round((lineVal / 240) * 100) / 100;
      } else {
        lineSpacingMultiplier = twipsToLineMultiplier(lineVal);
      }
      if (lineSpacingMultiplier === 0) lineSpacingMultiplier = 1.0;

      if (!isInsideTable) {
        spaceBeforeCount[beforePt] = (spaceBeforeCount[beforePt] || 0) + 1;
        spaceAfterCount[afterPt] = (spaceAfterCount[afterPt] || 0) + 1;
        lineSpacingCount[lineSpacingMultiplier] = (lineSpacingCount[lineSpacingMultiplier] || 0) + 1;
      }
    }

    // Check if Caption (Tablo X: ..., Şekil X: ...)
    // Check if Caption (Tablo X: ..., Şekil X: ...)
    const isCaption = /^(Tablo|Şekil|Table|Figure|Resim|Grafik)\s+\d+[\.:\s]/i.test(pText) || /caption/i.test(pStyle);

    // Filter TOC / Fihrist dot leaders (e.g. "1. Giriş.................... 1")
    const isTocOrLeader = /toc|fihrist|tableofcontent/i.test(pStyle) ||
      /\.{3,}|\u2026{2,}/.test(pText) ||
      /\.{2,}\s*\d+$/.test(pText) ||
      /\t\d+$/.test(pText);

    // Filter guidance / descriptive notes and long body sentences
    const isInstructionOrSentence = (pText.startsWith('{') && pText.endsWith('}')) ||
      (pText.startsWith('[') && pText.endsWith(']')) ||
      (pText.endsWith('.') && pText.length > 45 && !/^\d+\.\s+[A-ZÇĞİÖŞÜ\s]+$/.test(pText));

    // Check if Heading
    const outlineNode = pPr?.getElementsByTagName('w:outlineLvl')[0];
    const outlineVal = outlineNode ? parseInt(outlineNode.getAttribute('w:val') || '-1', 10) : -1;

    const isH1Style = /heading\s*1|ba[sş]l[iı]k\s*1|title/i.test(pStyle);
    const isH2Style = /heading\s*2|ba[sş]l[iı]k\s*2/i.test(pStyle);
    const isH3Style = /heading\s*3|ba[sş]l[iı]k\s*3/i.test(pStyle);
    const isH4Style = /heading\s*4|ba[sş]l[iı]k\s*4/i.test(pStyle);

    const isL1Text = /^(BÖLÜM\s+[IVXLCDM\d]+|(?:BİRİNCİ|İKİNCİ|ÜÇÜNCÜ|DÖRDÜNCÜ|BEŞİNCİ|ALTINCI)\s*BÖLÜM|\d+\.\s+[A-ZÇĞİÖŞÜ\s]{3,}|GİRİŞ|SONUÇ|ÖZ|ÖNSÖZ|KAYNAKÇA|KAYNAKLAR|REFERENCES|ÖZET|ABSTRACT|İÇİNDEKİLER|TABLOLAR LİSTESİ|ŞEKİLLER LİSTESİ|KISALTMALAR|EKLER|ÖZGEÇMİŞ)$/iu.test(pText);
    const isL4Text = /^(\d+\.\d+\.\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText);
    const isL3Text = !isL4Text && /^(\d+\.\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText);
    const isL2Text = !isL3Text && !isL4Text && /^(\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText);

    let detectedLevel = 0;
    if (!isInsideTable && !isTocOrLeader && !isInstructionOrSentence) {
      if (outlineVal === 0) detectedLevel = 1;
      else if (outlineVal === 1) detectedLevel = 2;
      else if (outlineVal === 2) detectedLevel = 3;
      else if (outlineVal === 3) detectedLevel = 4;
      else if (isH4Style || (isL4Text && pText.length < 120 && !pText.endsWith('.'))) detectedLevel = 4;
      else if (isH3Style || (isL3Text && pText.length < 120 && !pText.endsWith('.'))) detectedLevel = 3;
      else if (isH2Style || (isL2Text && pText.length < 120 && !pText.endsWith('.'))) detectedLevel = 2;
      else if (isH1Style || (isL1Text && pText.length < 90)) detectedLevel = 1;
    }

    const isHeading = detectedLevel > 0;

    // Paragraph-level run property defaults (from w:pPr/w:rPr)
    const pRPr = pPr?.getElementsByTagName('w:rPr')[0];
    const pFont = pRPr?.getElementsByTagName('w:rFonts')[0]?.getAttribute('w:ascii') ||
      pRPr?.getElementsByTagName('w:rFonts')[0]?.getAttribute('w:hAnsi') ||
      styleDefaults.fontFamily;

    const pSzNode = pRPr?.getElementsByTagName('w:sz')[0] || pRPr?.getElementsByTagName('w:szCs')[0];
    const pSize = pSzNode ? (parseInt(pSzNode.getAttribute('w:val') || '', 10) / 2) : styleDefaults.fontSizePt;

    const pBNode = pRPr?.getElementsByTagName('w:b')[0];
    const isPBold = !!(pBNode && pBNode.getAttribute('w:val') !== '0' && pBNode.getAttribute('w:val') !== 'false');
    const isPItalic = !!(pRPr?.getElementsByTagName('w:i')[0] && pRPr?.getElementsByTagName('w:i')[0].getAttribute('w:val') !== '0' && pRPr?.getElementsByTagName('w:i')[0].getAttribute('w:val') !== 'false');

    // Runs fonts, sizes, bold, italic
    let isHeadingBold = isPBold;
    let isHeadingItalic = isPItalic;
    const runSizeWeights: Record<number, number> = {};
    const runFontWeights: Record<string, number> = {};

    runs.forEach(r => {
      let rText = '';
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        rText += ts[t].textContent || '';
      }
      const charWeight = rText.length > 0 ? rText.length : 1;

      const rPr = r.getElementsByTagName('w:rPr')[0];
      let runFont = pFont;
      let runSize = pSize;

      if (rPr) {
        const rFonts = rPr.getElementsByTagName('w:rFonts')[0];
        const fontName = rFonts?.getAttribute('w:ascii') || rFonts?.getAttribute('w:hAnsi') || rFonts?.getAttribute('w:cs');
        if (fontName) {
          runFont = fontName;
        }

        const sz = rPr.getElementsByTagName('w:sz')[0] || rPr.getElementsByTagName('w:szCs')[0];
        if (sz) {
          const parsed = parseInt(sz.getAttribute('w:val') || '', 10);
          if (!isNaN(parsed) && parsed > 0) {
            runSize = parsed / 2;
          }
        }

        const b = rPr.getElementsByTagName('w:b')[0];
        if (b) {
          if (b.getAttribute('w:val') === '0' || b.getAttribute('w:val') === 'false') {
            isHeadingBold = false;
          } else {
            isHeadingBold = true;
          }
        }

        const i = rPr.getElementsByTagName('w:i')[0];
        if (i && i.getAttribute('w:val') !== '0' && i.getAttribute('w:val') !== 'false') {
          isHeadingItalic = true;
        }
      }

      if (rText.trim()) {
        runSizeWeights[runSize] = (runSizeWeights[runSize] || 0) + charWeight;
        runFontWeights[runFont] = (runFontWeights[runFont] || 0) + charWeight;
      }

      if (isInsideTable) {
        tableFontCharCount[runFont] = (tableFontCharCount[runFont] || 0) + charWeight;
        tableSizeCharCount[runSize] = (tableSizeCharCount[runSize] || 0) + charWeight;
      } else if (isCaption) {
        captionSizeCharCount[runSize] = (captionSizeCharCount[runSize] || 0) + charWeight;
      } else if (!isHeading) {
        // Main Body Text Characters
        fontCharCount[runFont] = (fontCharCount[runFont] || 0) + charWeight;
        sizeCharCount[runSize] = (sizeCharCount[runSize] || 0) + charWeight;
      }
    });

    const dominantRunSizePt = Object.keys(runSizeWeights).length > 0 ? getDominant<number>(runSizeWeights, pSize) : pSize;
    const dominantRunFont = Object.keys(runFontWeights).length > 0 ? getDominant<string>(runFontWeights, pFont) : pFont;

    const hasPageBreak = pPr?.getElementsByTagName('w:pageBreakBefore').length > 0 ||
      (idx > 0 && paragraphNodes[idx - 1]?.getElementsByTagName('w:br')[0]?.getAttribute('w:type') === 'page');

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
      isInsideTable
    });

    if (isHeading) {
      const isUppercase = pText === pText.toLocaleUpperCase('tr-TR') && /[A-ZÇĞİÖŞÜ]/.test(pText);
      const isTitleCase = !isUppercase && /^[A-ZÇĞİÖŞÜ]/.test(pText);

      detectedHeadings.push({
        level: detectedLevel,
        text: pText,
        fontSizePt: dominantRunSizePt,
        bold: isHeadingBold,
        italic: isHeadingItalic,
        alignment: jc === 'center' ? 'center' : (jc === 'both' ? 'justified' : 'left'),
        caseType: isUppercase ? 'uppercase' : (isTitleCase ? 'title_case' : 'lowercase'),
        pageBreakBefore: hasPageBreak,
        spaceBeforePt: beforePt,
        spaceAfterPt: afterPt,
        indentCm: firstLineCm
      });
    }

    // Check if paragraph is Block Quote (e.g. left indent > 0.8 cm)
    if (!isInsideTable && leftIndentCm >= 0.8 && pText.length > 50) {
      detectedBlockQuotesList.push({
        count: 1,
        fontSizePt: dominantRunSizePt,
        lineSpacing: lineSpacingMultiplier,
        leftIndentCm,
        italic: isHeadingItalic
      });
    }
  });

  const fullText = paragraphTexts.join('\n\n');

  // Pick dominant typographic features based on character weight
  const detectedFontFamily = getDominant<string>(fontCharCount, docDefaultFont || 'Times New Roman');
  const detectedFontSizePt = getDominant<number>(sizeCharCount, docDefaultFontSizePt || 12.0);
  const detectedLineSpacing = getDominant<number>(lineSpacingCount, 1.5);
  const detectedSpaceBeforePt = getDominant<number>(spaceBeforeCount, 0.0);
  const detectedSpaceAfterPt = getDominant<number>(spaceAfterCount, 0.0);
  const detectedFirstLineIndentCm = getDominant<number>(indentCount, 1.25);
  const detectedAlignment = getDominant<string>(alignCount, 'both');

  // Dominant table and caption font sizes
  const detectedTableFontSizePt = getDominant<number>(tableSizeCharCount, 10.0);
  const detectedCaptionFontSizePt = getDominant<number>(captionSizeCharCount, detectedFontSizePt);

  // 4. Tables Detection (<w:tbl>)
  const tables = xmlDoc.getElementsByTagName('w:tbl');
  let hasVerticalBorders = false;
  let tableCaptionAbove = true;
  if (tables.length > 0) {
    for (let t = 0; t < tables.length; t++) {
      const tbl = tables[t];
      const borders = tbl.getElementsByTagName('w:tblBorders')[0];
      const insideV = borders?.getElementsByTagName('w:insideV')[0];
      const val = insideV?.getAttribute('w:val');
      if (val && val !== 'none' && val !== 'nil') {
        hasVerticalBorders = true;
      }
    }
    // Check table captions in text
    if (/Tablo\s+\d+[\s\S]{0,100}Kaynak:/i.test(fullText)) {
      tableCaptionAbove = true;
    }
  }

  const detectedTables: DetectedTableInfo = {
    count: tables.length,
    hasVerticalBorders,
    captionPosition: tableCaptionAbove ? 'above' : 'below',
    captionFontSizePt: detectedCaptionFontSizePt,
    fontSizePt: detectedTableFontSizePt,
    hasSources: true
  };

  // 5. Figures Detection (<w:drawing>, <w:pict>)
  const drawings = xmlDoc.getElementsByTagName('w:drawing');
  const picts = xmlDoc.getElementsByTagName('w:pict');
  const figureCount = drawings.length + picts.length;
  const detectedFigures: DetectedFigureInfo = {
    count: figureCount,
    captionPosition: 'below',
    captionFontSizePt: detectedCaptionFontSizePt,
    fontSizePt: detectedTableFontSizePt,
    hasSources: true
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

    // Ignore separator/continuationSeparator (id < 1)
    for (let i = 0; i < fns.length; i++) {
      const fn = fns[i];
      const id = parseInt(fn.getAttribute('w:id') || '0', 10);
      if (id > 0) {
        footnoteCount++;
        const fnParas = Array.from(fn.getElementsByTagName('w:p'));
        fnParas.forEach(p => {
          const pPr = p.getElementsByTagName('w:pPr')[0];
          
          // Check line spacing
          const sp = pPr?.getElementsByTagName('w:spacing')[0];
          if (sp) {
            const lineVal = parseInt(sp.getAttribute('w:line') || '240', 10);
            const mult = Math.round((lineVal / 240) * 10) / 10;
            if (mult > 0) fnSpacingCounts[mult] = (fnSpacingCounts[mult] || 0) + 1;
          }

          // Check paragraph-level rPr
          const pRPr = pPr?.getElementsByTagName('w:rPr')[0];
          let pSz: number | undefined = undefined;
          const pSzNode = pRPr?.getElementsByTagName('w:sz')[0] || pRPr?.getElementsByTagName('w:szCs')[0];
          if (pSzNode) {
            const parsed = parseInt(pSzNode.getAttribute('w:val') || '', 10);
            if (!isNaN(parsed) && parsed > 0) pSz = parsed / 2;
          }

          const fnRuns = Array.from(p.getElementsByTagName('w:r'));
          fnRuns.forEach(r => {
            let text = '';
            const ts = r.getElementsByTagName('w:t');
            for (let t = 0; t < ts.length; t++) text += ts[t].textContent || '';
            const len = text.length > 0 ? text.length : 1;

            const rPr = r.getElementsByTagName('w:rPr')[0];
            let rSz = pSz;
            if (rPr) {
              const sz = rPr.getElementsByTagName('w:sz')[0] || rPr.getElementsByTagName('w:szCs')[0];
              if (sz) {
                const pVal = parseInt(sz.getAttribute('w:val') || '', 10);
                if (!isNaN(pVal) && pVal > 0) {
                  rSz = pVal / 2;
                }
              }
              const rf = rPr.getElementsByTagName('w:rFonts')[0];
              const fnName = rf?.getAttribute('w:ascii') || rf?.getAttribute('w:hAnsi');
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
    fontSizePt: footnoteCount > 0 ? (footnoteSizePt ?? 10.0) : undefined,
    lineSpacing: footnoteSpacing,
    fontFamily: footnoteFont
  };

  // 7. Page Numbering & Footers Detection
  let pageNumPosition: DetectedPageNumberingInfo['position'] = 'bottom_center';
  const footer1Xml = await zip.file('word/footer1.xml')?.async('text') ||
                     await zip.file('word/footer2.xml')?.async('text');
  if (footer1Xml) {
    const fDoc = parser.parseFromString(footer1Xml, 'text/xml');
    const jc = fDoc.getElementsByTagName('w:jc')[0]?.getAttribute('w:val');
    if (jc === 'right') pageNumPosition = 'bottom_right';
    else if (jc === 'left') pageNumPosition = 'bottom_left';
    else pageNumPosition = 'bottom_center';
  }

  const detectedPageNumbering: DetectedPageNumberingInfo = {
    position: pageNumPosition,
    preliminaryStyle: 'roman_lowercase',
    mainBodyStyle: 'arabic',
    hasNumberOnFirstPage: false,
    fontSizePt: 10.0,
    distanceFromBottomMm: margins.footer
  };

  // 8. Robust Section-by-Section Text & Word Count Extraction
  const sectionData = extractDocumentSections(structuredParagraphs, fullText);

  // Bibliography Detection from actual structured paragraphs
  let bibFound = false;
  const bibParagraphs: ParagraphData[] = [];

  for (let i = 0; i < structuredParagraphs.length; i++) {
    const p = structuredParagraphs[i];
    const uText = p.text.trim().toLocaleUpperCase('tr-TR');

    // Kaynakça ana başlığı tespiti
    if (
      /^(KAYNAKÇA|KAYNAKLAR|REFERENCES|BIBLIOGRAPHY)$/iu.test(uText) ||
      /^(\d+\.?\s*(?:KAYNAKÇA|KAYNAKLAR|REFERENCES|BIBLIOGRAPHY))$/iu.test(uText) ||
      (p.style.toLowerCase().includes('heading') && /KAYNAKÇA|KAYNAKLAR|REFERENCES/i.test(uText))
    ) {
      bibFound = true;
      continue;
    }

    if (bibFound) {
      // Bir sonraki ana bölüm başlığı geldiğinde kaynakça bölümü biter
      if (
        /^(EKLER|EK\s*\d+|ÖZGEÇMİŞ|CURRICULUM VITAE|BÖLÜM\s*\d+|\d+\.\s+[A-ZÇĞİÖŞÜ\s]+)$/iu.test(uText) ||
        (p.style.toLowerCase().includes('heading') && uText.length < 80)
      ) {
        break;
      }

      // İçerik paragraflarını topla
      if (!p.isInsideTable && p.text.length > 15) {
        bibParagraphs.push(p);
      }
    }
  }

  const hasBibText = bibFound || /KAYNAKÇA|KAYNAKLAR|REFERENCES/i.test(fullText);

  let bibHangingIndentCm = 1.25;
  let bibLineSpacing = 1.0;
  let bibSpaceAfterPt = 6.0;
  let bibAlignment = 'justified';

  if (bibParagraphs.length > 0) {
    const bibHangingCounts: Record<number, number> = {};
    const bibSpacingCounts: Record<number, number> = {};
    const bibSpaceAfterCounts: Record<number, number> = {};
    const bibAlignCounts: Record<string, number> = {};

    bibParagraphs.forEach((bp) => {
      const hVal = bp.hangingCm > 0 ? bp.hangingCm : (bp.firstLineCm < 0 ? Math.abs(bp.firstLineCm) : 0);
      bibHangingCounts[hVal] = (bibHangingCounts[hVal] || 0) + 1;
      bibSpacingCounts[bp.lineSpacingMultiplier] = (bibSpacingCounts[bp.lineSpacingMultiplier] || 0) + 1;
      bibSpaceAfterCounts[bp.spaceAfterPt] = (bibSpaceAfterCounts[bp.spaceAfterPt] || 0) + 1;
      const alignVal = bp.alignment === 'both' ? 'justified' : bp.alignment;
      bibAlignCounts[alignVal] = (bibAlignCounts[alignVal] || 0) + 1;
    });

    bibHangingIndentCm = getDominant<number>(bibHangingCounts, 0);
    bibLineSpacing = getDominant<number>(bibSpacingCounts, 1.0);
    bibSpaceAfterPt = getDominant<number>(bibSpaceAfterCounts, 0);
    bibAlignment = getDominant<string>(bibAlignCounts, 'justified');
  }

  const detectedBibliography: DetectedBibliographyInfo = {
    count: bibParagraphs.length > 0 ? bibParagraphs.length : (hasBibText ? 1 : 0),
    hangingIndentCm: bibHangingIndentCm,
    lineSpacing: bibLineSpacing,
    spaceAfterPt: bibSpaceAfterPt,
    alignment: bibAlignment
  };

  const detectedBlockQuotes: DetectedBlockQuoteInfo = {
    count: detectedBlockQuotesList.length,
    fontSizePt: detectedBlockQuotesList[0]?.fontSizePt || (detectedFontSizePt > 10 ? detectedFontSizePt - 1 : 10),
    lineSpacing: 1.0,
    leftIndentCm: detectedBlockQuotesList[0]?.leftIndentCm || 1.0,
    italic: detectedBlockQuotesList[0]?.italic ?? false
  };

  return {
    text: fullText,
    fileInfo: {
      name: (fileOrBlob as File).name || 'document.docx',
      sizeKb: Math.round(((fileOrBlob as any).size ?? (fileOrBlob as any).byteLength ?? 0) / 1024),
      detectedFontFamily,
      detectedFontSizePt,
      detectedLineSpacing,
      detectedSpaceBeforePt,
      detectedSpaceAfterPt,
      detectedFirstLineIndentCm,
      detectedAlignment,
      detectedMarginsMm: margins,
      detectedPaperSize,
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
      pageNumbering: detectedPageNumbering
    }
  };
}
