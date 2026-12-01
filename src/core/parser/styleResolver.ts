import { SafeDOMParser } from './xmlParserShim';
import { TWIP_TO_CM, twipsToLineMultiplier } from './units';
import { getDirectChildElement } from './headingClassifier';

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

interface RawLineSpacingInfo {
  lineVal: number;
  lineRule: string;
}

function computeLineSpacingMultiplier(
  lineVal: number,
  lineRule: string,
  fontSizePt?: number
): number {
  if (lineRule === 'exact' || lineRule === 'atLeast') {
    const effectivePt = fontSizePt && fontSizePt > 0 ? fontSizePt : 12;
    const mult = Math.round((lineVal / (effectivePt * 20)) * 100) / 100;
    return mult === 0 ? 1.0 : mult;
  }
  return twipsToLineMultiplier(lineVal);
}

function parseBoolElement(parent: Element, tagName: string): boolean | undefined {
  // Read only direct children so <w:rPrChange> / <w:pPrChange> revision history is ignored
  const node = getDirectChildElement(parent, tagName);
  if (!node) return undefined;
  const val = node.getAttribute('w:val');
  if (val === '0' || val === 'false') return false;
  return true;
}

function parsePPrAttributes(
  pPr: Element | undefined | null,
  referenceFontSizePt?: number
): { props: Partial<StyleInfo>; rawLineSpacing?: RawLineSpacingInfo } {
  if (!pPr) return { props: {} };
  const result: Partial<StyleInfo> = {};
  let rawLineSpacing: RawLineSpacingInfo | undefined;

  const jc = getDirectChildElement(pPr, 'w:jc')?.getAttribute('w:val');
  if (jc) result.alignment = jc;

  const ind = getDirectChildElement(pPr, 'w:ind');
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

  const spacing = getDirectChildElement(pPr, 'w:spacing');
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
        rawLineSpacing = { lineVal, lineRule };
        result.lineSpacingMultiplier = computeLineSpacingMultiplier(
          lineVal,
          lineRule,
          referenceFontSizePt
        );
      }
    }
  }

  if (getDirectChildElement(pPr, 'w:pageBreakBefore')) {
    result.pageBreakBefore = parseBoolElement(pPr, 'w:pageBreakBefore');
  }

  const outlineNode = getDirectChildElement(pPr, 'w:outlineLvl');
  if (outlineNode) {
    const lvl = parseInt(outlineNode.getAttribute('w:val') || '', 10);
    if (!isNaN(lvl) && lvl >= 0 && lvl <= 8) {
      result.outlineLvl = lvl;
    }
  }

  return { props: result, rawLineSpacing };
}

export function parseStylesXml(
  stylesXmlStr: string | undefined,
  themeXmlStr?: string
): StyleResolver {
  const themeFonts = parseThemeFonts(themeXmlStr);
  const styleMap: Record<string, StyleInfo> = {};
  const styleTypes: Record<string, string> = {};
  const styleRawLineSpacing: Record<string, RawLineSpacingInfo> = {};
  let defaultRawLineSpacing: RawLineSpacingInfo | undefined;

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

    // 1. Parse <w:docDefaults> (both rPrDefault and pPrDefault) using direct children
    const docDefaults =
      getDirectChildElement(stylesDoc.documentElement, 'w:docDefaults') ||
      stylesDoc.getElementsByTagName('w:docDefaults')[0];
    if (docDefaults) {
      const rPrDefault = getDirectChildElement(docDefaults, 'w:rPrDefault');
      if (rPrDefault) {
        const defRPr = getDirectChildElement(rPrDefault, 'w:rPr') || rPrDefault;
        const defFonts = getDirectChildElement(defRPr, 'w:rFonts');
        const defFontName = extractFontFromRFonts(defFonts, themeFonts);
        if (defFontName) defaults.defaultFont = defFontName;

        const defSz =
          getDirectChildElement(defRPr, 'w:sz') ||
          getDirectChildElement(defRPr, 'w:szCs');
        if (defSz) {
          const parsed = parseInt(defSz.getAttribute('w:val') || '24', 10);
          if (!isNaN(parsed) && parsed > 0) {
            defaults.defaultFontSizePt = parsed / 2;
          }
        }
      }

      const pPrDefault = getDirectChildElement(docDefaults, 'w:pPrDefault');
      const defPPr = getDirectChildElement(pPrDefault, 'w:pPr');
      if (defPPr) {
        const { props: pAttrs, rawLineSpacing } = parsePPrAttributes(
          defPPr,
          defaults.defaultFontSizePt
        );
        defaultRawLineSpacing = rawLineSpacing;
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

    // 2. Build Style Dictionary (<w:style>) reading only direct children so <w:tblStylePr> and revision nodes are ignored
    const styles = Array.from(stylesDoc.getElementsByTagName('w:style'));
    styles.forEach((s) => {
      const styleId = s.getAttribute('w:styleId') || '';
      if (!styleId) return;

      const styleType = (s.getAttribute('w:type') || 'paragraph').toLowerCase();
      // Paragraph styles take precedence over non-paragraph (table/character/numbering) styles on styleId collision
      if (styleMap[styleId] && styleTypes[styleId] === 'paragraph' && styleType !== 'paragraph') {
        return;
      }

      const name = getDirectChildElement(s, 'w:name')?.getAttribute('w:val') || undefined;
      const basedOn = getDirectChildElement(s, 'w:basedOn')?.getAttribute('w:val') || undefined;

      const rPr = getDirectChildElement(s, 'w:rPr');
      let fontFamily: string | undefined;
      let fontSizePt: number | undefined;
      let bold: boolean | undefined;
      let italic: boolean | undefined;

      if (rPr) {
        const rf = getDirectChildElement(rPr, 'w:rFonts');
        fontFamily = extractFontFromRFonts(rf, themeFonts);

        const sz =
          getDirectChildElement(rPr, 'w:sz') ||
          getDirectChildElement(rPr, 'w:szCs');
        if (sz) {
          const parsed = parseInt(sz.getAttribute('w:val') || '', 10);
          if (!isNaN(parsed) && parsed > 0) {
            fontSizePt = parsed / 2;
          }
        }

        bold = parseBoolElement(rPr, 'w:b');
        italic = parseBoolElement(rPr, 'w:i');
      }

      const pPr = getDirectChildElement(s, 'w:pPr');
      const { props: pPrProps, rawLineSpacing } = parsePPrAttributes(
        pPr,
        fontSizePt ?? defaults.defaultFontSizePt
      );

      styleTypes[styleId] = styleType;
      if (rawLineSpacing) {
        styleRawLineSpacing[styleId] = rawLineSpacing;
      } else {
        delete styleRawLineSpacing[styleId];
      }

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

    const resolvedFontSizePt = pick('fontSizePt') ?? defaults.defaultFontSizePt;

    // Resolve exact/atLeast line spacing against the chain's resolved fontSizePt
    let resolvedLineSpacing = defaults.defaultLineSpacingMultiplier;
    const spacingOwner = chain.find((item) => item.lineSpacingMultiplier !== undefined);
    if (spacingOwner) {
      const raw = styleRawLineSpacing[spacingOwner.styleId];
      resolvedLineSpacing =
        raw && (raw.lineRule === 'exact' || raw.lineRule === 'atLeast')
          ? computeLineSpacingMultiplier(raw.lineVal, raw.lineRule, resolvedFontSizePt)
          : spacingOwner.lineSpacingMultiplier!;
    } else if (
      defaultRawLineSpacing &&
      (defaultRawLineSpacing.lineRule === 'exact' ||
        defaultRawLineSpacing.lineRule === 'atLeast')
    ) {
      resolvedLineSpacing = computeLineSpacingMultiplier(
        defaultRawLineSpacing.lineVal,
        defaultRawLineSpacing.lineRule,
        resolvedFontSizePt
      );
    }

    const resolved: ResolvedStyleProperties = {
      name: chain[0]?.name,
      fontFamily: pick('fontFamily') ?? defaults.defaultFont,
      fontSizePt: resolvedFontSizePt,
      bold: pick('bold') ?? false,
      italic: pick('italic') ?? false,
      alignment: pick('alignment') ?? defaults.defaultAlignment,
      firstLineCm: pick('firstLineCm') ?? defaults.defaultFirstLineCm,
      hangingCm: pick('hangingCm') ?? defaults.defaultHangingCm,
      leftIndentCm: pick('leftIndentCm') ?? defaults.defaultLeftIndentCm,
      spaceBeforePt: pick('spaceBeforePt') ?? defaults.defaultSpaceBeforePt,
      spaceAfterPt: pick('spaceAfterPt') ?? defaults.defaultSpaceAfterPt,
      lineSpacingMultiplier: resolvedLineSpacing,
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
