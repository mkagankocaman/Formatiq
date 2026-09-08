import { SafeDOMParser } from './xmlParserShim';

export interface StyleInfo {
  fontFamily?: string;
  fontSizePt?: number;
  basedOn?: string;
}

export interface DocumentDefaults {
  defaultFont: string;
  defaultFontSizePt: number;
}

export interface StyleResolver {
  styleMap: Record<string, StyleInfo>;
  defaults: DocumentDefaults;
  resolveStyleProperties: (styleId: string) => { fontFamily: string; fontSizePt: number };
}

export function parseStylesXml(stylesXmlStr: string | undefined): StyleResolver {
  const styleMap: Record<string, StyleInfo> = {};
  let defaultFont = 'Times New Roman';
  let defaultFontSizePt = 12;

  if (stylesXmlStr) {
    const parser = new SafeDOMParser();
    const stylesDoc = parser.parseFromString(stylesXmlStr, 'text/xml');

    // Check docDefaults -> rPrDefault -> rPr -> rFonts / sz
    const docDefaults = stylesDoc.getElementsByTagName('w:docDefaults')[0];
    if (docDefaults) {
      const defFonts = docDefaults.getElementsByTagName('w:rFonts')[0];
      const defFontName =
        defFonts?.getAttribute('w:ascii') ||
        defFonts?.getAttribute('w:hAnsi') ||
        defFonts?.getAttribute('w:cs');
      if (defFontName) defaultFont = defFontName;

      const defSz =
        docDefaults.getElementsByTagName('w:sz')[0] ||
        docDefaults.getElementsByTagName('w:szCs')[0];
      if (defSz) {
        const parsed = parseInt(defSz.getAttribute('w:val') || '24', 10);
        if (!isNaN(parsed) && parsed > 0) {
          defaultFontSizePt = parsed / 2;
        }
      }
    }

    // Build Style Dictionary
    const styles = Array.from(stylesDoc.getElementsByTagName('w:style'));
    styles.forEach((s) => {
      const styleId = s.getAttribute('w:styleId') || '';
      if (!styleId) return;

      const rPr = s.getElementsByTagName('w:rPr')[0];
      let sFont: string | undefined;
      let sSize: number | undefined;

      if (rPr) {
        const rf = rPr.getElementsByTagName('w:rFonts')[0];
        sFont =
          rf?.getAttribute('w:ascii') ||
          rf?.getAttribute('w:hAnsi') ||
          rf?.getAttribute('w:cs') ||
          undefined;

        const sz =
          rPr.getElementsByTagName('w:sz')[0] ||
          rPr.getElementsByTagName('w:szCs')[0];
        if (sz) {
          const parsed = parseInt(sz.getAttribute('w:val') || '', 10);
          if (!isNaN(parsed) && parsed > 0) {
            sSize = parsed / 2;
          }
        }
      }

      const basedOn =
        s.getElementsByTagName('w:basedOn')[0]?.getAttribute('w:val') || undefined;

      styleMap[styleId] = {
        fontFamily: sFont,
        fontSizePt: sSize,
        basedOn,
      };
    });
  }

  const styleResolutionCache = new Map<string, { fontFamily: string; fontSizePt: number }>();

  const resolveStyleProperties = (styleId: string): { fontFamily: string; fontSizePt: number } => {
    const cached = styleResolutionCache.get(styleId);
    if (cached) return cached;

    let currentId: string | undefined = styleId;
    let resolvedFont: string | undefined;
    let resolvedSize: number | undefined;
    let depth = 0;

    while (currentId && depth < 10) {
      const style = styleMap[currentId];
      if (style) {
        if (!resolvedFont && style.fontFamily) resolvedFont = style.fontFamily;
        if (resolvedSize === undefined && style.fontSizePt !== undefined)
          resolvedSize = style.fontSizePt;
        if (resolvedFont && resolvedSize !== undefined) break;
        currentId = style.basedOn;
      } else {
        break;
      }
      depth++;
    }

    // Check Normal style if still not resolved
    if ((!resolvedFont || resolvedSize === undefined) && styleMap['Normal']) {
      if (!resolvedFont && styleMap['Normal'].fontFamily)
        resolvedFont = styleMap['Normal'].fontFamily;
      if (resolvedSize === undefined && styleMap['Normal'].fontSizePt !== undefined)
        resolvedSize = styleMap['Normal'].fontSizePt;
    }

    const result = {
      fontFamily: resolvedFont || defaultFont,
      fontSizePt: resolvedSize !== undefined ? resolvedSize : defaultFontSizePt,
    };

    styleResolutionCache.set(styleId, result);
    return result;
  };

  return {
    styleMap,
    defaults: { defaultFont, defaultFontSizePt },
    resolveStyleProperties,
  };
}
