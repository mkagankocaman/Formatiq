import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  RuleExactMinMax,
  ValueCountItem,
} from '../../types/document';
import {
  buildCountedValueItems,
  formatCountedValues,
  resolveProportionalSeverity,
} from './distributionFormatter';

function sumCounts<T extends string | number>(items: ValueCountItem<T>[]): number {
  return items.reduce((acc, it) => acc + it.count, 0);
}

function formatSectionLocation<T extends string | number>(
  violating: ValueCountItem<T>[],
  fallback: string
): string {
  const samples = violating
    .map((v) => v.sampleText)
    .filter((s): s is string => Boolean(s))
    .slice(0, 2);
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

function evaluateMarginMetric(config: MarginCheckConfig, issues: AuditIssue[]): void {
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

  const expected = rule?.exact;
  const minVal = rule?.min;
  const maxVal = rule?.max;

  const hasDist = Boolean(distribution && distribution.length > 0);
  const items = hasDist ? distribution! : [{ value: dominantMm, count: 1 }];
  const totalSections = sumCounts(items);
  const formattedAll = formatCountedValues(items, (v) => `${v} mm`, 'bölüm');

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
      'bölüm',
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
      const description =
        actualItems.length > 1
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
        location: formatSectionLocation(violating, location),
        fixInstructions: exactFixBuilder(expected),
      });
    } else {
      issues.push({
        id: okId,
        category: 'margins',
        severity: 'success',
        title: titleOk,
        description:
          actualItems.length > 1
            ? `${
                labelLower.charAt(0).toUpperCase() + labelLower.slice(1)
              } kural standardı olan ${expected} mm ile uyumludur.`
            : `${
                labelLower.charAt(0).toUpperCase() + labelLower.slice(1)
              } (${formattedAll}) kural standardı olan ${expected} mm ile uyumludur.`,
        ruleExpected: `${expected} mm`,
        actualValue: formattedAll,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  } else if (rangeErrorId && (minVal != null || maxVal != null)) {
    const isMatch = (v: number) =>
      (minVal == null || v >= minVal - toleranceMm) &&
      (maxVal == null || v <= maxVal + toleranceMm);
    const violating = items.filter((it) => !isMatch(it.value));
    const violatingCount = sumCounts(violating);
    const actualItems = buildCountedValueItems(items, (v) => `${v} mm`, 'bölüm', { isMatch });
    const expRange =
      minVal != null && maxVal != null
        ? `${minVal} - ${maxVal} mm`
        : minVal != null
        ? `En az ${minVal} mm`
        : `En fazla ${maxVal} mm`;

    if (violatingCount > 0) {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, majoritySeverity);
      const description =
        actualItems.length > 1
          ? `${totalSections} bölümden ${violatingCount} tanesinde ${labelLower} ${expRange} aralığı dışındadır.`
          : `${
              labelLower.charAt(0).toUpperCase() + labelLower.slice(1)
            } ${expRange} olmalıdır. Algılanan: ${items[0].value} mm.`;

      issues.push({
        id: rangeErrorId,
        category: 'margins',
        severity,
        title: titleRange || titleMismatch,
        description,
        ruleExpected: expRange,
        actualValue: formattedAll,
        actualItems,
        location: formatSectionLocation(violating, location),
        fixInstructions: rangeFixBuilder
          ? rangeFixBuilder(expRange)
          : `Word'de ${labelLower} değerini ${expRange} aralığında ayarlayın.`,
      });
    } else {
      issues.push({
        id: okId,
        category: 'margins',
        severity: 'success',
        title: titleOk,
        description:
          actualItems.length > 1
            ? `${
                labelLower.charAt(0).toUpperCase() + labelLower.slice(1)
              } belirlenen aralığa uygundur.`
            : `${
                labelLower.charAt(0).toUpperCase() + labelLower.slice(1)
              } (${formattedAll}) belirlenen aralığa uygundur.`,
        ruleExpected: expRange,
        actualValue: formattedAll,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }
}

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
    const formattedAll = formatCountedValues(paperItems, (v) => v, 'bölüm');
    const actualItems = buildCountedValueItems(paperItems, (v) => v, 'bölüm', {
      isMatch: isPaperMatch,
    });

    if (violatingCount === 0) {
      issues.push({
        id: 'paper_size_check',
        category: 'margins',
        severity: 'success',
        title: 'Kağıt Boyutu Uygunluğu',
        description:
          actualItems.length > 1
            ? `Belge kağıt boyutu kural standardına [${allowedPaper.join(', ')}] uygundur.`
            : `Belge kağıt boyutu (${formattedAll}) kural standardına [${allowedPaper.join(', ')}] uygundur.`,
        ruleExpected: allowedPaper.join(', '),
        actualValue: formattedAll,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    } else {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, 'critical');
      issues.push({
        id: 'paper_size_error',
        category: 'margins',
        severity,
        title: 'Kağıt Boyutu Uyuşmazlığı',
        description:
          actualItems.length > 1
            ? `${totalSections} bölümden ${violatingCount} tanesinde [${allowedPaper.join(
                ', '
              )}] dışı kağıt boyutu tespit edildi.`
            : `Belirlenen kural [${allowedPaper.join(
                ', '
              )}] kağıt boyutunu zorunlu kılmaktadır. Algılanan boyut: ${formattedAll}.`,
        ruleExpected: allowedPaper.join(', '),
        actualValue: formattedAll,
        actualItems,
        location: formatSectionLocation(violating, 'Sayfa Yapısı'),
        fixInstructions: `Word'de: Düzen (Layout) > Boyut (Size) > ${allowedPaper[0]} seçeneğini belirleyin.`,
      });
    }
  }

  // 2. Orientation Check
  if (pageSetup?.orientation?.allowed && pageSetup.orientation.allowed.length > 0) {
    const allowedOrients = pageSetup.orientation.allowed.map((o) => o.toLowerCase());
    const allowedOrient = allowedOrients[0];
    const detectedOrient = (fileInfo.detectedOrientation || 'portrait').toLowerCase();
    const formatOrientLabel = (o: string) =>
      o.toLowerCase() === 'landscape' ? 'Yatay (Landscape)' : 'Dikey (Portrait)';
    const orientLabel = formatOrientLabel(allowedOrient);

    const orientItems =
      sectionDist && sectionDist.orientations.length > 0
        ? sectionDist.orientations
        : [{ value: detectedOrient, count: 1 }];
    const totalSections = sumCounts(orientItems);
    const isOrientMatch = (v: string) => allowedOrients.includes(v.toLowerCase());
    const violating = orientItems.filter((it) => !isOrientMatch(it.value));
    const violatingCount = sumCounts(violating);
    const formattedAll = formatCountedValues(orientItems, formatOrientLabel, 'bölüm');
    const actualItems = buildCountedValueItems(orientItems, formatOrientLabel, 'bölüm', {
      isMatch: isOrientMatch,
    });

    if (violatingCount === 0) {
      issues.push({
        id: 'orientation_ok',
        category: 'margins',
        severity: 'success',
        title: 'Sayfa Yönelimi Uygun',
        description:
          actualItems.length > 1
            ? `Sayfa yönelimi kural standardı ile eşleşmektedir.`
            : `Sayfa yönelimi (${formattedAll}) kural standardı ile eşleşmektedir.`,
        ruleExpected: orientLabel,
        actualValue: formattedAll,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    } else {
      const severity = resolveProportionalSeverity(totalSections, violatingCount, 'critical');
      issues.push({
        id: 'orientation_error',
        category: 'margins',
        severity,
        title: 'Sayfa Yönelimi Uyuşmazlığı',
        description:
          actualItems.length > 1
            ? `${totalSections} bölümden ${violatingCount} tanesinde ${orientLabel} kuralı ihlal edildi.`
            : `Belirlenen kural ${orientLabel} sayfa yönelimini şart koşmaktadır. Algılanan yönelim: ${formattedAll}.`,
        ruleExpected: orientLabel,
        actualValue: formattedAll,
        actualItems,
        location: formatSectionLocation(violating, 'Sayfa Düzeni'),
        fixInstructions: `Word'de: Düzen > Yönlendirme (Orientation) > ${orientLabel} seçeneğini ayarlayın.`,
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
      titleMismatch: 'Sol Kenar Boşluğu Uyuşmazlığı',
      titleRange: 'Sol Kenar Boşluğu Aralık Dışı',
      titleOk: 'Sol Kenar Boşluğu Uygun',
      labelLower: 'sol kenar boşluğu',
      location: 'Sol Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sol (Left) değerini ${(
          exp / 10
        ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) => `Word'de sol kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues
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
      titleMismatch: 'Sağ Kenar Boşluğu Uyuşmazlığı',
      titleRange: 'Sağ Kenar Boşluğu Aralık Dışı',
      titleOk: 'Sağ Kenar Boşluğu Uygun',
      labelLower: 'sağ kenar boşluğu',
      location: 'Sağ Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Sağ (Right) değerini ${(
          exp / 10
        ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) => `Word'de sağ kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues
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
      titleMismatch: 'Üst Kenar Boşluğu Uyuşmazlığı',
      titleRange: 'Üst Kenar Boşluğu Aralık Dışı',
      titleOk: 'Üst Kenar Boşluğu Uygun',
      labelLower: 'üst kenar boşluğu',
      location: 'Üst Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Üst (Top) değerini ${(
          exp / 10
        ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) => `Word'de üst kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues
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
      titleMismatch: 'Alt Kenar Boşluğu Uyuşmazlığı',
      titleRange: 'Alt Kenar Boşluğu Aralık Dışı',
      titleOk: 'Alt Kenar Boşluğu Uygun',
      labelLower: 'alt kenar boşluğu',
      location: 'Alt Kenar',
      includeCmInExact: true,
      exactFixBuilder: (exp) =>
        `Word'de: 'Düzen' > 'Kenar Boşlukları' > 'Özel Kenar Boşlukları...' penceresinden Alt (Bottom) değerini ${(
          exp / 10
        ).toFixed(1)} cm yapın.`,
      rangeFixBuilder: (expRange) => `Word'de alt kenar boşluğunu ${expRange} aralığında ayarlayın.`,
    },
    issues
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
      titleMismatch: 'Üstbilgi (Header) Kenar Boşluğu Uyuşmazlığı',
      titleOk: 'Üstbilgi Mesafesi Uygun',
      labelLower: 'üstbilgi kenar mesafesi',
      location: 'Üstbilgi',
      exactFixBuilder: () =>
        "Word'de: Düzen > Sayfa Yapısı > Düzen sekmesi > Kenardan Üstbilgi mesafesini ayarlayın.",
    },
    issues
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
      titleMismatch: 'Altbilgi (Footer) Kenar Boşluğu Uyuşmazlığı',
      titleOk: 'Altbilgi Mesafesi Uygun',
      labelLower: 'altbilgi kenar mesafesi',
      location: 'Altbilgi',
      exactFixBuilder: () =>
        "Word'de: Düzen > Sayfa Yapısı > Düzen sekmesi > Kenardan Altbilgi mesafesini ayarlayın.",
    },
    issues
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
      titleMismatch: 'Cilt Payı (Gutter) Boşluğu Uyuşmazlığı',
      titleOk: 'Cilt Payı Uygun',
      labelLower: 'cilt payı (gutter)',
      location: 'Sol / Cilt Kenarı',
      exactFixBuilder: () =>
        "Word'de: Düzen > Kenar Boşlukları > Özel Kenar Boşlukları > Cilt Payı (Gutter) değerini ayarlayın.",
    },
    issues
  );

  return issues;
}
