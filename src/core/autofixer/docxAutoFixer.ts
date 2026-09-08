import { DocxZip } from '../parser/DocxZip';
import { SafeDOMParser, SafeXMLSerializer } from '../parser/xmlParserShim';
import { InstituteRules, SampleDocument } from '../../types/thesis';
import { generateDocxBlob } from '../exporter/docxSampleExporter';
import { MM_TO_TWIP, CM_TO_TWIP } from '../parser/units';
import {
  isValidValue,
  hasValidAllowed,
  getOrCreateChild,
  getOrCreateChildInPPr,
  ensurePPrFirst,
  toTurkishUpper
} from './xmlHelpers';

export interface AutoFixResult {
  fixedBlob: Blob;
  appliedFixes: string[];
  fixedFileName: string;
  originalFileName: string;
}

export async function autoFixDocxWithRules(
  fileOrBlobOrSample: File | Blob | SampleDocument,
  rules: InstituteRules,
  customFileName?: string
): Promise<AutoFixResult> {
  const appliedFixes: string[] = [];
  const meta = rules.institute_metadata;
  const originalFileName =
    (fileOrBlobOrSample as File).name ||
    (fileOrBlobOrSample as SampleDocument).title ||
    customFileName ||
    'tez_belgesi.docx';

  // If input is a SampleDocument, first generate its base blob
  let baseBlob: Blob;
  if ('contentText' in fileOrBlobOrSample && 'simulatedStats' in fileOrBlobOrSample) {
    baseBlob = await generateDocxBlob(fileOrBlobOrSample as SampleDocument);
  } else {
    baseBlob = fileOrBlobOrSample as Blob;
  }

  const zip = await DocxZip.loadAsync(baseBlob);
  const parser = new SafeDOMParser();
  const serializer = new SafeXMLSerializer();

  // Determine Target Font Family
  const targetFont =
    (hasValidAllowed(rules.typography.allowed_font_families) &&
      rules.typography.allowed_font_families?.[0]) ||
    (hasValidAllowed(rules.typography.body_text.font_family.allowed) &&
      rules.typography.body_text.font_family.allowed?.[0]) ||
    null;

  // Determine Target Body Font Size
  const targetFontSizePt = isValidValue(rules.typography.body_text.size_pt.exact)
    ? rules.typography.body_text.size_pt.exact
    : isValidValue(rules.typography.body_text.size_pt.min)
    ? rules.typography.body_text.size_pt.min
    : null;
  const targetFontSizeHalfPt = targetFontSizePt ? Math.round(targetFontSizePt * 2) : null;

  // Determine Target Line Spacing
  const targetLineSpacing = isValidValue(
    rules.typography.body_text.line_spacing_value.exact
  )
    ? rules.typography.body_text.line_spacing_value.exact
    : null;
  const targetLineTwips = targetLineSpacing
    ? Math.round(targetLineSpacing * 240)
    : null;

  // Determine Target Paragraph Spacing
  const targetSpaceBeforePt = isValidValue(
    rules.typography.body_text.space_before_pt.exact
  )
    ? rules.typography.body_text.space_before_pt.exact
    : null;
  const targetSpaceBeforeTwips =
    targetSpaceBeforePt !== null ? Math.round(targetSpaceBeforePt * 20) : null;

  const targetSpaceAfterPt = isValidValue(
    rules.typography.body_text.space_after_pt.exact
  )
    ? rules.typography.body_text.space_after_pt.exact
    : null;
  const targetSpaceAfterTwips =
    targetSpaceAfterPt !== null ? Math.round(targetSpaceAfterPt * 20) : null;

  // Determine Target First Line Indent
  const targetFirstLineCm = isValidValue(
    rules.typography.body_text.first_line_indent_cm.exact
  )
    ? rules.typography.body_text.first_line_indent_cm.exact
    : null;
  const targetFirstLineTwips =
    targetFirstLineCm !== null ? Math.round(targetFirstLineCm * CM_TO_TWIP) : null;

  // Determine Target Body Alignment
  const bodyAlignAllowed = rules.typography.body_text.alignment?.allowed;
  const targetBodyAlign =
    hasValidAllowed(bodyAlignAllowed) && bodyAlignAllowed
      ? bodyAlignAllowed[0]
      : null;

  // Determine Target Margins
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

  // Determine Target Paper Size
  const paperAllowed = rules.page_setup.paper_size?.allowed;
  const targetPaper = hasValidAllowed(paperAllowed) ? paperAllowed[0].toUpperCase() : null;

  // 1. ================= PAGE MARGINS & SETUP (<w:pgMar>, <w:pgSz>) =================
  const docFile = zip.file('word/document.xml') || zip.file(/^word\/document\.xml$/i)[0];
  const docXmlStr = await docFile?.async('text');
  if (!docXmlStr) {
    throw new Error('Geçerli bir DOCX belgesi bulunamadı (word/document.xml eksik).');
  }

  const xmlDoc = parser.parseFromString(docXmlStr, 'text/xml');

  // Update Section Properties for margins and paper size
  const sectPrNodes = Array.from(xmlDoc.getElementsByTagName('w:sectPr'));
  sectPrNodes.forEach((sectPr) => {
    if (targetPaper === 'A4') {
      const pgSz = getOrCreateChild(xmlDoc, sectPr, 'w:pgSz');
      pgSz.setAttribute('w:w', '11906');
      pgSz.setAttribute('w:h', '16838');
    }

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
  });

  const marginsUpdatedParts: string[] = [];
  if (targetLeftMm !== null)
    marginsUpdatedParts.push(`Sol ${targetLeftMm} mm (${(targetLeftMm / 10).toFixed(1)} cm)`);
  if (targetRightMm !== null) marginsUpdatedParts.push(`Sağ ${targetRightMm} mm`);
  if (targetTopMm !== null) marginsUpdatedParts.push(`Üst ${targetTopMm} mm`);
  if (targetBottomMm !== null) marginsUpdatedParts.push(`Alt ${targetBottomMm} mm`);

  if (marginsUpdatedParts.length > 0) {
    appliedFixes.push(
      `Sayfa Kenar Boşlukları: ${marginsUpdatedParts.join(', ')} olarak eşitlendi.`
    );
  }
  if (targetPaper === 'A4') {
    appliedFixes.push('Sayfa Boyutu: A4 (210 x 297 mm) standardına uyarlandı.');
  }

  // 2. ================= STYLES DEFINITION (word/styles.xml) =================
  const stylesFile = zip.file('word/styles.xml') || zip.file(/^word\/styles\.xml$/i)[0];
  const stylesXmlStr = await stylesFile?.async('text');
  let stylesDoc: Document | null = null;
  if (stylesXmlStr) {
    stylesDoc = parser.parseFromString(stylesXmlStr, 'text/xml');

    // Update <w:docDefaults> font and size if specified
    const docDefaults = stylesDoc.getElementsByTagName('w:docDefaults')[0];
    if (docDefaults) {
      const rPrDefault = getOrCreateChild(stylesDoc, docDefaults, 'w:rPrDefault');
      const rPr = getOrCreateChild(stylesDoc, rPrDefault, 'w:rPr');

      if (targetFont) {
        const rFonts = getOrCreateChild(stylesDoc, rPr, 'w:rFonts');
        rFonts.setAttribute('w:ascii', targetFont);
        rFonts.setAttribute('w:hAnsi', targetFont);
        rFonts.setAttribute('w:cs', targetFont);
      }

      if (targetFontSizeHalfPt !== null) {
        const sz = getOrCreateChild(stylesDoc, rPr, 'w:sz');
        sz.setAttribute('w:val', String(targetFontSizeHalfPt));
        const szCs = getOrCreateChild(stylesDoc, rPr, 'w:szCs');
        szCs.setAttribute('w:val', String(targetFontSizeHalfPt));
      }
    }

    // Update Normal and Body styles
    const styles = Array.from(stylesDoc.getElementsByTagName('w:style'));
    styles.forEach((s) => {
      const styleId = (s.getAttribute('w:styleId') || '').toLowerCase();
      if (
        styleId === 'normal' ||
        styleId === 'bodytext' ||
        styleId === 'paragraf' ||
        styleId === 'metin'
      ) {
        const rPr = getOrCreateChild(stylesDoc, s, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(stylesDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
          rf.setAttribute('w:cs', targetFont);
        }

        if (targetFontSizeHalfPt !== null) {
          const sz = getOrCreateChild(stylesDoc, rPr, 'w:sz');
          sz.setAttribute('w:val', String(targetFontSizeHalfPt));
        }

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

        if (targetBodyAlign === 'justified' || targetBodyAlign === 'both') {
          const jc = getOrCreateChildInPPr(stylesDoc, pPr, 'w:jc');
          jc.setAttribute('w:val', 'both');
        }
      }

      // Heading 1 style
      if (styleId === 'heading1' || styleId === 'baslik1') {
        const l1Rule = rules.heading_system?.levels?.level_1;
        if (l1Rule) {
          const rPr = getOrCreateChild(stylesDoc, s, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(stylesDoc, rPr, 'w:rFonts');
            rf.setAttribute('w:ascii', targetFont);
            rf.setAttribute('w:hAnsi', targetFont);
          }
          if (l1Rule.bold?.exact !== false) {
            getOrCreateChild(stylesDoc, rPr, 'w:b');
          }

          if (isValidValue(l1Rule.size_pt?.exact)) {
            const l1SizeHalfPt = Math.round(l1Rule.size_pt.exact * 2);
            const sz = getOrCreateChild(stylesDoc, rPr, 'w:sz');
            sz.setAttribute('w:val', String(l1SizeHalfPt));
          }

          if (hasValidAllowed(l1Rule.alignment?.allowed)) {
            const l1Align = l1Rule.alignment.allowed[0];
            const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
            const jc = getOrCreateChildInPPr(stylesDoc, pPr, 'w:jc');
            jc.setAttribute(
              'w:val',
              l1Align === 'center' ? 'center' : l1Align === 'right' ? 'right' : 'left'
            );
          }
        }
      }

      // Heading 2 style
      if (styleId === 'heading2' || styleId === 'baslik2') {
        const l2Rule = rules.heading_system?.levels?.level_2;
        if (l2Rule) {
          const rPr = getOrCreateChild(stylesDoc, s, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(stylesDoc, rPr, 'w:rFonts');
            rf.setAttribute('w:ascii', targetFont);
            rf.setAttribute('w:hAnsi', targetFont);
          }
          if (l2Rule.bold?.exact !== false) {
            getOrCreateChild(stylesDoc, rPr, 'w:b');
          }

          if (isValidValue(l2Rule.size_pt?.exact)) {
            const l2SizeHalfPt = Math.round(l2Rule.size_pt.exact * 2);
            const sz = getOrCreateChild(stylesDoc, rPr, 'w:sz');
            sz.setAttribute('w:val', String(l2SizeHalfPt));
          }

          if (hasValidAllowed(l2Rule.alignment?.allowed)) {
            const l2Align = l2Rule.alignment.allowed[0];
            const pPr = getOrCreateChild(stylesDoc, s, 'w:pPr');
            const jc = getOrCreateChildInPPr(stylesDoc, pPr, 'w:jc');
            jc.setAttribute(
              'w:val',
              l2Align === 'center' ? 'center' : l2Align === 'right' ? 'right' : 'left'
            );
          }
        }
      }
    });

    zip.file('word/styles.xml', serializer.serializeToString(stylesDoc));

    const styleDetails: string[] = [];
    if (targetFont) styleDetails.push(targetFont);
    if (targetFontSizePt) styleDetails.push(`${targetFontSizePt} pt`);
    if (targetLineSpacing) styleDetails.push(`${targetLineSpacing} satır aralığı`);
    if (targetSpaceBeforePt !== null || targetSpaceAfterPt !== null) {
      styleDetails.push(
        `${targetSpaceBeforePt ?? 0} pt önce / ${targetSpaceAfterPt ?? 0} pt sonra boşluk`
      );
    }
    if (styleDetails.length > 0) {
      appliedFixes.push(`Ana Metin Stilleri: ${styleDetails.join(', ')} olarak güncellendi.`);
    }
  }

  // 3. ================= PARAGRAPHS & HEADINGS IN DOCUMENT =================
  const paragraphNodes = Array.from(xmlDoc.getElementsByTagName('w:p'));
  let headingsFixedCount = 0;
  let bodyParagraphsFixedCount = 0;
  let isInBibliographySection = false;

  paragraphNodes.forEach((p) => {
    let parent: Node | null = p.parentNode;
    let isInsideTable = false;
    while (parent) {
      if (parent.nodeName === 'w:tbl' || parent.nodeName === 'tbl') {
        isInsideTable = true;
        break;
      }
      parent = parent.parentNode;
    }

    const pPr = getOrCreateChild(xmlDoc, p, 'w:pPr');
    ensurePPrFirst(p, pPr);
    const pStyle = pPr.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
    const runs = Array.from(p.getElementsByTagName('w:r'));

    const jcNode = pPr.getElementsByTagName('w:jc')[0];
    const existingAlignment = jcNode?.getAttribute('w:val') || '';

    let pText = '';
    runs.forEach((r) => {
      const ts = r.getElementsByTagName('w:t');
      for (let t = 0; t < ts.length; t++) {
        pText += ts[t].textContent || '';
      }
    });
    pText = pText.trim();

    if (!pText) return;

    const isCoverOrTitleElement =
      existingAlignment === 'center' ||
      existingAlignment === 'right' ||
      /^(T\.C\.|[A-ZÇĞİÖŞÜ\s]+ÜNİVERSİTESİ|[A-ZÇĞİÖŞÜ\s]+ENSTİTÜSÜ|YÜKSEK LİSANS TEZİ|DOKTORA TEZİ|DANIŞMAN|JÜRİ ÜYELERİ|İMZA|İTHAF|TEŞEKKÜR)/i.test(
        pText
      );

    const isTableCaption = /^(Tablo|Table)\s+\d+[\.\d]*\s*[:\.]/i.test(pText);
    const isFigureCaption = /^(Şekil|Sekil|Figure)\s+\d+[\.\d]*\s*[:\.]/i.test(pText);

    const isL1 =
      !isInsideTable &&
      (/heading\s*1|ba[sş]l[iı]k\s*1/i.test(pStyle) ||
        (/^(BÖLÜM\s+[IVXLCDM\d]+|\d+\.\s+[A-ZÇĞİÖŞÜ\s]+|KAYNAKÇA|KAYNAKLAR|REFERENCES|BIBLIOGRAPHY|ÖZET|ABSTRACT|İÇİNDEKİLER|TABLOLAR LİSTESİ|ŞEKİLLER LİSTESİ|KISALTMALAR|EKLER|EK\s*[\d\.]+|ÖZGEÇMİŞ|CURRICULUM\s*VITAE)/i.test(
          pText
        ) &&
          pText.length < 100));

    const isL2 =
      !isInsideTable &&
      !isL1 &&
      (/heading\s*2|ba[sş]l[iı]k\s*2/i.test(pStyle) ||
        (/^(\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText) && pText.length < 120));

    const isL3 =
      !isInsideTable &&
      !isL1 &&
      !isL2 &&
      (/heading\s*3|ba[sş]l[iı]k\s*3/i.test(pStyle) ||
        (/^(\d+\.\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText) && pText.length < 120));

    const isL4 =
      !isInsideTable &&
      !isL1 &&
      !isL2 &&
      !isL3 &&
      (/heading\s*4|ba[sş]l[iı]k\s*4/i.test(pStyle) ||
        (/^(\d+\.\d+\.\d+\.\d+\.?\s+[A-ZÇĞİÖŞÜa-zçğıöşü])/i.test(pText) && pText.length < 120));

    if (isL1) {
      headingsFixedCount++;
      const isBibHeading =
        /^(KAYNAK(ÇA|LAR)|REFERENCES|BIBLIOGRAPHY)/i.test(pText) || /kaynak/i.test(pStyle);
      isInBibliographySection = isBibHeading;

      const l1Rule = rules.heading_system?.levels?.level_1;

      if (l1Rule && hasValidAllowed(l1Rule.alignment?.allowed)) {
        const l1Align = l1Rule.alignment.allowed[0];
        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute(
          'w:val',
          l1Align === 'center' ? 'center' : l1Align === 'right' ? 'right' : 'left'
        );
      }

      const l1BeforeTwips = isValidValue(l1Rule?.space_before_pt?.exact)
        ? Math.round(l1Rule.space_before_pt.exact * 20)
        : 240;
      const l1AfterTwips = isValidValue(l1Rule?.space_after_pt?.exact)
        ? Math.round(l1Rule.space_after_pt.exact * 20)
        : 180;

      const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
      spacing.setAttribute('w:before', String(l1BeforeTwips));
      spacing.setAttribute('w:after', String(l1AfterTwips));
      spacing.setAttribute('w:line', '240'); // 1.0 single

      if (l1Rule?.page_break_before?.exact === true) {
        getOrCreateChildInPPr(xmlDoc, pPr, 'w:pageBreakBefore');
      }

      const ind = pPr.getElementsByTagName('w:ind')[0];
      if (ind) {
        ind.removeAttribute('w:firstLine');
      }

      if (
        l1Rule &&
        hasValidAllowed(l1Rule.case?.allowed) &&
        l1Rule.case.allowed.includes('uppercase')
      ) {
        runs.forEach((r) => {
          const ts = Array.from(r.getElementsByTagName('w:t'));
          ts.forEach((tNode) => {
            if (tNode.textContent) {
              tNode.textContent = toTurkishUpper(tNode.textContent);
            }
          });
        });
      }

      const l1SizeHalfPt =
        l1Rule && isValidValue(l1Rule.size_pt?.exact)
          ? Math.round(l1Rule.size_pt.exact * 2)
          : 28;
      runs.forEach((r) => {
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
          rf.setAttribute('w:cs', targetFont);
        }
        if (l1Rule?.bold?.exact !== false) {
          getOrCreateChild(xmlDoc, rPr, 'w:b');
        }

        const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
        sz.setAttribute('w:val', String(l1SizeHalfPt));
      });
    } else if (isL2) {
      headingsFixedCount++;
      isInBibliographySection = false;
      const l2Rule = rules.heading_system?.levels?.level_2;

      if (l2Rule && hasValidAllowed(l2Rule.alignment?.allowed)) {
        const l2Align = l2Rule.alignment.allowed[0];
        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute(
          'w:val',
          l2Align === 'center' ? 'center' : l2Align === 'right' ? 'right' : 'left'
        );
      }

      const l2BeforeTwips = isValidValue(l2Rule?.space_before_pt?.exact)
        ? Math.round(l2Rule.space_before_pt.exact * 20)
        : 180;
      const l2AfterTwips = isValidValue(l2Rule?.space_after_pt?.exact)
        ? Math.round(l2Rule.space_after_pt.exact * 20)
        : 120;

      const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
      spacing.setAttribute('w:before', String(l2BeforeTwips));
      spacing.setAttribute('w:after', String(l2AfterTwips));
      spacing.setAttribute('w:line', '240');

      const ind = pPr.getElementsByTagName('w:ind')[0];
      if (ind) {
        ind.removeAttribute('w:firstLine');
      }

      const l2SizeHalfPt =
        l2Rule && isValidValue(l2Rule.size_pt?.exact)
          ? Math.round(l2Rule.size_pt.exact * 2)
          : 24;
      runs.forEach((r) => {
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
          rf.setAttribute('w:cs', targetFont);
        }
        if (l2Rule?.bold?.exact !== false) {
          getOrCreateChild(xmlDoc, rPr, 'w:b');
        }

        const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
        sz.setAttribute('w:val', String(l2SizeHalfPt));
      });
    } else if (isL3) {
      headingsFixedCount++;
      isInBibliographySection = false;
      const l3Rule = rules.heading_system?.levels?.level_3;

      if (l3Rule && hasValidAllowed(l3Rule.alignment?.allowed)) {
        const l3Align = l3Rule.alignment.allowed[0];
        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute(
          'w:val',
          l3Align === 'center' ? 'center' : l3Align === 'right' ? 'right' : 'left'
        );
      }

      const l3BeforeTwips = isValidValue(l3Rule?.space_before_pt?.exact)
        ? Math.round(l3Rule.space_before_pt.exact * 20)
        : 120;
      const l3AfterTwips = isValidValue(l3Rule?.space_after_pt?.exact)
        ? Math.round(l3Rule.space_after_pt.exact * 20)
        : 120;

      const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
      spacing.setAttribute('w:before', String(l3BeforeTwips));
      spacing.setAttribute('w:after', String(l3AfterTwips));
      spacing.setAttribute('w:line', '240');

      const ind = pPr.getElementsByTagName('w:ind')[0];
      if (ind) {
        ind.removeAttribute('w:firstLine');
      }

      const l3SizeHalfPt =
        l3Rule && isValidValue(l3Rule.size_pt?.exact)
          ? Math.round(l3Rule.size_pt.exact * 2)
          : 24;
      runs.forEach((r) => {
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
          rf.setAttribute('w:cs', targetFont);
        }
        if (l3Rule?.bold?.exact !== false) {
          getOrCreateChild(xmlDoc, rPr, 'w:b');
        }

        const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
        sz.setAttribute('w:val', String(l3SizeHalfPt));
      });
    } else if (isL4) {
      headingsFixedCount++;
      isInBibliographySection = false;
      const l4Rule = rules.heading_system?.levels?.level_4;

      if (l4Rule && hasValidAllowed(l4Rule.alignment?.allowed)) {
        const l4Align = l4Rule.alignment.allowed[0];
        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute(
          'w:val',
          l4Align === 'center' ? 'center' : l4Align === 'right' ? 'right' : 'left'
        );
      }

      const l4BeforeTwips = isValidValue(l4Rule?.space_before_pt?.exact)
        ? Math.round(l4Rule.space_before_pt.exact * 20)
        : 120;
      const l4AfterTwips = isValidValue(l4Rule?.space_after_pt?.exact)
        ? Math.round(l4Rule.space_after_pt.exact * 20)
        : 60;

      const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
      spacing.setAttribute('w:before', String(l4BeforeTwips));
      spacing.setAttribute('w:after', String(l4AfterTwips));
      spacing.setAttribute('w:line', '240');

      const ind = pPr.getElementsByTagName('w:ind')[0];
      if (ind) {
        ind.removeAttribute('w:firstLine');
      }

      const l4SizeHalfPt =
        l4Rule && isValidValue(l4Rule.size_pt?.exact)
          ? Math.round(l4Rule.size_pt.exact * 2)
          : (targetFontSizeHalfPt ?? 24);
      runs.forEach((r) => {
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
          rf.setAttribute('w:cs', targetFont);
        }
        if (l4Rule?.bold?.exact !== false) {
          getOrCreateChild(xmlDoc, rPr, 'w:b');
        }
        if (l4Rule?.italic?.exact === true) {
          getOrCreateChild(xmlDoc, rPr, 'w:i');
        }

        const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
        sz.setAttribute('w:val', String(l4SizeHalfPt));
      });
    } else if (isTableCaption || isFigureCaption) {
      const formatRule = isTableCaption
        ? rules.visual_elements?.tables
        : rules.visual_elements?.figures;
      const captionSizePt =
        formatRule && isValidValue(formatRule.caption_font_size_pt?.exact)
          ? formatRule.caption_font_size_pt.exact
          : targetFontSizePt;
      const captionSizeHalfPt = captionSizePt
        ? Math.round(captionSizePt * 2)
        : targetFontSizeHalfPt;
      const isLabelBold = formatRule?.label_bold?.exact !== false;

      if (existingAlignment !== 'center' && existingAlignment !== 'right') {
        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute('w:val', 'left');
      }

      const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
      spacing.setAttribute('w:before', '120'); // 6pt
      spacing.setAttribute('w:after', '120'); // 6pt
      spacing.setAttribute('w:line', '240'); // 1.0

      const ind = pPr.getElementsByTagName('w:ind')[0];
      if (ind) {
        ind.removeAttribute('w:firstLine');
      }

      runs.forEach((r) => {
        const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
          rf.setAttribute('w:cs', targetFont);
        }
        if (captionSizeHalfPt !== null) {
          const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
          sz.setAttribute('w:val', String(captionSizeHalfPt));
        }
        if (isLabelBold) {
          getOrCreateChild(xmlDoc, rPr, 'w:b');
        }
      });
    } else if (!isInsideTable) {
      if (isCoverOrTitleElement) {
        // Kapak veya başlık sayfası öğesi: Boyutları ve mizanpajı koru, gerekiyorsa font ailesini eşitle
        if (targetFont) {
          runs.forEach((r) => {
            const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            rf.setAttribute('w:ascii', targetFont);
            rf.setAttribute('w:hAnsi', targetFont);
            rf.setAttribute('w:cs', targetFont);
          });
        }
        return;
      }

      bodyParagraphsFixedCount++;
      const isNumberedOrBulletList = pPr.getElementsByTagName('w:numPr').length > 0;

      if (isInBibliographySection) {
        // Kaynakça maddesi formatlama: Asılı girinti ve kuraldaki satır aralığı
        const bibFormat = rules.bibliography_formatting;
        const bibAlign = hasValidAllowed(bibFormat?.alignment?.allowed)
          ? bibFormat.alignment.allowed[0]
          : 'both';
        const bibLineSpacing = isValidValue(bibFormat?.line_spacing?.exact)
          ? bibFormat.line_spacing.exact
          : 1.0;
        const bibLineTwips = Math.round(bibLineSpacing * 240);
        const bibAfterPt = isValidValue(bibFormat?.space_after_pt?.exact)
          ? bibFormat.space_after_pt.exact
          : 6;
        const bibAfterTwips = Math.round(bibAfterPt * 20);
        const bibHangingCm = isValidValue(bibFormat?.hanging_indent_cm?.exact)
          ? bibFormat.hanging_indent_cm.exact
          : 1.25;
        const bibHangingTwips = Math.round(bibHangingCm * CM_TO_TWIP);

        const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
        jc.setAttribute('w:val', bibAlign === 'justified' || bibAlign === 'both' ? 'both' : 'left');

        const spacing = getOrCreateChildInPPr(xmlDoc, pPr, 'w:spacing');
        spacing.setAttribute('w:line', String(bibLineTwips));
        spacing.setAttribute('w:lineRule', 'auto');
        spacing.setAttribute('w:after', String(bibAfterTwips));
        spacing.setAttribute('w:before', '0');

        const ind = getOrCreateChildInPPr(xmlDoc, pPr, 'w:ind');
        ind.removeAttribute('w:firstLine');
        if (bibHangingTwips > 0) {
          ind.setAttribute('w:left', String(bibHangingTwips));
          ind.setAttribute('w:hanging', String(bibHangingTwips));
        }

        runs.forEach((r) => {
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            rf.setAttribute('w:ascii', targetFont);
            rf.setAttribute('w:hAnsi', targetFont);
            rf.setAttribute('w:cs', targetFont);
          }
          if (targetFontSizeHalfPt !== null) {
            const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
            sz.setAttribute('w:val', String(targetFontSizeHalfPt));
          }
        });
      } else {
        if (targetBodyAlign === 'justified' || targetBodyAlign === 'both') {
          if (existingAlignment !== 'center' && existingAlignment !== 'right') {
            const jc = getOrCreateChildInPPr(xmlDoc, pPr, 'w:jc');
            jc.setAttribute('w:val', 'both');
          }
        }

        if (
          targetLineTwips !== null ||
          targetSpaceBeforeTwips !== null ||
          targetSpaceAfterTwips !== null
        ) {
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

        if (!isNumberedOrBulletList && pText.length > 50) {
          if (targetFirstLineTwips !== null && targetFirstLineTwips > 0) {
            const ind = getOrCreateChildInPPr(xmlDoc, pPr, 'w:ind');
            ind.setAttribute('w:firstLine', String(targetFirstLineTwips));
          } else if (targetFirstLineTwips === 0) {
            const ind = pPr.getElementsByTagName('w:ind')[0];
            if (ind) {
              ind.removeAttribute('w:firstLine');
            }
          }
        }

        runs.forEach((r) => {
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            rf.setAttribute('w:ascii', targetFont);
            rf.setAttribute('w:hAnsi', targetFont);
            rf.setAttribute('w:cs', targetFont);
          }

          if (targetFontSizeHalfPt !== null) {
            const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
            sz.setAttribute('w:val', String(targetFontSizeHalfPt));
          }
        });
      }
    }
  });

  if (headingsFixedCount > 0) {
    appliedFixes.push(
      `Başlık Hiyerarşisi: ${headingsFixedCount} adet başlık enstitü kuralındaki punto, kalınlık ve hizalama standartlarına uyarlandı.`
    );
  }
  if (bodyParagraphsFixedCount > 0) {
    appliedFixes.push(
      `Gövde Metni ve Paragraflar: ${bodyParagraphsFixedCount} adet paragraf satır aralığı, girinti ve hizalama kurallarına uyarlandı.`
    );
  }

  // 4. ================= TABLES (APA FORMAT & BORDERS) =================
  const tables = Array.from(xmlDoc.getElementsByTagName('w:tbl'));
  if (tables.length > 0) {
    const tableRule = rules.visual_elements?.tables;
    const tableNoVertical = tableRule?.has_vertical_borders?.exact === false;
    const tableFontSizePt = isValidValue(tableRule?.font_size_pt?.exact)
      ? tableRule.font_size_pt.exact
      : null;
    const tableFontSizeHalfPt = tableFontSizePt
      ? Math.round(tableFontSizePt * 2)
      : null;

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

      if (targetFont || tableFontSizeHalfPt !== null) {
        const tblRuns = Array.from(tbl.getElementsByTagName('w:r'));
        tblRuns.forEach((r) => {
          const rPr = getOrCreateChild(xmlDoc, r, 'w:rPr');
          if (targetFont) {
            const rf = getOrCreateChild(xmlDoc, rPr, 'w:rFonts');
            rf.setAttribute('w:ascii', targetFont);
            rf.setAttribute('w:hAnsi', targetFont);
          }

          if (tableFontSizeHalfPt !== null) {
            const sz = getOrCreateChild(xmlDoc, rPr, 'w:sz');
            sz.setAttribute('w:val', String(tableFontSizeHalfPt));
          }
        });
      }
    });

    if (tableNoVertical || tableFontSizePt !== null) {
      appliedFixes.push(
        `Tablo Formatı: ${tables.length} adet tablo ${
          tableNoVertical ? 'APA formatına (dikey çizgisiz)' : ''
        } ${tableFontSizePt ? `${tableFontSizePt} pt puntoya` : ''} uyarlandı.`
      );
    }
  }

  // Save modified word/document.xml and word/styles.xml
  zip.file(docFile?.name || 'word/document.xml', serializer.serializeToString(xmlDoc));
  if (stylesDoc) {
    zip.file(stylesFile?.name || 'word/styles.xml', serializer.serializeToString(stylesDoc));
  }

  // 5. ================= FOOTNOTES (word/footnotes.xml) =================
  const fnFile = zip.file('word/footnotes.xml') || zip.file(/^word\/footnotes\.xml$/i)[0];
  const footnotesXmlStr = await fnFile?.async('text');
  if (footnotesXmlStr) {
    const fnDoc = parser.parseFromString(footnotesXmlStr, 'text/xml');
    const fnRule = rules.typography?.footnotes;
    const footnoteTargetSizePt = isValidValue(fnRule?.size_pt?.exact)
      ? fnRule.size_pt.exact
      : null;
    const footnoteTargetSizeHalfPt = footnoteTargetSizePt
      ? Math.round(footnoteTargetSizePt * 2)
      : null;
    const footnoteLineSpacing = isValidValue(fnRule?.line_spacing_value?.exact)
      ? fnRule.line_spacing_value.exact
      : null;
    const footnoteLineTwips = footnoteLineSpacing
      ? Math.round(footnoteLineSpacing * 240)
      : null;

    const fnParagraphs = Array.from(fnDoc.getElementsByTagName('w:p'));
    fnParagraphs.forEach((p) => {
      const pPr = getOrCreateChild(fnDoc, p, 'w:pPr');
      ensurePPrFirst(p, pPr);
      if (footnoteLineTwips !== null) {
        const spacing = getOrCreateChildInPPr(fnDoc, pPr, 'w:spacing');
        spacing.setAttribute('w:line', String(footnoteLineTwips));
        spacing.setAttribute('w:lineRule', 'auto');
      }

      const runs = Array.from(p.getElementsByTagName('w:r'));
      runs.forEach((r) => {
        const rPr = getOrCreateChild(fnDoc, r, 'w:rPr');
        if (targetFont) {
          const rf = getOrCreateChild(fnDoc, rPr, 'w:rFonts');
          rf.setAttribute('w:ascii', targetFont);
          rf.setAttribute('w:hAnsi', targetFont);
        }
        if (footnoteTargetSizeHalfPt !== null) {
          const sz = getOrCreateChild(fnDoc, rPr, 'w:sz');
          sz.setAttribute('w:val', String(footnoteTargetSizeHalfPt));
        }
      });
    });

    zip.file(fnFile?.name || 'word/footnotes.xml', serializer.serializeToString(fnDoc));
    if (footnoteTargetSizePt !== null || footnoteLineSpacing !== null) {
      appliedFixes.push(
        `Dipnot Formatı: Dipnotlar ${
          footnoteTargetSizePt ? `${footnoteTargetSizePt} pt` : ''
        } ${
          footnoteLineSpacing ? `${footnoteLineSpacing} satır aralığı` : ''
        } olarak düzenlendi.`
      );
    }
  }

  // 6. Generate the fixed DOCX Blob
  const fixedBlob = await zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const baseName = originalFileName.replace(/\.docx$/i, '');
  const fixedFileName = `${baseName}_${meta.id}_duzeltilmis.docx`;

  return {
    fixedBlob,
    appliedFixes,
    fixedFileName,
    originalFileName
  };
}
