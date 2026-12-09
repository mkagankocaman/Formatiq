import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  RuleExactMinMax,
  ValueCountItem,
} from '../../types/document';
import {
  AuditLocale,
  buildCountedValueItems,
  formatCountedValues,
  resolveLocaleUnitLabel,
  resolveProportionalSeverity,
} from './distributionFormatter';

function sumCounts<T extends string | number>(items: ValueCountItem<T>[]): number {
  return items.reduce((acc, it) => acc + it.count, 0);
}

function formatSectionLocation<T extends string | number>(
  violating: ValueCountItem<T>[],
  fallback: string,
  locale: AuditLocale = 'tr'
): string {
  const samples = violating
    .map((v) => v.sampleText)
    .filter((s): s is string => Boolean(s))
    .slice(0, 2)
    .map((s) => (locale === 'en' ? s.replace(/^Bölüm\s+(\d+)$/i, 'Section $1') : s));
  return samples.length > 0 ? samples.join(', ') : fallback;
}

interface MarginCheckConfig {
  rule: RuleExactMinMax<number> | undefined;
  dominantMm: number;
  distribution: ValueCountItem<number>[] | undefined;
  toleranceMm: number;
  majoritySeverity: 'critical' | 'warning';
  errorId: string;
  rangeErrorId?: string;
  okId: string;
  titleMismatch: string;
  titleRange?: string;
  titleOk: string;
  labelLower: string;
  location: string;
  exactFixBuilder: (expectedMm: number) => string;
  rangeFixBuilder?: (expRange: string) => string;
  includeCmInExact?: boolean;
}

function evaluateMarginMetric(
  config: MarginCheckConfig,
  issues: AuditIssue[],
  locale: AuditLocale
): void {
  const {
    rule,
    dominantMm,
    distribution,
    toleranceMm,
    majoritySeverity,
    errorId,
    rangeErrorId,
    okId,
    titleMismatch,
    titleRange,
    titleOk,
    labelLower,
    location,
    exactFixBuilder,
    rangeFixBuilder,
    includeCmInExact = false,
  } = config;

  const isEn = locale === 'en';
  const sectionUnit = resolveLocaleUnitLabel('section', locale);
  const labelCapitalized = labelLower.charAt(0).toUpperCase() + labelLower.slice(1);

  const expected = rule?.exact;
  const minVal = rule?.min;
  const maxVal = rule?.max;

  const hasDist = Boolean(distribution && distribution.length > 0);
  const items = hasDist ? distribution! : [{ value: dominantMm, count: 1 }];
  const totalSections = sumCounts(items);
  const formattedAll = formatCountedValues(items, (v) => `${v} mm`, sectionUnit);

  if (expected !== null && expected !== undefined) {
    const isMatch = (v: number) => Math.abs(v - expected) <= toleranceMm;
    const violating = items.filter((it) => !isMatch(it.value));
    const violatingCount = sumCounts(violating);
    const actualItems = buildCountedValueItems(
      items,
      (v) =>
        items.length === 1 && includeCmInExact
          ? `${v} mm (${(v / 10).toFixed(1)} cm)`
          : `${v} mm`,
      sectionUnit,
      { isMatch }
    );

    if (violatingCount > 0) {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, majoritySeverity);
      const expectedStr = includeCmInExact
        ? `${expected} mm (${(expected / 10).toFixed(1)} cm)`
        : `${expected} mm`;
      const actualStr =
        items.length > 1
          ? formattedAll
          : includeCmInExact
          ? `${items[0].value} mm (${(items[0].value / 10).toFixed(1)} cm)`
          : `${items[0].value} mm`;
      const description = isEn
        ? actualItems.length > 1
          ? `${violatingCount} of ${totalSections} sections do not meet the ${expected} mm (${(
              expected / 10
            ).toFixed(1)} cm) ${labelLower} rule.`
          : `According to the rule, the ${labelLower} must be ${expected} mm (${(
              expected / 10
            ).toFixed(1)} cm). Detected: ${items[0].value} mm.`
        : actualItems.length > 1
        ? `${totalSections} bölümden ${violatingCount} tanesinde ${labelLower} ${expected} mm (${(
            expected / 10
          ).toFixed(1)} cm) kuralına uymuyor.`
        : `Belirlenen kurala göre ${labelLower} ${expected} mm (${(expected / 10).toFixed(
            1
          )} cm) olmalıdır. Algılanan: ${items[0].value} mm.`;

      issues.push({
        id: errorId,
        category: 'margins',
        severity,
        title: titleMismatch,
        description,
        ruleExpected: expectedStr,
        actualValue: actualStr,
        actualItems,
        location: formatSectionLocation(violating, location, locale),
        fixInstructions: exactFixBuilder(expected),
      });
    } else {
      issues.push({
        id: okId,
        category: 'margins',
        severity: 'success',
        title: titleOk,
        description: isEn
          ? actualItems.length > 1
            ? `${labelCapitalized} complies with the ${expected} mm rule standard.`
            : `${labelCapitalized} (${formattedAll}) complies with the ${expected} mm rule standard.`
          : actualItems.length > 1
          ? `${labelCapitalized} kural standardı olan ${expected} mm ile uyumludur.`
          : `${labelCapitalized} (${formattedAll}) kural standardı olan ${expected} mm ile uyumludur.`,
        ruleExpected: `${expected} mm`,
        actualValue: formattedAll,
        actualItems,
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    }
  } else if (rangeErrorId && (minVal != null || maxVal != null)) {
    const isMatch = (v: number) =>
      (minVal == null || v >= minVal - toleranceMm) &&
      (maxVal == null || v <= maxVal + toleranceMm);
    const violating = items.filter((it) => !isMatch(it.value));
    const violatingCount = sumCounts(violating);
    const actualItems = buildCountedValueItems(items, (v) => `${v} mm`, sectionUnit, { isMatch });
    const expRange =
      minVal != null && maxVal != null
        ? `${minVal} - ${maxVal} mm`
        : minVal != null
        ? isEn
          ? `At least ${minVal} mm`
          : `En az ${minVal} mm`
        : isEn
        ? `At most ${maxVal} mm`
        : `En fazla ${maxVal} mm`;

    if (violatingCount > 0) {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, majoritySeverity);
      const description = isEn
        ? actualItems.length > 1
          ? `${violatingCount} of ${totalSections} sections have a ${labelLower} outside the ${expRange} range.`
          : `${labelCapitalized} must be ${expRange}. Detected: ${items[0].value} mm.`
        : actualItems.length > 1
        ? `${totalSections} bölümden ${violatingCount} tanesinde ${labelLower} ${expRange} aralığı dışındadır.`
        : `${labelCapitalized} ${expRange} olmalıdır. Algılanan: ${items[0].value} mm.`;

      issues.push({
        id: rangeErrorId,
        category: 'margins',
        severity,
        title: titleRange || titleMismatch,
        description,
        ruleExpected: expRange,
        actualValue: formattedAll,
        actualItems,
        location: formatSectionLocation(violating, location, locale),
        fixInstructions: rangeFixBuilder
          ? rangeFixBuilder(expRange)
          : isEn
          ? `In Word, set the ${labelLower} within ${expRange}.`
          : `Word'de ${labelLower} değerini ${expRange} aralığında ayarlayın.`,
      });
    } else {
      issues.push({
        id: okId,
        category: 'margins',
        severity: 'success',
        title: titleOk,
        description: isEn
          ? actualItems.length > 1
            ? `${labelCapitalized} is within the specified range.`
            : `${labelCapitalized} (${formattedAll}) is within the specified range.`
          : actualItems.length > 1
          ? `${labelCapitalized} belirlenen aralığa uygundur.`
          : `${labelCapitalized} (${formattedAll}) belirlenen aralığa uygundur.`,
        ruleExpected: expRange,
        actualValue: formattedAll,
        actualItems,
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    }
  }
}

export function checkPageMargins(
  state: DocumentAnalysisState,
  rules: DocumentRules,
  locale: AuditLocale = 'tr'
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageSetup = rules.page_setup;
  const fileInfo = state.fileInfo;
  const isEn = locale === 'en';
  const sectionUnit = resolveLocaleUnitLabel('section', locale);

  const marginLeftMm = fileInfo.detectedMarginsMm?.left ?? 25.0;
  const marginRightMm = fileInfo.detectedMarginsMm?.right ?? 25.0;
  const marginTopMm = fileInfo.detectedMarginsMm?.top ?? 25.0;
  const marginBottomMm = fileInfo.detectedMarginsMm?.bottom ?? 25.0;
  const headerMarginMm = fileInfo.detectedMarginsMm?.header ?? 15.0;
  const footerMarginMm = fileInfo.detectedMarginsMm?.footer ?? 15.0;
  const gutterMarginMm = fileInfo.detectedMarginsMm?.gutter ?? 0.0;

  // Pick section distribution respecting protect_first_page when multi-section data is available
  const consistency = fileInfo.sectionSetupConsistency;
  const sectionDist =
    consistency &&
    rules.options?.protect_first_page &&
    consistency.excludingFirstSection &&
    consistency.excludingFirstSection.sectionCount > 0
      ? consistency.excludingFirstSection
      : consistency?.allSections;

  // 1. Paper Size Check
  if (pageSetup?.paper_size?.allowed && pageSetup.paper_size.allowed.length > 0) {
    const allowedPaper = pageSetup.paper_size.allowed;
    const detectedPaper = fileInfo.detectedPaperSize || 'A4';
    const paperItems =
      sectionDist && sectionDist.paperSizes.length > 0
        ? sectionDist.paperSizes
        : [{ value: detectedPaper, count: 1 }];
    const totalSections = sumCounts(paperItems);
    const isPaperMatch = (v: string) =>
      allowedPaper.some((p) => p.toLowerCase() === v.toLowerCase());
    const violating = paperItems.filter((it) => !isPaperMatch(it.value));
    const violatingCount = sumCounts(violating);
    const formattedAll = formatCountedValues(paperItems, (v) => v, sectionUnit);
    const actualItems = buildCountedValueItems(paperItems, (v) => v, sectionUnit, {
      isMatch: isPaperMatch,
    });

    if (violatingCount === 0) {
      issues.push({
        id: 'paper_size_check',
        category: 'margins',
        severity: 'success',
        title: isEn ? 'Paper Size Compliant' : 'Kağıt Boyutu Uygunluğu',
        description: isEn
          ? actualItems.length > 1
            ? `Document paper size complies with the allowed standard [${allowedPaper.join(', ')}].`
            : `Document paper size (${formattedAll}) complies with the allowed standard [${allowedPaper.join(', ')}].`
          : actualItems.length > 1
          ? `Belge kağıt boyutu kural standardına [${allowedPaper.join(', ')}] uygundur.`
          : `Belge kağıt boyutu (${formattedAll}) kural standardına [${allowedPaper.join(', ')}] uygundur.`,
        ruleExpected: allowedPaper.join(', '),
        actualValue: formattedAll,
        actualItems,
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    } else {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, 'critical');
      issues.push({
        id: 'paper_size_error',
        category: 'margins',
        severity,
        title: isEn ? 'Paper Size Mismatch' : 'Kağıt Boyutu Uyuşmazlığı',
        description: isEn
          ? actualItems.length > 1
            ? `${violatingCount} of ${totalSections} sections use a paper size outside [${allowedPaper.join(', ')}].`
            : `The rule requires paper size [${allowedPaper.join(', ')}]. Detected size: ${formattedAll}.`
          : actualItems.length > 1
          ? `${totalSections} bölümden ${violatingCount} tanesinde [${allowedPaper.join(
              ', '
            )}] dışı kağıt boyutu tespit edildi.`
          : `Belirlenen kural [${allowedPaper.join(
              ', '
            )}] kağıt boyutunu zorunlu kılmaktadır. Algılanan boyut: ${formattedAll}.`,
        ruleExpected: allowedPaper.join(', '),
        actualValue: formattedAll,
        actualItems,
        location: formatSectionLocation(violating, isEn ? 'Page Setup' : 'Sayfa Yapısı', locale),
        fixInstructions: isEn
          ? `In Word: go to Layout > Size > ${allowedPaper[0]}.`
          : `Word'de: Düzen (Layout) > Boyut (Size) > ${allowedPaper[0]} seçeneğini belirleyin.`,
      });
    }
  }

  // 2. Orientation Check
  if (pageSetup?.orientation?.allowed && pageSetup.orientation.allowed.length > 0) {
    const allowedOrients = pageSetup.orientation.allowed.map((o) => o.toLowerCase());
    const allowedOrient = allowedOrients[0];
    const detectedOrient = (fileInfo.detectedOrientation || 'portrait').toLowerCase();
    const formatOrientLabel = (o: string) =>
      o.toLowerCase() === 'landscape'
        ? isEn
          ? 'Landscape'
          : 'Yatay (Landscape)'
        : isEn
        ? 'Portrait'
        : 'Dikey (Portrait)';
    const orientLabel = formatOrientLabel(allowedOrient);

    const orientItems =
      sectionDist && sectionDist.orientations.length > 0
        ? sectionDist.orientations
        : [{ value: detectedOrient, count: 1 }];
    const totalSections = sumCounts(orientItems);
    const isOrientMatch = (v: string) => allowedOrients.includes(v.toLowerCase());
    const violating = orientItems.filter((it) => !isOrientMatch(it.value));
    const violatingCount = sumCounts(violating);
    const formattedAll = formatCountedValues(orientItems, formatOrientLabel, sectionUnit);
    const actualItems = buildCountedValueItems(orientItems, formatOrientLabel, sectionUnit, {
      isMatch: isOrientMatch,
    });

    if (violatingCount === 0) {
      issues.push({
        id: 'orientation_ok',
        category: 'margins',
        severity: 'success',
        title: isEn ? 'Page Orientation Compliant' : 'Sayfa Yönelimi Uygun',
        description: isEn
          ? actualItems.length > 1
            ? 'Page orientation matches the configured rule.'
            : `Page orientation (${formattedAll}) matches the configured rule.`
          : actualItems.length > 1
          ? `Sayfa yönelimi kural standardı ile eşleşmektedir.`
          : `Sayfa yönelimi (${formattedAll}) kural standardı ile eşleşmektedir.`,
        ruleExpected: orientLabel,
        actualValue: formattedAll,
        actualItems,
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    } else {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, 'critical');
      issues.push({
        id: 'orientation_error',
        category: 'margins',
        severity,
        title: isEn ? 'Page Orientation Mismatch' : 'Sayfa Yönelimi Uyuşmazlığı',
        description: isEn
          ? actualItems.length > 1
            ? `${violatingCount} of ${totalSections} sections violate the ${orientLabel} orientation rule.`
            : `The rule requires ${orientLabel} page orientation. Detected orientation: ${formattedAll}.`
          : actualItems.length > 1
          ? `${totalSections} bölümden ${violatingCount} tanesinde ${orientLabel} kuralı ihlal edildi.`
          : `Belirlenen kural ${orientLabel} sayfa yönelimini şart koşmaktadır. Algılanan yönelim: ${formattedAll}.`,
        ruleExpected: orientLabel,
        actualValue: formattedAll,
        actualItems,
        location: formatSectionLocation(violating, isEn ? 'Page Layout' : 'Sayfa Düzeni', locale),
        fixInstructions: isEn
          ? `In Word: go to Layout > Orientation > ${orientLabel}.`
          : `Word'de: Düzen > Yönlendirme (Orientation) > ${orientLabel} seçeneğini ayarlayın.`,
      });
    }
  }

  // 3. Left Margin (Sol Kenar Boşluğu)
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.left,
      dominantMm: marginLeftMm,
      distribution: sectionDist?.marginsMm.left,
      toleranceMm: 0.5,
      majoritySeverity: 'critical',
      errorId: 'margin_left_error',
      rangeErrorId: 'margin_left_range_error',
      okId: 'margin_left_ok',
      titleMismatch: isEn ? 'Left Margin Mismatch' : 'Sol Kenar Boşluğu Uyuşmazlığı',
      titleRange: isEn ? 'Left Margin Out of Range' : 'Sol Kenar Boşluğu Aralık Dışı',
      titleOk: isEn ? 'Left Margin Compliant' : 'Sol Kenar Boşluğu Uygun',
      labelLower: isEn ? 'left margin' : 'sol kenar boşluğu',
      location: isEn ? 'Left Margin' : 'Sol Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        isEn
          ? `In Word: go to Layout > Margins > Custom Margins and set Left to ${(exp / 10).toFixed(1)} cm.`
          : `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sol (Left) değerini ${(
              exp / 10
            ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) =>
        isEn
          ? `In Word: set the left margin within ${expRange}.`
          : `Word'de sol kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues,
    locale
  );

  // 4. Right Margin (Sağ Kenar Boşluğu)
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.right,
      dominantMm: marginRightMm,
      distribution: sectionDist?.marginsMm.right,
      toleranceMm: 0.5,
      majoritySeverity: 'critical',
      errorId: 'margin_right_error',
      rangeErrorId: 'margin_right_range_error',
      okId: 'margin_right_ok',
      titleMismatch: isEn ? 'Right Margin Mismatch' : 'Sağ Kenar Boşluğu Uyuşmazlığı',
      titleRange: isEn ? 'Right Margin Out of Range' : 'Sağ Kenar Boşluğu Aralık Dışı',
      titleOk: isEn ? 'Right Margin Compliant' : 'Sağ Kenar Boşluğu Uygun',
      labelLower: isEn ? 'right margin' : 'sağ kenar boşluğu',
      location: isEn ? 'Right Margin' : 'Sağ Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        isEn
          ? `In Word: go to Layout > Margins > Custom Margins and set Right to ${(exp / 10).toFixed(1)} cm.`
          : `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sağ (Right) değerini ${(
              exp / 10
            ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) =>
        isEn
          ? `In Word: set the right margin within ${expRange}.`
          : `Word'de sağ kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues,
    locale
  );

  // 5. Top Margin (Üst Kenar Boşluğu)
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.top,
      dominantMm: marginTopMm,
      distribution: sectionDist?.marginsMm.top,
      toleranceMm: 0.5,
      majoritySeverity: 'critical',
      errorId: 'margin_top_error',
      rangeErrorId: 'margin_top_range_error',
      okId: 'margin_top_ok',
      titleMismatch: isEn ? 'Top Margin Mismatch' : 'Üst Kenar Boşluğu Uyuşmazlığı',
      titleRange: isEn ? 'Top Margin Out of Range' : 'Üst Kenar Boşluğu Aralık Dışı',
      titleOk: isEn ? 'Top Margin Compliant' : 'Üst Kenar Boşluğu Uygun',
      labelLower: isEn ? 'top margin' : 'üst kenar boşluğu',
      location: isEn ? 'Top Margin' : 'Üst Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        isEn
          ? `In Word: go to Layout > Margins > Custom Margins and set Top to ${(exp / 10).toFixed(1)} cm.`
          : `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Üst (Top) değerini ${(
              exp / 10
            ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) =>
        isEn
          ? `In Word: set the top margin within ${expRange}.`
          : `Word'de üst kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues,
    locale
  );

  // 6. Bottom Margin (Alt Kenar Boşluğu)
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.bottom,
      dominantMm: marginBottomMm,
      distribution: sectionDist?.marginsMm.bottom,
      toleranceMm: 0.5,
      majoritySeverity: 'critical',
      errorId: 'margin_bottom_error',
      rangeErrorId: 'margin_bottom_range_error',
      okId: 'margin_bottom_ok',
      titleMismatch: isEn ? 'Bottom Margin Mismatch' : 'Alt Kenar Boşluğu Uyuşmazlığı',
      titleRange: isEn ? 'Bottom Margin Out of Range' : 'Alt Kenar Boşluğu Aralık Dışı',
      titleOk: isEn ? 'Bottom Margin Compliant' : 'Alt Kenar Boşluğu Uygun',
      labelLower: isEn ? 'bottom margin' : 'alt kenar boşluğu',
      location: isEn ? 'Bottom Margin' : 'Alt Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        isEn
          ? `In Word: go to Layout > Margins > Custom Margins and set Bottom to ${(exp / 10).toFixed(1)} cm.`
          : `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Alt (Bottom) değerini ${(
              exp / 10
            ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) =>
        isEn
          ? `In Word: set the bottom margin within ${expRange}.`
          : `Word'de alt kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues,
    locale
  );

  // 7. Header Margin Check
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.header,
      dominantMm: headerMarginMm,
      distribution: sectionDist?.marginsMm.header,
      toleranceMm: 3.0,
      majoritySeverity: 'warning',
      errorId: 'margin_header_diff',
      okId: 'margin_header_ok',
      titleMismatch: isEn
        ? 'Header Distance Mismatch'
        : 'Üstbilgi (Header) Kenar Boşluğu Uyuşmazlığı',
      titleOk: isEn ? 'Header Distance Compliant' : 'Üstbilgi Mesafesi Uygun',
      labelLower: isEn ? 'header distance from edge' : 'üstbilgi kenar mesafesi',
      location: isEn ? 'Header' : 'Üstbilgi',
      exactFixBuilder: () =>
        isEn
          ? 'In Word: go to Layout > Page Setup > Layout tab > adjust Header distance from edge.'
          : "Word'de: Düzen > Sayfa Yapısı > Düzen sekmesi > Kenardan Üstbilgi mesafesini ayarlayın.",
    },
    issues,
    locale
  );

  // 8. Footer Margin Check
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.footer,
      dominantMm: footerMarginMm,
      distribution: sectionDist?.marginsMm.footer,
      toleranceMm: 3.0,
      majoritySeverity: 'warning',
      errorId: 'margin_footer_diff',
      okId: 'margin_footer_ok',
      titleMismatch: isEn
        ? 'Footer Distance Mismatch'
        : 'Altbilgi (Footer) Kenar Boşluğu Uyuşmazlığı',
      titleOk: isEn ? 'Footer Distance Compliant' : 'Altbilgi Mesafesi Uygun',
      labelLower: isEn ? 'footer distance from edge' : 'altbilgi kenar mesafesi',
      location: isEn ? 'Footer' : 'Altbilgi',
      exactFixBuilder: () =>
        isEn
          ? 'In Word: go to Layout > Page Setup > Layout tab > adjust Footer distance from edge.'
          : "Word'de: Düzen > Sayfa Yapısı > Düzen sekmesi > Kenardan Altbilgi mesafesini ayarlayın.",
    },
    issues,
    locale
  );

  // 9. Gutter Margin Check (Cilt Payı)
  evaluateMarginMetric(
    {
      rule: pageSetup?.margins_mm?.gutter,
      dominantMm: gutterMarginMm,
      distribution: sectionDist?.marginsMm.gutter,
      toleranceMm: 1.0,
      majoritySeverity: 'warning',
      errorId: 'margin_gutter_diff',
      okId: 'margin_gutter_ok',
      titleMismatch: isEn
        ? 'Gutter Margin Mismatch'
        : 'Cilt Payı (Gutter) Boşluğu Uyuşmazlığı',
      titleOk: isEn ? 'Gutter Margin Compliant' : 'Cilt Payı Uygun',
      labelLower: isEn ? 'gutter margin' : 'cilt payı (gutter)',
      location: isEn ? 'Left / Binding Edge' : 'Sol / Cilt Kenarı',
      exactFixBuilder: () =>
        isEn
          ? 'In Word: go to Layout > Margins > Custom Margins and adjust the Gutter value.'
          : "Word'de: Düzen > Kenar Boşlukları > Özel Kenar Boşlukları > Cilt Payı (Gutter) değerini ayarlayın.",
    },
    issues,
    locale
  );

  return issues;
}
