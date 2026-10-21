import { SafeDOMParser } from './xmlParserShim';
import { TWIP_TO_CM, twipsToLineMultiplier } from './units';

export interface ThemeFonts {
  major: string;
  minor: string;
}

export interface StyleInfo {
  styleId: string;
  name?: string;
  basedOn?: string;
  fontFamily?: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  alignment?: string;
  firstLineCm?: number;
  hangingCm?: number;
  leftIndentCm?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  lineSpacingMultiplier?: number;
  pageBreakBefore?: boolean;
  outlineLvl?: number;
}

export interface ResolvedStyleProperties {
  name?: string;
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  alignment: string;
  firstLineCm: number;
  hangingCm: number;
  leftIndentCm: number;
  spaceBeforePt: number;
  spaceAfterPt: number;
  lineSpacingMultiplier: number;
  pageBreakBefore: boolean;
  outlineLvl?: number;
}

export interface DocumentDefaults {
  defaultFont: string;
  defaultFontSizePt: number;
  defaultAlignment: string;
  defaultFirstLineCm: number;
  defaultHangingCm: number;
  defaultLeftIndentCm: number;
  defaultSpaceBeforePt: number;
  defaultSpaceAfterPt: number;
  defaultLineSpacingMultiplier: number;
  themeFonts: ThemeFonts;
}

export interface StyleResolver {
  styleMap: Record<string, StyleInfo>;
  defaults: DocumentDefaults;
  resolveStyleProperties: (styleId: string) => ResolvedStyleProperties;
  resolveThemeFont: (themeAttr?: string | null) => string | undefined;
}

/**
 * Extracts major (heading) and minor (body) Latin font families from word/theme/theme1.xml.
 */
export function parseThemeFonts(themeXmlStr?: string): ThemeFonts {
  const themeFonts: ThemeFonts = {
    major: 'Calibri Light',
    minor: 'Calibri',
  };

  if (!themeXmlStr) return themeFonts;

  try {
    const parser = new SafeDOMParser();
    const themeDoc = parser.parseFromString(themeXmlStr, 'text/xml');

    const majorFontNode = themeDoc.getElementsByTagName('a:majorFont')[0];
    const majorLatin = majorFontNode?.getElementsByTagName('a:latin')[0]?.getAttribute('typeface');
    if (majorLatin) themeFonts.major = majorLatin;

    const minorFontNode = themeDoc.getElementsByTagName('a:minorFont')[0];
    const minorLatin = minorFontNode?.getElementsByTagName('a:latin')[0]?.getAttribute('typeface');
    if (minorLatin) themeFonts.minor = minorLatin;
  } catch {
    // Keep standard Office theme fallbacks on malformed XML
  }

  return themeFonts;
}

/**
 * Resolves a font family from a <w:rFonts> element, prioritizing explicit attributes
 * (w:ascii, w:hAnsi, w:cs) and falling back to theme references (w:asciiTheme, w:hAnsiTheme).
 */
export function extractFontFromRFonts(
  rFonts: Element | undefined | null,
  themeFonts: ThemeFonts
): string | undefined {
  if (!rFonts) return undefined;

  const explicit =
    rFonts.getAttribute('w:ascii') ||
    rFonts.getAttribute('w:hAnsi') ||
    rFonts.getAttribute('w:cs');
  if (explicit) return explicit;

  const themeAttr =
    rFonts.getAttribute('w:asciiTheme') ||
    rFonts.getAttribute('w:hAnsiTheme') ||
    rFonts.getAttribute('w:cstheme');
  if (themeAttr) {
    if (themeAttr.toLowerCase().startsWith('major')) return themeFonts.major;
    if (themeAttr.toLowerCase().startsWith('minor')) return themeFonts.minor;
  }

  return undefined;
}

function parseBoolElement(parent: Element, tagName: string): boolean | undefined {
  const node = parent.getElementsByTagName(tagName)[0];
  if (!node) return undefined;
  const val = node.getAttribute('w:val');
  if (val === '0' || val === 'false') return false;
  return true;
}

function parsePPrAttributes(pPr: Element | undefined): Partial<StyleInfo> {
  if (!pPr) return {};
  const result: Partial<StyleInfo> = {};

  const jc = pPr.getElementsByTagName('w:jc')[0]?.getAttribute('w:val');
  if (jc) result.alignment = jc;

  const ind = pPr.getElementsByTagName('w:ind')[0];
  if (ind) {
    const firstLineAttr = ind.getAttribute('w:firstLine');
    if (firstLineAttr !== null && firstLineAttr !== '') {
      const twips = parseInt(firstLineAttr, 10);
      if (!isNaN(twips)) result.firstLineCm = Math.round(twips * TWIP_TO_CM * 100) / 100;
    }
    const hangingAttr = ind.getAttribute('w:hanging');
    if (hangingAttr !== null && hangingAttr !== '') {
      const twips = parseInt(hangingAttr, 10);
      if (!isNaN(twips)) result.hangingCm = Math.round(twips * TWIP_TO_CM * 100) / 100;
    }
    const leftAttr = ind.getAttribute('w:left') || ind.getAttribute('w:start');
    if (leftAttr !== null && leftAttr !== '') {
      const twips = parseInt(leftAttr, 10);
      if (!isNaN(twips)) result.leftIndentCm = Math.round(twips * TWIP_TO_CM * 100) / 100;
    }
  }

  const spacing = pPr.getElementsByTagName('w:spacing')[0];
  if (spacing) {
    const beforeAttr = spacing.getAttribute('w:before');
    if (beforeAttr !== null && beforeAttr !== '') {
      const twips = parseInt(beforeAttr, 10);
      if (!isNaN(twips)) result.spaceBeforePt = Math.round((twips / 20) * 10) / 10;
    }
    const afterAttr = spacing.getAttribute('w:after');
    if (afterAttr !== null && afterAttr !== '') {
      const twips = parseInt(afterAttr, 10);
      if (!isNaN(twips)) result.spaceAfterPt = Math.round((twips / 20) * 10) / 10;
    }
    const lineAttr = spacing.getAttribute('w:line');
    if (lineAttr !== null && lineAttr !== '') {
      const lineVal = parseInt(lineAttr, 10);
      const lineRule = spacing.getAttribute('w:lineRule') || 'auto';
      if (!isNaN(lineVal) && lineVal > 0) {
        result.lineSpacingMultiplier =
          lineRule === 'exact' || lineRule === 'atLeast'
            ? Math.round((lineVal / 240) * 100) / 100
            : twipsToLineMultiplier(lineVal);
      }
    }
  }

  if (pPr.getElementsByTagName('w:pageBreakBefore').length > 0) {
    result.pageBreakBefore = parseBoolElement(pPr, 'w:pageBreakBefore');
  }

  const outlineNode = pPr.getElementsByTagName('w:outlineLvl')[0];
  if (outlineNode) {
    const lvl = parseInt(outlineNode.getAttribute('w:val') || '', 10);
    if (!isNaN(lvl) && lvl >= 0 && lvl <= 8) {
      result.outlineLvl = lvl;
    }
  }

  return result;
}

export function parseStylesXml(
  stylesXmlStr: string | undefined,
  themeXmlStr?: string
): StyleResolver {
  const themeFonts = parseThemeFonts(themeXmlStr);
  const styleMap: Record<string, StyleInfo> = {};

  const defaults: DocumentDefaults = {
    defaultFont: 'Times New Roman',
    defaultFontSizePt: 12,
    defaultAlignment: 'left',
    defaultFirstLineCm: 0,
    defaultHangingCm: 0,
    defaultLeftIndentCm: 0,
    defaultSpaceBeforePt: 0,
    defaultSpaceAfterPt: 0,
    defaultLineSpacingMultiplier: 1.0,
    themeFonts,
  };

  if (stylesXmlStr) {
    const parser = new SafeDOMParser();
    const stylesDoc = parser.parseFromString(stylesXmlStr, 'text/xml');

    // 1. Parse <w:docDefaults> (both rPrDefault and pPrDefault)
    const docDefaults = stylesDoc.getElementsByTagName('w:docDefaults')[0];
    if (docDefaults) {
      const rPrDefault = docDefaults.getElementsByTagName('w:rPrDefault')[0];
      if (rPrDefault) {
        const defFonts = rPrDefault.getElementsByTagName('w:rFonts')[0];
        const defFontName = extractFontFromRFonts(defFonts, themeFonts);
        if (defFontName) defaults.defaultFont = defFontName;

        const defSz =
          rPrDefault.getElementsByTagName('w:sz')[0] ||
          rPrDefault.getElementsByTagName('w:szCs')[0];
        if (defSz) {
          const parsed = parseInt(defSz.getAttribute('w:val') || '24', 10);
          if (!isNaN(parsed) && parsed > 0) {
            defaults.defaultFontSizePt = parsed / 2;
          }
        }
      }

      const pPrDefault = docDefaults.getElementsByTagName('w:pPrDefault')[0];
      const defPPr = pPrDefault?.getElementsByTagName('w:pPr')[0];
      if (defPPr) {
        const pAttrs = parsePPrAttributes(defPPr);
        if (pAttrs.alignment !== undefined) defaults.defaultAlignment = pAttrs.alignment;
        if (pAttrs.firstLineCm !== undefined) defaults.defaultFirstLineCm = pAttrs.firstLineCm;
        if (pAttrs.hangingCm !== undefined) defaults.defaultHangingCm = pAttrs.hangingCm;
        if (pAttrs.leftIndentCm !== undefined) defaults.defaultLeftIndentCm = pAttrs.leftIndentCm;
        if (pAttrs.spaceBeforePt !== undefined) defaults.defaultSpaceBeforePt = pAttrs.spaceBeforePt;
        if (pAttrs.spaceAfterPt !== undefined) defaults.defaultSpaceAfterPt = pAttrs.spaceAfterPt;
        if (pAttrs.lineSpacingMultiplier !== undefined) {
          defaults.defaultLineSpacingMultiplier = pAttrs.lineSpacingMultiplier;
        }
      }
    }

    // 2. Build Style Dictionary (<w:style>)
    const styles = Array.from(stylesDoc.getElementsByTagName('w:style'));
    styles.forEach((s) => {
      const styleId = s.getAttribute('w:styleId') || '';
      if (!styleId) return;

      const name = s.getElementsByTagName('w:name')[0]?.getAttribute('w:val') || undefined;
      const basedOn = s.getElementsByTagName('w:basedOn')[0]?.getAttribute('w:val') || undefined;

      const rPr = s.getElementsByTagName('w:rPr')[0];
      let fontFamily: string | undefined;
      let fontSizePt: number | undefined;
      let bold: boolean | undefined;
      let italic: boolean | undefined;

      if (rPr) {
        const rf = rPr.getElementsByTagName('w:rFonts')[0];
        fontFamily = extractFontFromRFonts(rf, themeFonts);

        const sz =
          rPr.getElementsByTagName('w:sz')[0] ||
          rPr.getElementsByTagName('w:szCs')[0];
        if (sz) {
          const parsed = parseInt(sz.getAttribute('w:val') || '', 10);
          if (!isNaN(parsed) && parsed > 0) {
            fontSizePt = parsed / 2;
          }
        }

        bold = parseBoolElement(rPr, 'w:b');
        italic = parseBoolElement(rPr, 'w:i');
      }

      const pPr = s.getElementsByTagName('w:pPr')[0];
      const pPrProps = parsePPrAttributes(pPr);

      styleMap[styleId] = {
        styleId,
        name,
        basedOn,
        fontFamily,
        fontSizePt,
        bold,
        italic,
        ...pPrProps,
      };
    });
  }

  const styleResolutionCache = new Map<string, ResolvedStyleProperties>();

  const resolveStyleProperties = (styleId: string): ResolvedStyleProperties => {
    const cached = styleResolutionCache.get(styleId);
    if (cached) return cached;

    const visited = new Set<string>();
    const chain: StyleInfo[] = [];

    let currentId: string | undefined = styleId;
    while (currentId && !visited.has(currentId) && chain.length < 12) {
      visited.add(currentId);
      const style = styleMap[currentId];
      if (!style) break;
      chain.push(style);
      currentId = style.basedOn;
    }

    // If Normal style was not in the inheritance chain, append it as the base fallback before docDefaults
    if (!visited.has('Normal') && styleMap['Normal']) {
      chain.push(styleMap['Normal']);
    }

    const pick = <K extends keyof StyleInfo>(key: K): StyleInfo[K] => {
      for (const item of chain) {
        if (item[key] !== undefined) return item[key];
      }
      return undefined;
    };

    const resolved: ResolvedStyleProperties = {
      name: chain[0]?.name,
      fontFamily: pick('fontFamily') ?? defaults.defaultFont,
      fontSizePt: pick('fontSizePt') ?? defaults.defaultFontSizePt,
      bold: pick('bold') ?? false,
      italic: pick('italic') ?? false,
      alignment: pick('alignment') ?? defaults.defaultAlignment,
      firstLineCm: pick('firstLineCm') ?? defaults.defaultFirstLineCm,
      hangingCm: pick('hangingCm') ?? defaults.defaultHangingCm,
      leftIndentCm: pick('leftIndentCm') ?? defaults.defaultLeftIndentCm,
      spaceBeforePt: pick('spaceBeforePt') ?? defaults.defaultSpaceBeforePt,
      spaceAfterPt: pick('spaceAfterPt') ?? defaults.defaultSpaceAfterPt,
      lineSpacingMultiplier:
        pick('lineSpacingMultiplier') ?? defaults.defaultLineSpacingMultiplier,
      pageBreakBefore: pick('pageBreakBefore') ?? false,
      outlineLvl: pick('outlineLvl'),
    };

    styleResolutionCache.set(styleId, resolved);
    return resolved;
  };

  const resolveThemeFont = (themeAttr?: string | null): string | undefined => {
    if (!themeAttr) return undefined;
    if (themeAttr.toLowerCase().startsWith('major')) return themeFonts.major;
    if (themeAttr.toLowerCase().startsWith('minor')) return themeFonts.minor;
    return undefined;
  };

  return {
    styleMap,
    defaults,
    resolveStyleProperties,
    resolveThemeFont,
  };
}
