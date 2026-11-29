import { DocumentRules, AuditIssue, DocumentAnalysisState } from '../../types/document';

export function checkPageMargins(
  state: DocumentAnalysisState,
  rules: DocumentRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageSetup = rules.page_setup;
  const fileInfo = state.fileInfo;

  const marginLeftMm = fileInfo.detectedMarginsMm?.left ?? 25.0;
  const marginRightMm = fileInfo.detectedMarginsMm?.right ?? 25.0;
  const marginTopMm = fileInfo.detectedMarginsMm?.top ?? 25.0;
  const marginBottomMm = fileInfo.detectedMarginsMm?.bottom ?? 25.0;
  const headerMarginMm = fileInfo.detectedMarginsMm?.header ?? 15.0;
  const footerMarginMm = fileInfo.detectedMarginsMm?.footer ?? 15.0;

  // 1. Paper Size Check
  if (pageSetup?.paper_size?.allowed && pageSetup.paper_size.allowed.length > 0) {
    const allowedPaper = pageSetup.paper_size.allowed;
    const detectedPaper = fileInfo.detectedPaperSize || 'A4';
    const isAllowed = allowedPaper.some(
      (p) => p.toLowerCase() === detectedPaper.toLowerCase()
    );

    if (isAllowed) {
      issues.push({
        id: 'paper_size_check',
        category: 'margins',
        severity: 'success',
        title: 'Kağıt Boyutu Uygunluğu',
        description: `Belge kağıt boyutu (${detectedPaper}) kural standardına [${allowedPaper.join(', ')}] uygundur.`,
        ruleExpected: allowedPaper.join(', '),
        actualValue: detectedPaper,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    } else {
      issues.push({
        id: 'paper_size_error',
        category: 'margins',
        severity: 'critical',
        title: 'Kağıt Boyutu Uyuşmazlığı',
        description: `Belirlenen kural [${allowedPaper.join(', ')}] kağıt boyutunu zorunlu kılmaktadır. Algılanan boyut: ${detectedPaper}.`,
        ruleExpected: allowedPaper.join(', '),
        actualValue: detectedPaper,
        location: 'Sayfa Yapısı',
        fixInstructions: `Word'de: Düzen (Layout) > Boyut (Size) > ${allowedPaper[0]} seçeneğini belirleyin.`
      });
    }
  }

  // 2. Orientation Check
  if (pageSetup?.orientation?.allowed && pageSetup.orientation.allowed.length > 0) {
    const allowedOrient = pageSetup.orientation.allowed[0].toLowerCase();
    const detectedOrient = (fileInfo.detectedOrientation || 'portrait').toLowerCase();
    const orientLabel = allowedOrient === 'landscape' ? 'Yatay (Landscape)' : 'Dikey (Portrait)';
    const detectedLabel = detectedOrient === 'landscape' ? 'Yatay (Landscape)' : 'Dikey (Portrait)';

    if (allowedOrient === detectedOrient) {
      issues.push({
        id: 'orientation_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sayfa Yönelimi Uygun',
        description: `Sayfa yönelimi (${detectedLabel}) kural standardı ile eşleşmektedir.`,
        ruleExpected: orientLabel,
        actualValue: detectedLabel,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    } else {
      issues.push({
        id: 'orientation_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sayfa Yönelimi Uyuşmazlığı',
        description: `Belirlenen kural ${orientLabel} sayfa yönelimini şart koşmaktadır. Algılanan yönelim: ${detectedLabel}.`,
        ruleExpected: orientLabel,
        actualValue: detectedLabel,
        location: 'Sayfa Düzeni',
        fixInstructions: `Word'de: Düzen > Yönlendirme (Orientation) > ${orientLabel} seçeneğini ayarlayın.`
      });
    }
  }

  // 3. Left Margin (Sol Kenar Boşluğu)
  const leftRule = pageSetup?.margins_mm?.left;
  const expectedLeft = leftRule?.exact;
  const minLeft = leftRule?.min;
  const maxLeft = leftRule?.max;

  if (expectedLeft !== null && expectedLeft !== undefined) {
    const diff = Math.abs(marginLeftMm - expectedLeft);
    if (diff > 0.5) {
      issues.push({
        id: 'margin_left_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sol Kenar Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre sol kenar boşluğu ${expectedLeft} mm (${(expectedLeft / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginLeftMm} mm.`,
        ruleExpected: `${expectedLeft} mm (${(expectedLeft / 10).toFixed(1)} cm)`,
        actualValue: `${marginLeftMm} mm (${(marginLeftMm / 10).toFixed(1)} cm)`,
        location: 'Sol Kenar',
        fixInstructions: `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sol (Left) değerini ${(expectedLeft / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_left_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sol Kenar Boşluğu Uygun',
        description: `Sol kenar boşluğu (${marginLeftMm} mm) kural standardı olan ${expectedLeft} mm ile tam uyumludur.`,
        ruleExpected: `${expectedLeft} mm`,
        actualValue: `${marginLeftMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  } else if (minLeft != null || maxLeft != null) {
    const isMinViolated = minLeft != null && marginLeftMm < minLeft - 0.5;
    const isMaxViolated = maxLeft != null && marginLeftMm > maxLeft + 0.5;
    const expRange = minLeft != null && maxLeft != null
      ? `${minLeft} - ${maxLeft} mm`
      : minLeft != null ? `En az ${minLeft} mm` : `En fazla ${maxLeft} mm`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'margin_left_range_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sol Kenar Boşluğu Aralık Dışı',
        description: `Sol kenar boşluğu ${expRange} olmalıdır. Algılanan: ${marginLeftMm} mm.`,
        ruleExpected: expRange,
        actualValue: `${marginLeftMm} mm`,
        location: 'Sol Kenar',
        fixInstructions: `Word'de sol kenar boşluğunu ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'margin_left_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sol Kenar Boşluğu Uygun',
        description: `Sol kenar boşluğu (${marginLeftMm} mm) belirlenen aralığa uygundur.`,
        ruleExpected: expRange,
        actualValue: `${marginLeftMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 4. Right Margin (Sağ Kenar Boşluğu)
  const rightRule = pageSetup?.margins_mm?.right;
  const expectedRight = rightRule?.exact;
  const minRight = rightRule?.min;
  const maxRight = rightRule?.max;

  if (expectedRight !== null && expectedRight !== undefined) {
    const diff = Math.abs(marginRightMm - expectedRight);
    if (diff > 0.5) {
      issues.push({
        id: 'margin_right_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sağ Kenar Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre sağ kenar boşluğu ${expectedRight} mm (${(expectedRight / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginRightMm} mm.`,
        ruleExpected: `${expectedRight} mm (${(expectedRight / 10).toFixed(1)} cm)`,
        actualValue: `${marginRightMm} mm (${(marginRightMm / 10).toFixed(1)} cm)`,
        location: 'Sağ Kenar',
        fixInstructions: `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sağ (Right) değerini ${(expectedRight / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_right_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sağ Kenar Boşluğu Uygun',
        description: `Sağ kenar boşluğu (${marginRightMm} mm) kural standardı olan ${expectedRight} mm ile uyumludur.`,
        ruleExpected: `${expectedRight} mm`,
        actualValue: `${marginRightMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  } else if (minRight != null || maxRight != null) {
    const isMinViolated = minRight != null && marginRightMm < minRight - 0.5;
    const isMaxViolated = maxRight != null && marginRightMm > maxRight + 0.5;
    const expRange = minRight != null && maxRight != null ? `${minRight} - ${maxRight} mm` : minRight != null ? `En az ${minRight} mm` : `En fazla ${maxRight} mm`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'margin_right_range_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sağ Kenar Boşluğu Aralık Dışı',
        description: `Sağ kenar boşluğu ${expRange} olmalıdır. Algılanan: ${marginRightMm} mm.`,
        ruleExpected: expRange,
        actualValue: `${marginRightMm} mm`,
        location: 'Sağ Kenar',
        fixInstructions: `Word'de sağ kenar boşluğunu ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'margin_right_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sağ Kenar Boşluğu Uygun',
        description: `Sağ kenar boşluğu (${marginRightMm} mm) belirlenen aralığa uygundur.`,
        ruleExpected: expRange,
        actualValue: `${marginRightMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 5. Top Margin (Üst Kenar Boşluğu)
  const topRule = pageSetup?.margins_mm?.top;
  const expectedTop = topRule?.exact;
  const minTop = topRule?.min;
  const maxTop = topRule?.max;

  if (expectedTop !== null && expectedTop !== undefined) {
    const diff = Math.abs(marginTopMm - expectedTop);
    if (diff > 0.5) {
      issues.push({
        id: 'margin_top_error',
        category: 'margins',
        severity: 'critical',
        title: 'Üst Kenar Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre üst kenar boşluğu ${expectedTop} mm (${(expectedTop / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginTopMm} mm.`,
        ruleExpected: `${expectedTop} mm (${(expectedTop / 10).toFixed(1)} cm)`,
        actualValue: `${marginTopMm} mm (${(marginTopMm / 10).toFixed(1)} cm)`,
        location: 'Üst Kenar',
        fixInstructions: `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Üst (Top) değerini ${(expectedTop / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_top_ok',
        category: 'margins',
        severity: 'success',
        title: 'Üst Kenar Boşluğu Uygun',
        description: `Üst kenar boşluğu (${marginTopMm} mm) ${expectedTop} mm ile tam uyumludur.`,
        ruleExpected: `${expectedTop} mm`,
        actualValue: `${marginTopMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  } else if (minTop != null || maxTop != null) {
    const isMinViolated = minTop != null && marginTopMm < minTop - 0.5;
    const isMaxViolated = maxTop != null && marginTopMm > maxTop + 0.5;
    const expRange = minTop != null && maxTop != null ? `${minTop} - ${maxTop} mm` : minTop != null ? `En az ${minTop} mm` : `En fazla ${maxTop} mm`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'margin_top_range_error',
        category: 'margins',
        severity: 'critical',
        title: 'Üst Kenar Boşluğu Aralık Dışı',
        description: `Üst kenar boşluğu ${expRange} olmalıdır. Algılanan: ${marginTopMm} mm.`,
        ruleExpected: expRange,
        actualValue: `${marginTopMm} mm`,
        location: 'Üst Kenar',
        fixInstructions: `Word'de üst kenar boşluğunu ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'margin_top_ok',
        category: 'margins',
        severity: 'success',
        title: 'Üst Kenar Boşluğu Uygun',
        description: `Üst kenar boşluğu (${marginTopMm} mm) belirlenen aralığa uygundur.`,
        ruleExpected: expRange,
        actualValue: `${marginTopMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 6. Bottom Margin (Alt Kenar Boşluğu)
  const bottomRule = pageSetup?.margins_mm?.bottom;
  const expectedBottom = bottomRule?.exact;
  const minBottom = bottomRule?.min;
  const maxBottom = bottomRule?.max;

  if (expectedBottom !== null && expectedBottom !== undefined) {
    const diff = Math.abs(marginBottomMm - expectedBottom);
    if (diff > 0.5) {
      issues.push({
        id: 'margin_bottom_error',
        category: 'margins',
        severity: 'critical',
        title: 'Alt Kenar Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre alt kenar boşluğu ${expectedBottom} mm (${(expectedBottom / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginBottomMm} mm.`,
        ruleExpected: `${expectedBottom} mm (${(expectedBottom / 10).toFixed(1)} cm)`,
        actualValue: `${marginBottomMm} mm (${(marginBottomMm / 10).toFixed(1)} cm)`,
        location: 'Alt Kenar',
        fixInstructions: `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Alt (Bottom) değerini ${(expectedBottom / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_bottom_ok',
        category: 'margins',
        severity: 'success',
        title: 'Alt Kenar Boşluğu Uygun',
        description: `Alt kenar boşluğu (${marginBottomMm} mm) ${expectedBottom} mm ile tam uyumludur.`,
        ruleExpected: `${expectedBottom} mm`,
        actualValue: `${marginBottomMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  } else if (minBottom != null || maxBottom != null) {
    const isMinViolated = minBottom != null && marginBottomMm < minBottom - 0.5;
    const isMaxViolated = maxBottom != null && marginBottomMm > maxBottom + 0.5;
    const expRange = minBottom != null && maxBottom != null ? `${minBottom} - ${maxBottom} mm` : minBottom != null ? `En az ${minBottom} mm` : `En fazla ${maxBottom} mm`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'margin_bottom_range_error',
        category: 'margins',
        severity: 'critical',
        title: 'Alt Kenar Boşluğu Aralık Dışı',
        description: `Alt kenar boşluğu ${expRange} olmalıdır. Algılanan: ${marginBottomMm} mm.`,
        ruleExpected: expRange,
        actualValue: `${marginBottomMm} mm`,
        location: 'Alt Kenar',
        fixInstructions: `Word'de alt kenar boşluğunu ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'margin_bottom_ok',
        category: 'margins',
        severity: 'success',
        title: 'Alt Kenar Boşluğu Uygun',
        description: `Alt kenar boşluğu (${marginBottomMm} mm) belirlenen aralığa uygundur.`,
        ruleExpected: expRange,
        actualValue: `${marginBottomMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 7. Header Margin Check
  const expectedHeader = pageSetup?.margins_mm?.header?.exact;
  if (expectedHeader !== null && expectedHeader !== undefined) {
    const diff = Math.abs(headerMarginMm - expectedHeader);
    if (diff > 3.0) {
      issues.push({
        id: 'margin_header_diff',
        category: 'margins',
        severity: 'warning',
        title: 'Üstbilgi (Header) Kenar Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre üstbilgi kenardan ${expectedHeader} mm (${(expectedHeader / 10).toFixed(1)} cm) mesafede olmalıdır. Algılanan: ${headerMarginMm} mm.`,
        ruleExpected: `${expectedHeader} mm`,
        actualValue: `${headerMarginMm} mm`,
        fixInstructions: "Word'de: Düzen > Sayfa Yapısı > Düzen sekmesi > Kenardan Üstbilgi mesafesini ayarlayın."
      });
    } else {
      issues.push({
        id: 'margin_header_ok',
        category: 'margins',
        severity: 'success',
        title: 'Üstbilgi Mesafesi Uygun',
        description: `Üstbilgi mesafesi kuraldaki ${expectedHeader} mm ile uyumludur.`,
        ruleExpected: `${expectedHeader} mm`,
        actualValue: `${headerMarginMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 8. Footer Margin Check
  const expectedFooter = pageSetup?.margins_mm?.footer?.exact;
  if (expectedFooter !== null && expectedFooter !== undefined) {
    const diff = Math.abs(footerMarginMm - expectedFooter);
    if (diff > 3.0) {
      issues.push({
        id: 'margin_footer_diff',
        category: 'margins',
        severity: 'warning',
        title: 'Altbilgi (Footer) Kenar Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre altbilgi kenardan ${expectedFooter} mm (${(expectedFooter / 10).toFixed(1)} cm) mesafede olmalıdır. Algılanan: ${footerMarginMm} mm.`,
        ruleExpected: `${expectedFooter} mm`,
        actualValue: `${footerMarginMm} mm`,
        fixInstructions: "Word'de: Düzen > Sayfa Yapısı > Düzen sekmesi > Kenardan Altbilgi mesafesini ayarlayın."
      });
    } else {
      issues.push({
        id: 'margin_footer_ok',
        category: 'margins',
        severity: 'success',
        title: 'Altbilgi Mesafesi Uygun',
        description: `Altbilgi mesafesi kuraldaki ${expectedFooter} mm ile uyumludur.`,
        ruleExpected: `${expectedFooter} mm`,
        actualValue: `${footerMarginMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 9. Gutter Margin Check (Cilt Payı)
  const gutterMarginMm = fileInfo.detectedMarginsMm?.gutter ?? 0.0;
  const expectedGutter = pageSetup?.margins_mm?.gutter?.exact;
  if (expectedGutter !== null && expectedGutter !== undefined) {
    const diff = Math.abs(gutterMarginMm - expectedGutter);
    if (diff > 1.0) {
      issues.push({
        id: 'margin_gutter_diff',
        category: 'margins',
        severity: 'warning',
        title: 'Cilt Payı (Gutter) Boşluğu Uyuşmazlığı',
        description: `Belirlenen kurala göre cilt payı ${expectedGutter} mm (${(expectedGutter / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${gutterMarginMm} mm.`,
        ruleExpected: `${expectedGutter} mm`,
        actualValue: `${gutterMarginMm} mm`,
        location: 'Sol / Cilt Kenarı',
        fixInstructions: "Word'de: Düzen > Kenar Boşlukları > Özel Kenar Boşlukları > Cilt Payı (Gutter) değerini ayarlayın."
      });
    } else {
      issues.push({
        id: 'margin_gutter_ok',
        category: 'margins',
        severity: 'success',
        title: 'Cilt Payı Uygun',
        description: `Cilt payı kural standardı olan ${expectedGutter} mm ile uyumludur.`,
        ruleExpected: `${expectedGutter} mm`,
        actualValue: `${gutterMarginMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
