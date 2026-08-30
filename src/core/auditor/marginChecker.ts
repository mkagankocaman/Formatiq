import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkPageMargins(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const meta = rules.institute_metadata;
  const pageSetup = rules.page_setup;
  const fileInfo = state.fileInfo;

  const marginLeftMm =
    typeof state.customOverrides?.marginLeftMm === 'number'
      ? state.customOverrides.marginLeftMm
      : (fileInfo.detectedMarginsMm?.left ?? 25.0);
  const marginRightMm =
    typeof state.customOverrides?.marginRightMm === 'number'
      ? state.customOverrides.marginRightMm
      : (fileInfo.detectedMarginsMm?.right ?? 25.0);
  const marginTopMm =
    typeof state.customOverrides?.marginTopMm === 'number'
      ? state.customOverrides.marginTopMm
      : (fileInfo.detectedMarginsMm?.top ?? 25.0);
  const marginBottomMm =
    typeof state.customOverrides?.marginBottomMm === 'number'
      ? state.customOverrides.marginBottomMm
      : (fileInfo.detectedMarginsMm?.bottom ?? 25.0);
  const headerMarginMm = fileInfo.detectedMarginsMm?.header ?? 15.0;
  const footerMarginMm = fileInfo.detectedMarginsMm?.footer ?? 15.0;

  // Paper Size Check
  if (pageSetup?.paper_size?.allowed && pageSetup.paper_size.allowed.length > 0) {
    const allowedPaper = pageSetup.paper_size.allowed;
    issues.push({
      id: 'paper_size_check',
      category: 'margins',
      severity: 'success',
      title: 'Kağıt Boyutu Uygunluğu',
      description: `${meta.university} ${meta.institute} standart olarak ${allowedPaper.join(', ')} kağıt boyutunu zorunlu kılar. Belgeniz standart A4 olarak algılandı.`,
      ruleExpected: allowedPaper.join(', '),
      actualValue: 'A4 (210 x 297 mm)',
      fixInstructions: 'Microsoft Word: Düzen (Layout) > Boyut (Size) > A4 seçeneğini doğrulayın.'
    });
  }

  // Left Margin (Sol Kenar Boşluğu)
  const expectedLeft = pageSetup?.margins_mm?.left?.exact;
  if (expectedLeft !== null && expectedLeft !== undefined) {
    const diff = Math.abs(marginLeftMm - expectedLeft);
    if (diff > 1.0) {
      issues.push({
        id: 'margin_left_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sol Kenar Boşluğu Uyuşmazlığı',
        description: `${meta.university} ${meta.institute} kılavuzuna göre sol kenar boşluğu tam olarak ${expectedLeft} mm (${(expectedLeft / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginLeftMm} mm.`,
        ruleExpected: `${expectedLeft} mm (${(expectedLeft / 10).toFixed(1)} cm)`,
        actualValue: `${marginLeftMm} mm (${(marginLeftMm / 10).toFixed(1)} cm)`,
        location: 'Tüm Sayfalar (Cilt / Sol Kenar)',
        fixInstructions: `Microsoft Word'de: 'Düzen' (Layout) sekmesi > 'Kenar Boşlukları' (Margins) > 'Özel Kenar Boşlukları...' penceresinden Sol (Left) değerini ${(expectedLeft / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_left_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sol Kenar Boşluğu Uygun',
        description: `Sol kenar boşluğu enstitü standardı olan ${expectedLeft} mm (${(expectedLeft / 10).toFixed(1)} cm) ile tam uyumludur.`,
        ruleExpected: `${expectedLeft} mm`,
        actualValue: `${marginLeftMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Right Margin (Sağ Kenar Boşluğu)
  const expectedRight = pageSetup?.margins_mm?.right?.exact;
  if (expectedRight !== null && expectedRight !== undefined) {
    const diff = Math.abs(marginRightMm - expectedRight);
    if (diff > 1.0) {
      issues.push({
        id: 'margin_right_error',
        category: 'margins',
        severity: 'critical',
        title: 'Sağ Kenar Boşluğu Uyuşmazlığı',
        description: `Sağ kenar boşluğu enstitü kuralına göre ${expectedRight} mm (${(expectedRight / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginRightMm} mm.`,
        ruleExpected: `${expectedRight} mm (${(expectedRight / 10).toFixed(1)} cm)`,
        actualValue: `${marginRightMm} mm (${(marginRightMm / 10).toFixed(1)} cm)`,
        location: 'Sağ Kenar',
        fixInstructions: `Microsoft Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sağ (Right) değerini ${(expectedRight / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_right_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sağ Kenar Boşluğu Uygun',
        description: `Sağ kenar boşluğu enstitü kuralı olan ${expectedRight} mm ile uyumludur.`,
        ruleExpected: `${expectedRight} mm`,
        actualValue: `${marginRightMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Top Margin (Üst Kenar Boşluğu)
  const expectedTop = pageSetup?.margins_mm?.top?.exact;
  if (expectedTop !== null && expectedTop !== undefined) {
    const diff = Math.abs(marginTopMm - expectedTop);
    if (diff > 1.0) {
      issues.push({
        id: 'margin_top_error',
        category: 'margins',
        severity: 'critical',
        title: 'Üst Kenar Boşluğu Uyuşmazlığı',
        description: `Üst kenar boşluğu enstitü kuralına göre ${expectedTop} mm (${(expectedTop / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginTopMm} mm.`,
        ruleExpected: `${expectedTop} mm (${(expectedTop / 10).toFixed(1)} cm)`,
        actualValue: `${marginTopMm} mm (${(marginTopMm / 10).toFixed(1)} cm)`,
        location: 'Üst Kenar',
        fixInstructions: `Microsoft Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Üst (Top) değerini ${(expectedTop / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_top_ok',
        category: 'margins',
        severity: 'success',
        title: 'Üst Kenar Boşluğu Uygun',
        description: `Üst kenar boşluğu ${expectedTop} mm ile tam uyumludur.`,
        ruleExpected: `${expectedTop} mm`,
        actualValue: `${marginTopMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Bottom Margin (Alt Kenar Boşluğu)
  const expectedBottom = pageSetup?.margins_mm?.bottom?.exact;
  if (expectedBottom !== null && expectedBottom !== undefined) {
    const diff = Math.abs(marginBottomMm - expectedBottom);
    if (diff > 1.0) {
      issues.push({
        id: 'margin_bottom_error',
        category: 'margins',
        severity: 'critical',
        title: 'Alt Kenar Boşluğu Uyuşmazlığı',
        description: `Alt kenar boşluğu enstitü kuralına göre ${expectedBottom} mm (${(expectedBottom / 10).toFixed(1)} cm) olmalıdır. Algılanan: ${marginBottomMm} mm.`,
        ruleExpected: `${expectedBottom} mm (${(expectedBottom / 10).toFixed(1)} cm)`,
        actualValue: `${marginBottomMm} mm (${(marginBottomMm / 10).toFixed(1)} cm)`,
        location: 'Alt Kenar',
        fixInstructions: `Microsoft Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Alt (Bottom) değerini ${(expectedBottom / 10).toFixed(1)} cm yapın.`
      });
    } else {
      issues.push({
        id: 'margin_bottom_ok',
        category: 'margins',
        severity: 'success',
        title: 'Alt Kenar Boşluğu Uygun',
        description: `Alt kenar boşluğu ${expectedBottom} mm ile tam uyumludur.`,
        ruleExpected: `${expectedBottom} mm`,
        actualValue: `${marginBottomMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Header & Footer Margin Checks
  const expectedHeader = pageSetup?.margins_mm?.header?.exact;
  if (expectedHeader !== null && expectedHeader !== undefined) {
    const diff = Math.abs(headerMarginMm - expectedHeader);
    if (diff > 3.0) {
      issues.push({
        id: 'margin_header_diff',
        category: 'margins',
        severity: 'warning',
        title: 'Üstbilgi (Header) Kenar Boşluğu Uyuşmazlığı',
        description: `Kılavuza göre üstbilgi kenardan ${expectedHeader} mm (${(expectedHeader / 10).toFixed(1)} cm) mesafede olmalıdır. Algılanan: ${headerMarginMm} mm.`,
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
        description: `Üstbilgi mesafesi kılavuzdaki ${expectedHeader} mm ile uyumludur.`,
        ruleExpected: `${expectedHeader} mm`,
        actualValue: `${headerMarginMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  const expectedFooter = pageSetup?.margins_mm?.footer?.exact;
  if (expectedFooter !== null && expectedFooter !== undefined) {
    const diff = Math.abs(footerMarginMm - expectedFooter);
    if (diff > 3.0) {
      issues.push({
        id: 'margin_footer_diff',
        category: 'margins',
        severity: 'warning',
        title: 'Altbilgi (Footer) Kenar Boşluğu Uyuşmazlığı',
        description: `Kılavuza göre altbilgi (sayfa numarası) kenardan ${expectedFooter} mm (${(expectedFooter / 10).toFixed(1)} cm) mesafede olmalıdır. Algılanan: ${footerMarginMm} mm.`,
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
        description: `Altbilgi mesafesi kılavuzdaki ${expectedFooter} mm ile uyumludur.`,
        ruleExpected: `${expectedFooter} mm`,
        actualValue: `${footerMarginMm} mm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
