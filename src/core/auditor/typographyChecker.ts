import {
  DocumentRules,
  AuditIssue,
  CompiledFontSizePair,
  DetectedValueListItem,
  DocumentAnalysisState,
  FontSizePairDistributionItem,
  TypographyDistributionItem,
  TypographyDistributionSet,
  ValueCountItem,
} from '../../types/document';
import { normalizeAlignment } from './ruleNormalizer';
import {
  AuditLocale,
  buildCountedValueItems,
  fromTypographyDistribution,
  formatCountedValues,
  resolveLocaleUnitLabel,
} from './distributionFormatter';

function formatOutlierLocations<T extends string | number>(
  outliers: TypographyDistributionItem<T>[],
  unit = '',
  valueFormatter?: (value: T) => string
): string {
  const top = outliers.slice(0, 2);
  const parts = top.map((o) => {
    const valStr = valueFormatter
      ? valueFormatter(o.value)
      : unit
      ? `${o.value} ${unit}`
      : `${o.value}`;
    return o.sampleText ? `${valStr} ("${o.sampleText}")` : valStr;
  });
  return parts.join('; ');
}

function sumOutlierParagraphs<T extends string | number>(
  outliers: TypographyDistributionItem<T>[]
): number {
  return outliers.reduce((acc, o) => acc + Math.max(1, o.paragraphCount), 0);
}

function sumValueCounts<T extends string | number>(items: ValueCountItem<T>[]): number {
  return items.reduce((acc, it) => acc + it.count, 0);
}

function formatAlignLabel(norm?: string, locale: AuditLocale = 'tr'): string {
  const isEn = locale === 'en';
  if (norm === 'justified') return isEn ? 'Justified' : 'İki Yana Yaslı (Justified)';
  if (norm === 'center') return isEn ? 'Center' : 'Ortalı (Center)';
  if (norm === 'right') return isEn ? 'Right' : 'Sağa Yaslı (Right)';
  return isEn ? 'Left' : 'Sola Yaslı (Left)';
}

function formatAlignShort(raw: string, locale: AuditLocale = 'tr'): string {
  const isEn = locale === 'en';
  const norm = normalizeAlignment(raw);
  if (norm === 'justified') return isEn ? 'Justified' : 'İki Yana Yaslı';
  if (norm === 'center') return isEn ? 'Center' : 'Ortalı';
  if (norm === 'right') return isEn ? 'Right' : 'Sağa Yaslı';
  return isEn ? 'Left' : 'Sola Yaslı';
}

function formatLineSpacingShort(v: number, locale: AuditLocale = 'tr'): string {
  if (locale !== 'en') return `${v} satır`;
  if (Math.abs(v - 1) < 0.001) return 'Single (1)';
  if (Math.abs(v - 2) < 0.001) return 'Double (2)';
  return `${v}x`;
}

function formatLineSpacingExpected(v: number, locale: AuditLocale = 'tr'): string {
  if (locale !== 'en') return `${v} Satır Aralığı`;
  if (Math.abs(v - 1) < 0.001) return 'Single (1) Line Spacing';
  if (Math.abs(v - 2) < 0.001) return 'Double (2) Line Spacing';
  return `${v} Line Spacing`;
}

function formatCompiledPairLabel(pair: CompiledFontSizePair): string {
  return pair.size_pt !== null && pair.size_pt !== undefined
    ? `${pair.font_family} (${pair.size_pt} pt)`
    : pair.font_family;
}

function checkPairedFontAndSize(
  validPairs: CompiledFontSizePair[],
  dist: TypographyDistributionSet | undefined,
  fallbackFont: string,
  fallbackSizePt: number,
  issues: AuditIssue[],
  locale: AuditLocale
): void {
  const isEn = locale === 'en';
  const paraUnit = resolveLocaleUnitLabel('paragraph', locale);
  const noChangesText = isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.';

  const expectedPairsLabel = validPairs.map(formatCompiledPairLabel).join(', ');
  const pairDist = dist?.fontSizePairs && dist.fontSizePairs.length > 0 ? dist.fontSizePairs : [];
  const dominantPair = pairDist[0];

  // Align dominant font selection with character-weighted body font distribution
  const dominantFont =
    dist?.fontFamilies?.[0]?.value ?? dominantPair?.fontFamily ?? fallbackFont;
  const dominantFontLower = dominantFont.trim().toLowerCase();
  const dominantPairForFont = pairDist.find(
    (item) => item.fontFamily.trim().toLowerCase() === dominantFontLower
  );
  const dominantSize =
    dominantPairForFont?.sizePt ?? dominantPair?.sizePt ?? fallbackSizePt;

  const sortedPairDist: FontSizePairDistributionItem[] =
    pairDist.length > 0
      ? [...pairDist].sort((a, b) =>
          b.paragraphCount !== a.paragraphCount
            ? b.paragraphCount - a.paragraphCount
            : b.charCount - a.charCount
        )
      : [
          {
            key: `${dominantFontLower}|${dominantSize}`,
            fontFamily: dominantFont,
            sizePt: dominantSize,
            paragraphCount: 1,
            charCount: 1,
          },
        ];

  const buildPairActualItems = (
    isItemMatch: (item: FontSizePairDistributionItem) => boolean
  ): DetectedValueListItem[] => {
    if (sortedPairDist.length === 1) {
      const only = sortedPairDist[0];
      return [
        {
          text: `${only.fontFamily} · ${only.sizePt} pt`,
          matchState: isItemMatch(only) ? 'match' : 'mismatch',
        },
      ];
    }
    return sortedPairDist.map((item) => ({
      text: `${item.fontFamily} · ${item.sizePt} pt (${Math.max(1, item.paragraphCount)} ${paraUnit})`,
      matchState: isItemMatch(item) ? 'match' : 'mismatch',
    }));
  };

  const chosenPair = validPairs.find(
    (p) => p.font_family.trim().toLowerCase() === dominantFontLower
  );

  // Case 1: Dominant font is not in the allowed pairs list
  if (!chosenPair) {
    const isAnyValidPair = (item: FontSizePairDistributionItem) =>
      validPairs.some(
        (p) =>
          p.font_family.trim().toLowerCase() === item.fontFamily.trim().toLowerCase() &&
          (p.size_pt === null ||
            p.size_pt === undefined ||
            Math.abs(item.sizePt - p.size_pt) <= 0.1)
      );
    const actualPairItems = buildPairActualItems(isAnyValidPair);
    const formattedPairsActual = actualPairItems.map((i) => i.text).join(', ');

    issues.push({
      id: 'font_family_error',
      category: 'typography',
      severity: 'critical',
      title: isEn
        ? 'Font–Size Pair Rule Violation'
        : 'Yazı Tipi ve Punto Eşleşmesi İhlali',
      description: isEn
        ? `The configured rule only allows these font–size pairs: ${expectedPairsLabel}. Detected dominant body format: "${dominantFont} · ${dominantSize} pt".`
        : `Belirlenen kural yalnızca şu yazı tipi–punto eşleşmelerine izin vermektedir: ${expectedPairsLabel}. Algılanan baskın gövde biçimi: "${dominantFont} · ${dominantSize} pt".`,
      ruleExpected: expectedPairsLabel,
      actualValue: formattedPairsActual,
      actualItems: actualPairItems,
      location: isEn ? 'All Body Text' : 'Tüm Gövde Metni',
      fixInstructions: isEn
        ? `In Word, format all body text using a single allowed pair (e.g., '${formatCompiledPairLabel(validPairs[0])}') or use 'Auto-Fix' to standardize automatically.`
        : `Word'de tüm gövde metnini izin verilen çiftlerden tek birine (ör. '${formatCompiledPairLabel(validPairs[0])}') çevirin veya 'Belgeyi Düzelt' ile otomatik eşitleyin.`,
    });
    return;
  }

  // Case 2: Dominant font matches `chosenPair` -> enforce document-wide single-pair consistency
  const chosenFontLower = chosenPair.font_family.trim().toLowerCase();
  const isChosenFont = (f: string) => f.trim().toLowerCase() === chosenFontLower;
  const chosenExpectedSize = chosenPair.size_pt;
  const isChosenSize = (sz: number) =>
    chosenExpectedSize === null ||
    chosenExpectedSize === undefined ||
    Math.abs(sz - chosenExpectedSize) <= 0.1;

  const actualPairItems = buildPairActualItems(
    (item) => isChosenFont(item.fontFamily) && isChosenSize(item.sizePt)
  );
  const formattedPairsActual = actualPairItems.map((i) => i.text).join(', ');

  const outlierFonts: TypographyDistributionItem<string>[] = dist?.fontFamilies
    ? dist.fontFamilies.filter((item) => !isChosenFont(item.value))
    : pairDist
        .filter((item) => !isChosenFont(item.fontFamily))
        .map((item) => ({
          value: item.fontFamily,
          paragraphCount: item.paragraphCount,
          charCount: item.charCount,
          sampleText: item.sampleText,
        }));

  if (outlierFonts.length > 0) {
    const count = sumOutlierParagraphs(outlierFonts);
    const outlierFontNames = outlierFonts.map((o) => o.value).join(', ');
    issues.push({
      id: 'font_family_outlier_error',
      category: 'typography',
      severity: 'warning',
      title: isEn
        ? `Mixed Font–Size Pair Usage (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
        : `Karışık Yazı Tipi–Punto Kullanımı (${count} Paragraf)`,
      description: isEn
        ? `A single valid font–size pair must be used consistently throughout the document. Although the dominant valid pair is "${formatCompiledPairLabel(chosenPair)}", a different font ([${outlierFontNames}]) was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
        : `Belge genelinde tek bir geçerli yazı tipi–punto çifti tutarlı olarak kullanılmalıdır. Baskın geçerli çift "${formatCompiledPairLabel(chosenPair)}" olmasına rağmen ${count} gövde paragrafında farklı yazı tipi ([${outlierFontNames}]) tespit edildi.`,
      ruleExpected: isEn
        ? `${formatCompiledPairLabel(chosenPair)} (Single pair across document)`
        : `${formatCompiledPairLabel(chosenPair)} (Belge genelinde tek çift)`,
      actualValue: formattedPairsActual,
      actualItems: actualPairItems,
      location: formatOutlierLocations(outlierFonts),
      fixInstructions: isEn
        ? `For consistency, change the outlier paragraphs to the dominant valid pair '${formatCompiledPairLabel(chosenPair)}' or use 'Auto-Fix' to standardize the entire body.`
        : `Belge içi tutarlılık için aykırı paragrafları baskın geçerli çift olan '${formatCompiledPairLabel(chosenPair)}' biçimine çevirin veya 'Belgeyi Düzelt' ile tüm gövdeyi eşitleyin.`,
    });
  } else {
    issues.push({
      id: 'font_family_ok',
      category: 'typography',
      severity: 'success',
      title: isEn ? 'Font Family Compliant' : 'Yazı Tipi Kurala Uygun',
      description: isEn
        ? `The font used ("${dominantFont}") consistently matches the allowed font–size pairs across all body text.`
        : `Kullanılan yazı tipi ("${dominantFont}") tüm gövde metninde tutarlı biçimde geçerli eşleşme listesiyle uyumludur.`,
      ruleExpected: expectedPairsLabel,
      actualValue: formattedPairsActual,
      actualItems: buildPairActualItems((item) => isChosenFont(item.fontFamily)),
      fixInstructions: noChangesText,
    });
  }

  // Paired size validation against `chosenPair.size_pt`
  if (chosenExpectedSize !== null && chosenExpectedSize !== undefined) {
    const isPairedSizeMatch = (v: number) => Math.abs(v - chosenExpectedSize) <= 0.1;
    const sizeItems = fromTypographyDistribution(dist?.fontSizesPt);
    const effectiveSizeItems =
      sizeItems.length > 0 ? sizeItems : [{ value: dominantSize, count: 1 }];
    const formattedSizes =
      formatCountedValues(sizeItems, (v) => `${v} pt`, paraUnit) || `${dominantSize} pt`;
    const actualSizeItems = buildCountedValueItems(
      effectiveSizeItems,
      (v) => `${v} pt`,
      paraUnit,
      { isMatch: isPairedSizeMatch }
    );
    const pairedExpectedLabel = isEn
      ? `${chosenExpectedSize} pt (for ${chosenPair.font_family})`
      : `${chosenExpectedSize} pt (${chosenPair.font_family} için)`;

    if (!isPairedSizeMatch(dominantSize)) {
      issues.push({
        id: 'font_size_error',
        category: 'typography',
        severity: 'critical',
        title: isEn
          ? 'Font Size Does Not Match Selected Font'
          : 'Seçilen Yazı Tipi ile Punto Eşleşmiyor',
        description: isEn
          ? `For the selected font '${chosenPair.font_family}', the rule requires exactly ${chosenExpectedSize} pt. Detected dominant size: ${dominantSize} pt.`
          : `Seçilen '${chosenPair.font_family}' yazı tipi için kural tam olarak ${chosenExpectedSize} pt gerektirmektedir. Algılanan baskın boyut: ${dominantSize} pt.`,
        ruleExpected: pairedExpectedLabel,
        actualValue: formattedSizes,
        actualItems: actualSizeItems,
        location: isEn ? 'Body Text Paragraphs' : 'Ana Metin Paragrafları',
        fixInstructions: isEn
          ? `Set all body text to ${chosenExpectedSize} pt to match '${chosenPair.font_family}', or use 'Auto-Fix' to repair automatically.`
          : `Seçtiğiniz '${chosenPair.font_family}' yazı tipine uygun olarak tüm ana metni ${chosenExpectedSize} pt yapın veya 'Belgeyi Düzelt' ile otomatik onarın.`,
      });
    } else {
      const outlierSizes = dist?.fontSizesPt
        ? dist.fontSizesPt.filter((item) => !isPairedSizeMatch(item.value))
        : [];
      if (outlierSizes.length > 0) {
        const count = sumOutlierParagraphs(outlierSizes);
        issues.push({
          id: 'font_size_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Paragraphs with Different Font Size (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Yazı Boyutu İçeren Paragraflar (${count} Paragraf)`,
          description: isEn
            ? `All body text must be ${chosenExpectedSize} pt for '${chosenPair.font_family}', but a different font size was detected in ${count} ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `Seçilen '${chosenPair.font_family}' çifti için tüm gövde metni ${chosenExpectedSize} pt olmalıdır; ancak ${count} paragrafta farklı yazı boyutu tespit edildi.`,
          ruleExpected: pairedExpectedLabel,
          actualValue: formattedSizes,
          actualItems: actualSizeItems,
          location: formatOutlierLocations(outlierSizes, 'pt'),
          fixInstructions: isEn
            ? `Set the listed paragraphs to ${chosenExpectedSize} pt to match the '${chosenPair.font_family}' pair.`
            : `Belirtilen paragrafları seçilen '${chosenPair.font_family}' çiftine uygun olarak ${chosenExpectedSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'font_size_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Body Font Size Compliant' : 'Ana Metin Yazı Boyutu Uygun',
          description: isEn
            ? `Body font size (${dominantSize} pt) matches the paired rule (${chosenExpectedSize} pt for '${chosenPair.font_family}') across all body paragraphs.`
            : `Ana metin puntosu (${dominantSize} pt), seçilen '${chosenPair.font_family}' yazı tipi eşleşmesiyle (${chosenExpectedSize} pt) tüm gövde paragraflarında tam uyumludur.`,
          ruleExpected: pairedExpectedLabel,
          actualValue: formattedSizes,
          actualItems: actualSizeItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }
}

export function checkTypography(
  state: DocumentAnalysisState,
  rules: DocumentRules,
  locale: AuditLocale = 'tr'
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const typography = rules.typography;
  const fileInfo = state.fileInfo;

  const isEn = locale === 'en';
  const paraUnit = resolveLocaleUnitLabel('paragraph', locale);
  const itemUnit = resolveLocaleUnitLabel('item', locale);
  const fnUnit = resolveLocaleUnitLabel('footnote', locale);
  const quoteUnit = resolveLocaleUnitLabel('quote', locale);
  const noChangesText = isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.';

  const fontFamily = fileInfo.detectedFontFamily ?? 'Times New Roman';
  const fontSizePt = fileInfo.detectedFontSizePt ?? 12.0;
  const lineSpacing = fileInfo.detectedLineSpacing ?? 1.5;
  const spaceBeforePt = fileInfo.detectedSpaceBeforePt ?? 0.0;
  const spaceAfterPt = fileInfo.detectedSpaceAfterPt ?? 0.0;
  const firstLineIndentCm = fileInfo.detectedFirstLineIndentCm ?? 0.0;
  const alignment = fileInfo.detectedAlignment ?? 'both';

  // Pick distribution excluding cover page when protect_first_page is enabled
  const consistency = fileInfo.typographyConsistency;
  const dist =
    consistency &&
    rules.options?.protect_first_page &&
    consistency.excludingFirstPage &&
    consistency.excludingFirstPage.bodyParagraphCount > 0
      ? consistency.excludingFirstPage
      : consistency?.allBody;

  // 1 & 2. Paired Font–Size Consistency Mode (when 2+ pairs have distinct sizes)
  const validFontSizePairs = (typography?.font_size_pairs || []).filter(
    (p): p is CompiledFontSizePair =>
      Boolean(p && typeof p.font_family === 'string' && p.font_family.trim().length > 0)
  );
  const hasDistinctPairedSizes =
    validFontSizePairs.length >= 2 &&
    new Set(
      validFontSizePairs.map((p) =>
        p.size_pt === null || p.size_pt === undefined ? 'null' : String(p.size_pt)
      )
    ).size > 1;

  if (hasDistinctPairedSizes) {
    checkPairedFontAndSize(validFontSizePairs, dist, fontFamily, fontSizePt, issues, locale);
  } else {
    // 1. Allowed Font Families (Dominant + Paragraf/Run Aykırı Değer Kontrolü)
    const allowedFonts =
      typography?.allowed_font_families || typography?.body_text?.font_family?.allowed;
    if (allowedFonts && allowedFonts.length > 0) {
      const isFontMatch = (v: string) =>
        allowedFonts.some((f) => f.trim().toLowerCase() === v.trim().toLowerCase());
      const isFontAllowed = isFontMatch(fontFamily);
      const fontItems = fromTypographyDistribution(dist?.fontFamilies);
      const effectiveFontItems =
        fontItems.length > 0 ? fontItems : [{ value: fontFamily, count: 1 }];
      const formattedFonts =
        formatCountedValues(fontItems, (v) => v, paraUnit) || fontFamily;
      const actualFontItems = buildCountedValueItems(effectiveFontItems, (v) => v, paraUnit, {
        isMatch: isFontMatch,
      });

      if (!isFontAllowed) {
        issues.push({
          id: 'font_family_error',
          category: 'typography',
          severity: 'critical',
          title: isEn ? 'Font Family Rule Violation' : 'Yazı Tipi (Font) Kural İhlali',
          description: isEn
            ? `The rule only allows [${allowedFonts.join(', ')}] fonts. Detected dominant font: "${fontFamily}".`
            : `Belirlenen kural yalnızca [${allowedFonts.join(', ')}] yazı tiplerine izin vermektedir. Algılanan baskın yazı tipi: "${fontFamily}".`,
          ruleExpected: allowedFonts.join(', '),
          actualValue: formattedFonts,
          actualItems: actualFontItems,
          location: isEn ? 'All Body Text' : 'Tüm Gövde Metni',
          fixInstructions: isEn
            ? `In Word: select all text (Ctrl + A) > Home tab > set Font to '${allowedFonts[0]}'.`
            : `Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Tipini '${allowedFonts[0]}' olarak değiştirin.`,
        });
      } else {
        const outlierFonts = dist
          ? dist.fontFamilies.filter((item) => !isFontMatch(item.value))
          : [];

        if (outlierFonts.length > 0) {
          const count = sumOutlierParagraphs(outlierFonts);
          const listStr = outlierFonts.map((o) => o.value).join(', ');
          issues.push({
            id: 'font_family_outlier_error',
            category: 'typography',
            severity: 'warning',
            title: isEn
              ? `Mixed Font Family Usage (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
              : `Karışık Yazı Tipi Kullanımı (${count} Paragraf)`,
            description: isEn
              ? actualFontItems.length > 1
                ? `Although most body text uses "${fontFamily}", a disallowed font was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
                : `Although most body text uses "${fontFamily}", disallowed font [${listStr}] was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
              : actualFontItems.length > 1
              ? `Ana metnin büyük kısmı "${fontFamily}" olsa da ${count} gövde paragrafında izin verilmeyen yazı tipi tespit edildi.`
              : `Ana metnin büyük kısmı "${fontFamily}" olsa da ${count} gövde paragrafında izin verilmeyen [${listStr}] yazı tipi tespit edildi.`,
            ruleExpected: allowedFonts.join(', '),
            actualValue: formattedFonts,
            actualItems: actualFontItems,
            location: formatOutlierLocations(outlierFonts),
            fixInstructions: isEn
              ? `Change paragraphs with outlier fonts to '${allowedFonts[0]}' or use 'Auto-Fix' to standardize all text.`
              : `Aykırı yazı tipine sahip paragrafları '${allowedFonts[0]}' fontuna çevirin veya 'Belgeyi Düzelt' ile tümünü eşitleyin.`,
          });
        } else {
          issues.push({
            id: 'font_family_ok',
            category: 'typography',
            severity: 'success',
            title: isEn ? 'Font Family Compliant' : 'Yazı Tipi Kurala Uygun',
            description: isEn
              ? `The font used ("${fontFamily}") complies with the allowed font list across all body text.`
              : `Kullanılan yazı tipi ("${fontFamily}") tüm gövde metninde belirlenen font listesiyle uyumludur.`,
            ruleExpected: allowedFonts.join(', '),
            actualValue: formattedFonts,
            actualItems: actualFontItems,
            fixInstructions: noChangesText,
          });
        }
      }
    }

    // 2. Body Font Size (Punto)
    const expectedSize = typography?.body_text?.size_pt?.exact;
    const minSize = typography?.body_text?.size_pt?.min;
    const maxSize = typography?.body_text?.size_pt?.max;
    const sizeItems = fromTypographyDistribution(dist?.fontSizesPt);
    const effectiveSizeItems =
      sizeItems.length > 0 ? sizeItems : [{ value: fontSizePt, count: 1 }];
    const formattedSizes =
      formatCountedValues(sizeItems, (v) => `${v} pt`, paraUnit) || `${fontSizePt} pt`;

    if (expectedSize !== null && expectedSize !== undefined) {
      const isSizeMatch = (v: number) => Math.abs(v - expectedSize) <= 0.1;
      const actualSizeItems = buildCountedValueItems(
        effectiveSizeItems,
        (v) => `${v} pt`,
        paraUnit,
        { isMatch: isSizeMatch }
      );
      if (!isSizeMatch(fontSizePt)) {
        issues.push({
          id: 'font_size_error',
          category: 'typography',
          severity: 'critical',
          title: isEn
            ? 'Body Font Size Mismatch'
            : 'Ana Metin Yazı Boyutu (Punto) Uyuşmazlığı',
          description: isEn
            ? `According to the rule, body text must be exactly ${expectedSize} pt. Detected dominant size: ${fontSizePt} pt.`
            : `Belirlenen kurala göre ana metin tam olarak ${expectedSize} pt olmalıdır. Algılanan baskın boyut: ${fontSizePt} pt.`,
          ruleExpected: `${expectedSize} pt`,
          actualValue: formattedSizes,
          actualItems: actualSizeItems,
          location: isEn ? 'Body Text Paragraphs' : 'Ana Metin Paragrafları',
          fixInstructions: isEn
            ? `In Word: select all text (Ctrl + A) > Home tab > set Font Size to '${expectedSize}' pt.`
            : `Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Boyutunu '${expectedSize}' pt yapın.`,
        });
      } else {
        const outlierSizes = dist
          ? dist.fontSizesPt.filter((item) => !isSizeMatch(item.value))
          : [];
        if (outlierSizes.length > 0) {
          const count = sumOutlierParagraphs(outlierSizes);
          const listStr = outlierSizes.map((o) => `${o.value} pt`).join(', ');
          issues.push({
            id: 'font_size_outlier_error',
            category: 'typography',
            severity: 'warning',
            title: isEn
              ? `Paragraphs with Different Font Size (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
              : `Farklı Yazı Boyutu İçeren Paragraflar (${count} Paragraf)`,
            description: isEn
              ? actualSizeItems.length > 1
                ? `Although most body text is ${expectedSize} pt, a different font size was detected in ${count} ${count === 1 ? 'paragraph' : 'paragraphs'}.`
                : `Although most body text is ${expectedSize} pt, [${listStr}] was detected in ${count} ${count === 1 ? 'paragraph' : 'paragraphs'}.`
              : actualSizeItems.length > 1
              ? `Ana metnin çoğunluğu ${expectedSize} pt olsa da ${count} paragrafta farklı yazı boyutu tespit edildi.`
              : `Ana metnin çoğunluğu ${expectedSize} pt olsa da ${count} paragrafta [${listStr}] tespit edildi.`,
            ruleExpected: `${expectedSize} pt`,
            actualValue: formattedSizes,
            actualItems: actualSizeItems,
            location: formatOutlierLocations(outlierSizes, 'pt'),
            fixInstructions: isEn
              ? `Adjust the listed paragraphs to ${expectedSize} pt.`
              : `Belirtilen paragrafları ${expectedSize} pt olarak düzeltin.`,
          });
        } else {
          issues.push({
            id: 'font_size_ok',
            category: 'typography',
            severity: 'success',
            title: isEn ? 'Body Font Size Compliant' : 'Ana Metin Yazı Boyutu Uygun',
            description: isEn
              ? `Body font size (${fontSizePt} pt) matches the rule across all body paragraphs.`
              : `Ana metin puntosu (${fontSizePt} pt) tüm gövde paragraflarında kural standardı ile tam eşleşmektedir.`,
            ruleExpected: `${expectedSize} pt`,
            actualValue: formattedSizes,
            actualItems: actualSizeItems,
            fixInstructions: noChangesText,
          });
        }
      }
    } else if (minSize != null || maxSize != null) {
      const isSizeRangeMatch = (v: number) =>
        (minSize == null || v >= minSize - 0.1) &&
        (maxSize == null || v <= maxSize + 0.1);
      const actualSizeItems = buildCountedValueItems(
        effectiveSizeItems,
        (v) => `${v} pt`,
        paraUnit,
        { isMatch: isSizeRangeMatch }
      );
      const expRange =
        minSize != null && maxSize != null
          ? `${minSize} - ${maxSize} pt`
          : minSize != null
          ? isEn
            ? `At least ${minSize} pt`
            : `En az ${minSize} pt`
          : isEn
          ? `At most ${maxSize} pt`
          : `En fazla ${maxSize} pt`;
      if (!isSizeRangeMatch(fontSizePt)) {
        issues.push({
          id: 'font_size_range_error',
          category: 'typography',
          severity: 'critical',
          title: isEn ? 'Font Size Out of Range' : 'Yazı Boyutu Aralık Dışı',
          description: isEn
            ? `Body font size must be ${expRange}. Detected: ${fontSizePt} pt.`
            : `Ana metin puntosu ${expRange} olmalıdır. Algılanan: ${fontSizePt} pt.`,
          ruleExpected: expRange,
          actualValue: formattedSizes,
          actualItems: actualSizeItems,
          fixInstructions: isEn
            ? `In Word: set the text font size within ${expRange}.`
            : `Word'de metin boyutunu ${expRange} aralığına ayarlayın.`,
        });
      } else {
        const outlierSizes = dist
          ? dist.fontSizesPt.filter((item) => !isSizeRangeMatch(item.value))
          : [];
        if (outlierSizes.length > 0) {
          const count = sumOutlierParagraphs(outlierSizes);
          issues.push({
            id: 'font_size_outlier_error',
            category: 'typography',
            severity: 'warning',
            title: isEn
              ? `Paragraphs with Out-of-Range Font Size (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
              : `Aralık Dışı Yazı Boyutu İçeren Paragraflar (${count} Paragraf)`,
            description: isEn
              ? `Font sizes outside ${expRange} were detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
              : `${count} gövde paragrafında ${expRange} aralığı dışında yazı boyutu tespit edildi.`,
            ruleExpected: expRange,
            actualValue: formattedSizes,
            actualItems: actualSizeItems,
            location: formatOutlierLocations(outlierSizes, 'pt'),
            fixInstructions: isEn
              ? `Adjust the listed paragraphs to fall within ${expRange}.`
              : `Belirtilen paragrafları ${expRange} aralığına ayarlayın.`,
          });
        } else {
          issues.push({
            id: 'font_size_range_ok',
            category: 'typography',
            severity: 'success',
            title: isEn ? 'Body Font Size Compliant' : 'Ana Metin Yazı Boyutu Uygun',
            description: isEn
              ? `Body font size (${fontSizePt} pt) is within the allowed range.`
              : `Ana metin puntosu (${fontSizePt} pt) izin verilen aralıktadır.`,
            ruleExpected: expRange,
            actualValue: formattedSizes,
            actualItems: actualSizeItems,
            fixInstructions: noChangesText,
          });
        }
      }
    }
  }

  // 3. Line Spacing (Satır Aralığı)
  const spacingRule = typography?.body_text?.line_spacing_value;
  const expectedSpacing = spacingRule?.exact;
  const minSpacing = spacingRule?.min;
  const maxSpacing = spacingRule?.max;
  const spacingItems = fromTypographyDistribution(dist?.lineSpacings);
  const effectiveSpacingItems =
    spacingItems.length > 0 ? spacingItems : [{ value: lineSpacing, count: 1 }];
  const formattedSpacings =
    formatCountedValues(spacingItems, (v) => formatLineSpacingShort(v, locale), paraUnit) ||
    formatLineSpacingExpected(lineSpacing, locale);

  if (expectedSpacing !== null && expectedSpacing !== undefined) {
    const isSpacingMatch = (v: number) => Math.abs(v - expectedSpacing) <= 0.06;
    const actualSpacingItems = buildCountedValueItems(
      effectiveSpacingItems,
      (v) => formatLineSpacingShort(v, locale),
      paraUnit,
      { isMatch: isSpacingMatch }
    );
    const expectedSpacingLabel = formatLineSpacingExpected(expectedSpacing, locale);
    if (!isSpacingMatch(lineSpacing)) {
      issues.push({
        id: 'line_spacing_error',
        category: 'typography',
        severity: 'critical',
        title: isEn ? 'Line Spacing Mismatch' : 'Satır Aralığı Uyuşmazlığı',
        description: isEn
          ? `According to the rule, body text line spacing must be ${formatLineSpacingShort(expectedSpacing, locale)}. Detected: ${formatLineSpacingShort(lineSpacing, locale)}.`
          : `Belirlenen kurala göre ana metin satır aralığı ${expectedSpacing} satır olmalıdır. Algılanan: ${lineSpacing} satır.`,
        ruleExpected: expectedSpacingLabel,
        actualValue: formattedSpacings,
        actualItems: actualSpacingItems,
        location: isEn ? 'All Paragraphs' : 'Tüm Paragraflar',
        fixInstructions: isEn
          ? `In Word: select the text > Home > Line and Paragraph Spacing > choose '${expectedSpacing}'.`
          : `Word'de: Metni seçin > 'Giriş' > 'Satır ve Paragraf Aralığı' simgesine tıklayıp '${expectedSpacing}' seçin.`,
      });
    } else {
      const outlierSpacings = dist
        ? dist.lineSpacings.filter((item) => !isSpacingMatch(item.value))
        : [];
      if (outlierSpacings.length > 0) {
        const count = sumOutlierParagraphs(outlierSpacings);
        const listStr = outlierSpacings.map((o) => `${o.value}`).join(', ');
        issues.push({
          id: 'line_spacing_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Paragraphs with Different Line Spacing (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Satır Aralığı İçeren Paragraflar (${count} Paragraf)`,
          description: isEn
            ? actualSpacingItems.length > 1
              ? `Although overall line spacing is ${formatLineSpacingShort(expectedSpacing, locale)}, a different line spacing was detected in ${count} ${count === 1 ? 'paragraph' : 'paragraphs'}.`
              : `Although overall line spacing is ${formatLineSpacingShort(expectedSpacing, locale)}, [${listStr}] line spacing was detected in ${count} ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : actualSpacingItems.length > 1
            ? `Genel satır aralığı ${expectedSpacing} olsa da ${count} paragrafta farklı satır aralığı tespit edildi.`
            : `Genel satır aralığı ${expectedSpacing} olsa da ${count} paragrafta [${listStr}] satır aralığı tespit edildi.`,
          ruleExpected: expectedSpacingLabel,
          actualValue: formattedSpacings,
          actualItems: actualSpacingItems,
          location: isEn
            ? formatOutlierLocations(outlierSpacings, '', (v) => formatLineSpacingShort(v, 'en'))
            : formatOutlierLocations(outlierSpacings, 'satır'),
          fixInstructions: isEn
            ? `Adjust paragraphs with different line spacing to ${formatLineSpacingShort(expectedSpacing, locale)}.`
            : `Farklı satır aralığına sahip paragrafları ${expectedSpacing} satır aralığına getirin.`,
        });
      } else {
        issues.push({
          id: 'line_spacing_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Line Spacing Compliant' : 'Satır Aralığı Doğru',
          description: isEn
            ? `Body line spacing (${formatLineSpacingShort(lineSpacing, locale)}) matches the ${formatLineSpacingShort(expectedSpacing, locale)} standard across all body paragraphs.`
            : `Ana metin satır aralığı (${lineSpacing}) tüm gövde paragraflarında kural standardı olan ${expectedSpacing} ile tam uyumludur.`,
          ruleExpected: expectedSpacingLabel,
          actualValue:
            spacingItems.length > 1
              ? formattedSpacings
              : isEn
              ? formatLineSpacingShort(lineSpacing, 'en')
              : `${lineSpacing}`,
          actualItems: actualSpacingItems,
          fixInstructions: noChangesText,
        });
      }
    }
  } else if (minSpacing != null || maxSpacing != null) {
    const isSpacingRangeMatch = (v: number) =>
      (minSpacing == null || v >= minSpacing - 0.06) &&
      (maxSpacing == null || v <= maxSpacing + 0.06);
    const actualSpacingItems = buildCountedValueItems(
      effectiveSpacingItems,
      (v) => formatLineSpacingShort(v, locale),
      paraUnit,
      { isMatch: isSpacingRangeMatch }
    );
    const expRange =
      minSpacing != null && maxSpacing != null
        ? isEn
          ? `${minSpacing} - ${maxSpacing} lines`
          : `${minSpacing} - ${maxSpacing} satır`
        : minSpacing != null
        ? isEn
          ? `At least ${minSpacing} lines`
          : `En az ${minSpacing} satır`
        : isEn
        ? `At most ${maxSpacing} lines`
        : `En fazla ${maxSpacing} satır`;
    if (!isSpacingRangeMatch(lineSpacing)) {
      issues.push({
        id: 'line_spacing_range_error',
        category: 'typography',
        severity: 'critical',
        title: isEn ? 'Line Spacing Out of Range' : 'Satır Aralığı Aralık Dışı',
        description: isEn
          ? `Body line spacing must be ${expRange}. Detected: ${formatLineSpacingShort(lineSpacing, locale)}.`
          : `Ana metin satır aralığı ${expRange} olmalıdır. Algılanan: ${lineSpacing} satır.`,
        ruleExpected: expRange,
        actualValue: formattedSpacings,
        actualItems: actualSpacingItems,
        location: isEn ? 'All Paragraphs' : 'Tüm Paragraflar',
        fixInstructions: isEn
          ? `In Word: set line spacing within ${expRange}.`
          : `Word'de satır aralığını ${expRange} aralığına ayarlayın.`,
      });
    } else {
      const outlierSpacings = dist
        ? dist.lineSpacings.filter((item) => !isSpacingRangeMatch(item.value))
        : [];
      if (outlierSpacings.length > 0) {
        const count = sumOutlierParagraphs(outlierSpacings);
        issues.push({
          id: 'line_spacing_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Paragraphs with Out-of-Range Line Spacing (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Aralık Dışı Satır Aralığı İçeren Paragraflar (${count} Paragraf)`,
          description: isEn
            ? `Line spacing outside ${expRange} was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında ${expRange} aralığı dışında satır aralığı tespit edildi.`,
          ruleExpected: expRange,
          actualValue: formattedSpacings,
          actualItems: actualSpacingItems,
          location: isEn
            ? formatOutlierLocations(outlierSpacings, '', (v) => formatLineSpacingShort(v, 'en'))
            : formatOutlierLocations(outlierSpacings, 'satır'),
          fixInstructions: isEn
            ? `Adjust line spacing of the listed paragraphs to fall within ${expRange}.`
            : `Belirtilen paragrafların satır aralığını ${expRange} aralığına getirin.`,
        });
      } else {
        issues.push({
          id: 'line_spacing_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Line Spacing Compliant' : 'Satır Aralığı Doğru',
          description: isEn
            ? `Body line spacing (${formatLineSpacingShort(lineSpacing, locale)}) is within the allowed range.`
            : `Ana metin satır aralığı (${lineSpacing}) izin verilen aralıktadır.`,
          ruleExpected: expRange,
          actualValue:
            spacingItems.length > 1
              ? formattedSpacings
              : isEn
              ? formatLineSpacingShort(lineSpacing, 'en')
              : `${lineSpacing}`,
          actualItems: actualSpacingItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  // 4. Paragraph Space Before / After
  const spaceBeforeRule = typography?.body_text?.space_before_pt;
  const expectedSpaceBefore = spaceBeforeRule?.exact;
  const minSpaceBefore = spaceBeforeRule?.min;
  const maxSpaceBefore = spaceBeforeRule?.max;
  const beforeItems = fromTypographyDistribution(dist?.spaceBeforePts);
  const effectiveBeforeItems =
    beforeItems.length > 0 ? beforeItems : [{ value: spaceBeforePt, count: 1 }];
  const formattedBefore =
    formatCountedValues(beforeItems, (v) => `${v} pt`, paraUnit) || `${spaceBeforePt} pt`;

  if (expectedSpaceBefore !== null && expectedSpaceBefore !== undefined) {
    const isBeforeMatch = (v: number) => Math.abs(v - expectedSpaceBefore) <= 1.0;
    const actualBeforeItems = buildCountedValueItems(
      effectiveBeforeItems,
      (v) => `${v} pt`,
      paraUnit,
      { isMatch: isBeforeMatch }
    );
    if (!isBeforeMatch(spaceBeforePt)) {
      issues.push({
        id: 'space_before_error',
        category: 'typography',
        severity: 'warning',
        title: isEn
          ? 'Paragraph Space Before Mismatch'
          : 'Paragraf Öncesi Boşluk Uyuşmazlığı',
        description: isEn
          ? `According to the rule, paragraphs must have ${expectedSpaceBefore} pt spacing BEFORE them. Detected: ${spaceBeforePt} pt.`
          : `Belirlenen kurala göre paragrafların ÖNCESİNDE ${expectedSpaceBefore} pt boşluk bırakılmalıdır. Algılanan: ${spaceBeforePt} pt.`,
        ruleExpected: isEn ? `${expectedSpaceBefore} pt Before` : `${expectedSpaceBefore} pt Önce`,
        actualValue: formattedBefore,
        actualItems: actualBeforeItems,
        fixInstructions: isEn
          ? `In Word: open Paragraph Settings > Spacing > Before and set it to '${expectedSpaceBefore} pt'.`
          : `Word'de: Paragraf Ayarları > Aralık (Spacing) > Önce (Before): '${expectedSpaceBefore} pt' yapın.`,
      });
    } else {
      const outliers = dist
        ? dist.spaceBeforePts.filter((item) => !isBeforeMatch(item.value))
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'space_before_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Inconsistent Space Before (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Paragraf Öncesi Boşluk (${count} Paragraf)`,
          description: isEn
            ? `Non-compliant spacing before paragraphs was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında kural dışı paragraf öncesi boşluk tespit edildi.`,
          ruleExpected: isEn
            ? `${expectedSpaceBefore} pt Before`
            : `${expectedSpaceBefore} pt Önce`,
          actualValue: formattedBefore,
          actualItems: actualBeforeItems,
          location: formatOutlierLocations(outliers, 'pt'),
          fixInstructions: isEn
            ? `Set Spacing Before to ${expectedSpaceBefore} pt on the listed paragraphs.`
            : `İlgili paragraflarda Önce (Before) boşluğunu ${expectedSpaceBefore} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'space_before_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Paragraph Space Before Compliant' : 'Paragraf Öncesi Boşluk Uygun',
          description: isEn
            ? `Spacing before paragraphs (${spaceBeforePt} pt) matches the rule standard.`
            : `Paragraf öncesi boşluk (${spaceBeforePt} pt) kural standardı ile tam uyumludur.`,
          ruleExpected: `${expectedSpaceBefore} pt`,
          actualValue: formattedBefore,
          actualItems: actualBeforeItems,
          fixInstructions: noChangesText,
        });
      }
    }
  } else if (minSpaceBefore != null || maxSpaceBefore != null) {
    const isBeforeRangeMatch = (v: number) =>
      (minSpaceBefore == null || v >= minSpaceBefore - 1.0) &&
      (maxSpaceBefore == null || v <= maxSpaceBefore + 1.0);
    const actualBeforeItems = buildCountedValueItems(
      effectiveBeforeItems,
      (v) => `${v} pt`,
      paraUnit,
      { isMatch: isBeforeRangeMatch }
    );
    const expRange =
      minSpaceBefore != null && maxSpaceBefore != null
        ? `${minSpaceBefore} - ${maxSpaceBefore} pt`
        : minSpaceBefore != null
        ? isEn
          ? `At least ${minSpaceBefore} pt`
          : `En az ${minSpaceBefore} pt`
        : isEn
        ? `At most ${maxSpaceBefore} pt`
        : `En fazla ${maxSpaceBefore} pt`;
    if (!isBeforeRangeMatch(spaceBeforePt)) {
      issues.push({
        id: 'space_before_range_error',
        category: 'typography',
        severity: 'warning',
        title: isEn
          ? 'Paragraph Space Before Out of Range'
          : 'Paragraf Öncesi Boşluk Aralık Dışı',
        description: isEn
          ? `Paragraph space before must be ${expRange}. Detected: ${spaceBeforePt} pt.`
          : `Paragraf öncesi boşluk ${expRange} olmalıdır. Algılanan: ${spaceBeforePt} pt.`,
        ruleExpected: expRange,
        actualValue: formattedBefore,
        actualItems: actualBeforeItems,
        fixInstructions: isEn
          ? `In Word: set paragraph space before within ${expRange}.`
          : `Word'de paragraf öncesi boşluğu ${expRange} aralığında ayarlayın.`,
      });
    } else {
      const outliers = dist
        ? dist.spaceBeforePts.filter((item) => !isBeforeRangeMatch(item.value))
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'space_before_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Inconsistent Space Before (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Paragraf Öncesi Boşluk (${count} Paragraf)`,
          description: isEn
            ? `Spacing before outside ${expRange} was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında ${expRange} aralığı dışında paragraf öncesi boşluk tespit edildi.`,
          ruleExpected: expRange,
          actualValue: formattedBefore,
          actualItems: actualBeforeItems,
          location: formatOutlierLocations(outliers, 'pt'),
          fixInstructions: isEn
            ? `Set Spacing Before within ${expRange} on the listed paragraphs.`
            : `İlgili paragraflarda Önce (Before) boşluğunu ${expRange} aralığına ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'space_before_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Paragraph Space Before Compliant' : 'Paragraf Öncesi Boşluk Uygun',
          description: isEn
            ? `Spacing before paragraphs (${spaceBeforePt} pt) complies with the rule standard.`
            : `Paragraf öncesi boşluk (${spaceBeforePt} pt) kural standartlarına uygundur.`,
          ruleExpected: expRange,
          actualValue: formattedBefore,
          actualItems: actualBeforeItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  const spaceAfterRule = typography?.body_text?.space_after_pt;
  const expectedSpaceAfter = spaceAfterRule?.exact;
  const minSpaceAfter = spaceAfterRule?.min;
  const maxSpaceAfter = spaceAfterRule?.max;
  const afterItems = fromTypographyDistribution(dist?.spaceAfterPts);
  const effectiveAfterItems =
    afterItems.length > 0 ? afterItems : [{ value: spaceAfterPt, count: 1 }];
  const formattedAfter =
    formatCountedValues(afterItems, (v) => `${v} pt`, paraUnit) || `${spaceAfterPt} pt`;

  if (expectedSpaceAfter !== null && expectedSpaceAfter !== undefined) {
    const isAfterMatch = (v: number) => Math.abs(v - expectedSpaceAfter) <= 1.0;
    const actualAfterItems = buildCountedValueItems(
      effectiveAfterItems,
      (v) => `${v} pt`,
      paraUnit,
      { isMatch: isAfterMatch }
    );
    if (!isAfterMatch(spaceAfterPt)) {
      issues.push({
        id: 'space_after_error',
        category: 'typography',
        severity: 'warning',
        title: isEn
          ? 'Paragraph Space After Mismatch'
          : 'Paragraf Sonrası Boşluk Uyuşmazlığı',
        description: isEn
          ? `According to the rule, paragraphs must have ${expectedSpaceAfter} pt spacing AFTER them. Detected: ${spaceAfterPt} pt.`
          : `Belirlenen kurala göre paragrafların SONRASINDA ${expectedSpaceAfter} pt boşluk bırakılmalıdır. Algılanan: ${spaceAfterPt} pt.`,
        ruleExpected: isEn ? `${expectedSpaceAfter} pt After` : `${expectedSpaceAfter} pt Sonra`,
        actualValue: formattedAfter,
        actualItems: actualAfterItems,
        fixInstructions: isEn
          ? `In Word: open Paragraph Settings > Spacing > After and set it to '${expectedSpaceAfter} pt'.`
          : `Word'de: Paragraf Ayarları > Aralık (Spacing) > Sonra (After): '${expectedSpaceAfter} pt' yapın.`,
      });
    } else {
      const outliers = dist
        ? dist.spaceAfterPts.filter((item) => !isAfterMatch(item.value))
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'space_after_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Inconsistent Space After (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Paragraf Sonrası Boşluk (${count} Paragraf)`,
          description: isEn
            ? `Non-compliant spacing after paragraphs was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında kural dışı paragraf sonrası boşluk tespit edildi.`,
          ruleExpected: isEn
            ? `${expectedSpaceAfter} pt After`
            : `${expectedSpaceAfter} pt Sonra`,
          actualValue: formattedAfter,
          actualItems: actualAfterItems,
          location: formatOutlierLocations(outliers, 'pt'),
          fixInstructions: isEn
            ? `Set Spacing After to ${expectedSpaceAfter} pt on the listed paragraphs.`
            : `İlgili paragraflarda Sonra (After) boşluğunu ${expectedSpaceAfter} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'space_after_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Paragraph Space After Compliant' : 'Paragraf Sonrası Boşluk Uygun',
          description: isEn
            ? `Spacing after paragraphs (${spaceAfterPt} pt) matches the rule standard.`
            : `Paragraf sonrası boşluk (${spaceAfterPt} pt) kural standardı ile tam uyumludur.`,
          ruleExpected: `${expectedSpaceAfter} pt`,
          actualValue: formattedAfter,
          actualItems: actualAfterItems,
          fixInstructions: noChangesText,
        });
      }
    }
  } else if (minSpaceAfter != null || maxSpaceAfter != null) {
    const isAfterRangeMatch = (v: number) =>
      (minSpaceAfter == null || v >= minSpaceAfter - 1.0) &&
      (maxSpaceAfter == null || v <= maxSpaceAfter + 1.0);
    const actualAfterItems = buildCountedValueItems(
      effectiveAfterItems,
      (v) => `${v} pt`,
      paraUnit,
      { isMatch: isAfterRangeMatch }
    );
    const expRange =
      minSpaceAfter != null && maxSpaceAfter != null
        ? `${minSpaceAfter} - ${maxSpaceAfter} pt`
        : minSpaceAfter != null
        ? isEn
          ? `At least ${minSpaceAfter} pt`
          : `En az ${minSpaceAfter} pt`
        : isEn
        ? `At most ${maxSpaceAfter} pt`
        : `En fazla ${maxSpaceAfter} pt`;
    if (!isAfterRangeMatch(spaceAfterPt)) {
      issues.push({
        id: 'space_after_range_error',
        category: 'typography',
        severity: 'warning',
        title: isEn
          ? 'Paragraph Space After Out of Range'
          : 'Paragraf Sonrası Boşluk Aralık Dışı',
        description: isEn
          ? `Paragraph space after must be ${expRange}. Detected: ${spaceAfterPt} pt.`
          : `Paragraf sonrası boşluk ${expRange} olmalıdır. Algılanan: ${spaceAfterPt} pt.`,
        ruleExpected: expRange,
        actualValue: formattedAfter,
        actualItems: actualAfterItems,
        fixInstructions: isEn
          ? `In Word: set paragraph space after within ${expRange}.`
          : `Word'de paragraf sonrası boşluğu ${expRange} aralığında ayarlayın.`,
      });
    } else {
      const outliers = dist
        ? dist.spaceAfterPts.filter((item) => !isAfterRangeMatch(item.value))
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'space_after_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Inconsistent Space After (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Paragraf Sonrası Boşluk (${count} Paragraf)`,
          description: isEn
            ? `Spacing after outside ${expRange} was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında ${expRange} aralığı dışında paragraf sonrası boşluk tespit edildi.`,
          ruleExpected: expRange,
          actualValue: formattedAfter,
          actualItems: actualAfterItems,
          location: formatOutlierLocations(outliers, 'pt'),
          fixInstructions: isEn
            ? `Set Spacing After within ${expRange} on the listed paragraphs.`
            : `İlgili paragraflarda Sonra (After) boşluğunu ${expRange} aralığına ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'space_after_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Paragraph Space After Compliant' : 'Paragraf Sonrası Boşluk Uygun',
          description: isEn
            ? `Spacing after paragraphs (${spaceAfterPt} pt) complies with the rule standard.`
            : `Paragraf sonrası boşluk (${spaceAfterPt} pt) kural standartlarına uygundur.`,
          ruleExpected: expRange,
          actualValue: formattedAfter,
          actualItems: actualAfterItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  // 5. First Line Indent (İlk Satır Girintisi)
  const indentRule = typography?.body_text?.first_line_indent_cm;
  const expectedIndent = indentRule?.exact;
  const minIndent = indentRule?.min;
  const maxIndent = indentRule?.max;
  const indentItems = fromTypographyDistribution(dist?.firstLineIndentsCm);
  const effectiveIndentItems =
    indentItems.length > 0 ? indentItems : [{ value: firstLineIndentCm, count: 1 }];
  const formattedIndents =
    formatCountedValues(indentItems, (v) => `${v} cm`, paraUnit) || `${firstLineIndentCm} cm`;

  if (expectedIndent !== null && expectedIndent !== undefined) {
    const isIndentMatch = (v: number) => Math.abs(v - expectedIndent) <= 0.15;
    const actualIndentItems = buildCountedValueItems(
      effectiveIndentItems,
      (v) => `${v} cm`,
      paraUnit,
      { isMatch: isIndentMatch }
    );
    if (!isIndentMatch(firstLineIndentCm)) {
      issues.push({
        id: 'first_line_indent_error',
        category: 'typography',
        severity: 'warning',
        title: isEn
          ? 'First-Line Indent Mismatch'
          : 'Paragraf İlk Satır Girintisi Uyuşmazlığı',
        description: isEn
          ? expectedIndent === 0
            ? `According to the rule, paragraphs must start with no first-line indent (0.0 cm). Detected: ${firstLineIndentCm} cm.`
            : `According to the rule, the first line of each paragraph must be indented by ${expectedIndent} cm. Detected: ${firstLineIndentCm} cm.`
          : expectedIndent === 0
          ? `Belirlenen kurala göre paragraflar blok olarak girintisiz (0.0 cm) başlamalıdır. Algılanan: ${firstLineIndentCm} cm.`
          : `Belirlenen kurala göre her paragrafın ilk satırı ${expectedIndent} cm girintili başlamalıdır. Algılanan: ${firstLineIndentCm} cm.`,
        ruleExpected: isEn
          ? `${expectedIndent} cm First-Line Indent`
          : `${expectedIndent} cm İlk Satır Girintisi`,
        actualValue: formattedIndents,
        actualItems: actualIndentItems,
        fixInstructions: isEn
          ? `In Word: open Paragraph Settings > Indentation > Special: 'First line' > By: '${expectedIndent} cm'.`
          : `Word'de: Paragraf Ayarları > Girinti > Özel: 'İlk Satır' > Değer: '${expectedIndent} cm' yapın.`,
      });
    } else {
      const outliers = dist
        ? dist.firstLineIndentsCm.filter((item) => !isIndentMatch(item.value))
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'first_line_indent_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Inconsistent First-Line Indent (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı İlk Satır Girintisi (${count} Paragraf)`,
          description: isEn
            ? `Deviation from the expected ${expectedIndent} cm first-line indent was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında beklenen ${expectedIndent} cm ilk satır girintisinden sapma tespit edildi.`,
          ruleExpected: `${expectedIndent} cm`,
          actualValue: formattedIndents,
          actualItems: actualIndentItems,
          location: formatOutlierLocations(outliers, 'cm'),
          fixInstructions: isEn
            ? `Set first-line indent to ${expectedIndent} cm on the listed paragraphs.`
            : `Belirtilen paragraflarda ilk satır girintisini ${expectedIndent} cm olarak ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'first_line_indent_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'First-Line Indent Compliant' : 'Paragraf İlk Satır Girintisi Uygun',
          description: isEn
            ? `Paragraph first-line indent (${firstLineIndentCm} cm) complies with the rule standard.`
            : `Paragraf girintisi (${firstLineIndentCm} cm) kural standardıyla uyumludur.`,
          ruleExpected: `${expectedIndent} cm`,
          actualValue: formattedIndents,
          actualItems: actualIndentItems,
          fixInstructions: noChangesText,
        });
      }
    }
  } else if (minIndent != null || maxIndent != null) {
    const isIndentRangeMatch = (v: number) =>
      (minIndent == null || v >= minIndent - 0.15) &&
      (maxIndent == null || v <= maxIndent + 0.15);
    const actualIndentItems = buildCountedValueItems(
      effectiveIndentItems,
      (v) => `${v} cm`,
      paraUnit,
      { isMatch: isIndentRangeMatch }
    );
    const expRange =
      minIndent != null && maxIndent != null
        ? `${minIndent} - ${maxIndent} cm`
        : minIndent != null
        ? isEn
          ? `At least ${minIndent} cm`
          : `En az ${minIndent} cm`
        : isEn
        ? `At most ${maxIndent} cm`
        : `En fazla ${maxIndent} cm`;
    if (!isIndentRangeMatch(firstLineIndentCm)) {
      issues.push({
        id: 'first_line_indent_range_error',
        category: 'typography',
        severity: 'warning',
        title: isEn
          ? 'First-Line Indent Out of Range'
          : 'Paragraf İlk Satır Girintisi Aralık Dışı',
        description: isEn
          ? `Paragraph first-line indent must be ${expRange}. Detected: ${firstLineIndentCm} cm.`
          : `Paragraf ilk satır girintisi ${expRange} olmalıdır. Algılanan: ${firstLineIndentCm} cm.`,
        ruleExpected: expRange,
        actualValue: formattedIndents,
        actualItems: actualIndentItems,
        fixInstructions: isEn
          ? `In Word: set paragraph first-line indent within ${expRange}.`
          : `Word'de paragraf ilk satır girintisini ${expRange} aralığında ayarlayın.`,
      });
    } else {
      const outliers = dist
        ? dist.firstLineIndentsCm.filter((item) => !isIndentRangeMatch(item.value))
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'first_line_indent_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Inconsistent First-Line Indent (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı İlk Satır Girintisi (${count} Paragraf)`,
          description: isEn
            ? `First-line indents outside ${expRange} were detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında ${expRange} aralığı dışında ilk satır girintisi tespit edildi.`,
          ruleExpected: expRange,
          actualValue: formattedIndents,
          actualItems: actualIndentItems,
          location: formatOutlierLocations(outliers, 'cm'),
          fixInstructions: isEn
            ? `Set first-line indent within ${expRange} on the listed paragraphs.`
            : `Belirtilen paragraflarda ilk satır girintisini ${expRange} aralığına ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'first_line_indent_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'First-Line Indent Compliant' : 'Paragraf İlk Satır Girintisi Uygun',
          description: isEn
            ? `Paragraph first-line indent (${firstLineIndentCm} cm) complies with the rule standard.`
            : `Paragraf girintisi (${firstLineIndentCm} cm) kural standardıyla uyumludur.`,
          ruleExpected: expRange,
          actualValue: formattedIndents,
          actualItems: actualIndentItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  // 6. Text Alignment (Metin Hizalama)
  const bodyAlignmentAllowed = typography?.body_text?.alignment?.allowed;
  if (bodyAlignmentAllowed && bodyAlignmentAllowed.length > 0) {
    const targetAlign = bodyAlignmentAllowed[0];
    const normalizedTarget = normalizeAlignment(targetAlign);
    const normalizedActual = normalizeAlignment(alignment);

    const alignLabel = formatAlignLabel(normalizedTarget, locale);
    const actualLabel = formatAlignLabel(normalizedActual, locale);
    const alignItems = fromTypographyDistribution(dist?.alignments);
    const effectiveAlignItems =
      alignItems.length > 0 ? alignItems : [{ value: alignment, count: 1 }];
    const isAlignMatch = (v: string) => normalizeAlignment(v) === normalizedTarget;
    const formattedAligns =
      alignItems.length > 1
        ? formatCountedValues(alignItems, (v) => formatAlignShort(v, locale), paraUnit)
        : actualLabel;
    const actualAlignItems = buildCountedValueItems(
      effectiveAlignItems,
      (v) =>
        effectiveAlignItems.length === 1
          ? formatAlignLabel(normalizeAlignment(v), locale)
          : formatAlignShort(v, locale),
      paraUnit,
      { isMatch: isAlignMatch }
    );

    if (normalizedTarget !== normalizedActual) {
      issues.push({
        id: 'body_alignment_error',
        category: 'typography',
        severity: 'warning',
        title: isEn ? 'Text Alignment Mismatch' : 'Metin Hizalama Uyuşmazlığı',
        description: isEn
          ? `According to the rule, body text must be ${alignLabel}; detected dominant alignment: ${actualLabel}.`
          : `Belirlenen kurala göre ana metin ${alignLabel} olmalıdır; belgenizde baskın olarak ${actualLabel} tespit edildi.`,
        ruleExpected: alignLabel,
        actualValue: formattedAligns,
        actualItems: actualAlignItems,
        fixInstructions: isEn
          ? `In Word: select all text and set alignment to '${alignLabel}'.`
          : `Word'de: Tüm metni seçip hizalama seçeneğini '${alignLabel}' yapın.`,
      });
    } else {
      const outlierAligns = dist
        ? dist.alignments.filter((item) => !isAlignMatch(item.value))
        : [];
      if (outlierAligns.length > 0) {
        const count = sumOutlierParagraphs(outlierAligns);
        issues.push({
          id: 'body_alignment_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: isEn
            ? `Differently Aligned Paragraphs (${count} ${count === 1 ? 'Paragraph' : 'Paragraphs'})`
            : `Farklı Hizalanmış Paragraflar (${count} Paragraf)`,
          description: isEn
            ? `Alignment other than '${alignLabel}' was detected in ${count} body ${count === 1 ? 'paragraph' : 'paragraphs'}.`
            : `${count} gövde paragrafında '${alignLabel}' dışında hizalama tespit edildi.`,
          ruleExpected: alignLabel,
          actualValue: formattedAligns,
          actualItems: actualAlignItems,
          location: isEn
            ? formatOutlierLocations(outlierAligns, '', (v) => formatAlignShort(v, 'en'))
            : formatOutlierLocations(outlierAligns),
          fixInstructions: isEn
            ? `Change the listed paragraphs to '${alignLabel}' alignment.`
            : `İlgili paragrafları '${alignLabel}' düzenine getirin.`,
        });
      } else {
        issues.push({
          id: 'body_alignment_ok',
          category: 'typography',
          severity: 'success',
          title: isEn
            ? `Text Alignment Compliant (${alignLabel})`
            : `Metin Hizalama Uygun (${alignLabel})`,
          description: isEn
            ? `Body text is aligned as ${alignLabel} in accordance with the rule.`
            : `Ana metin gövdesi kuralda belirtildiği şekilde ${alignLabel} olarak hizalanmıştır.`,
          ruleExpected: alignLabel,
          actualValue: actualLabel,
          actualItems: actualAlignItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  // 7. Footnotes Rules (Dipnotlar - dağılım bazlı aykırı değer tespiti dahil)
  const footnoteSizePt = typography?.footnotes?.size_pt?.exact;
  const footnoteLineSpacing = typography?.footnotes?.line_spacing_value?.exact;
  const hasFootnoteRule =
    (footnoteSizePt !== null && footnoteSizePt !== undefined) ||
    (footnoteLineSpacing !== null && footnoteLineSpacing !== undefined);
  const detectedFootnotes = fileInfo.footnotes;
  const fnCount = detectedFootnotes?.count ?? 0;

  if (hasFootnoteRule) {
    const expectedParts: string[] = [];
    if (footnoteSizePt != null) expectedParts.push(`${footnoteSizePt} pt`);
    if (footnoteLineSpacing != null) {
      expectedParts.push(
        isEn
          ? `${formatLineSpacingShort(footnoteLineSpacing, 'en')} line spacing`
          : `${footnoteLineSpacing} satır aralığı`
      );
    }
    const expectedText = expectedParts.join(', ');

    if (fnCount === 0) {
      issues.push({
        id: 'footnote_none_info',
        category: 'typography',
        severity: 'info',
        title: isEn ? 'No Footnotes Detected (Info)' : 'Dipnot Tespit Edilmedi (Bilgi)',
        description: isEn
          ? `No footnotes were detected in the document. If footnotes are used, the ${expectedText} rule applies.`
          : `Belgede dipnot tespit edilmedi. Dipnot kullanılması durumunda belirlenen ${expectedText} kuralı geçerlidir.`,
        ruleExpected: expectedText,
        actualValue: isEn ? 'No Footnotes in Document' : 'Belgede Dipnot Yok',
        fixInstructions: isEn
          ? 'No changes needed if you do not use footnotes.'
          : 'Dipnot kullanmıyorsanız değişiklik gerekmiyor.',
      });
    } else {
      const actualFnSize = detectedFootnotes?.fontSizePt ?? 10.0;
      const actualFnSpacing = detectedFootnotes?.lineSpacing ?? 1.0;

      const sizeDist = detectedFootnotes?.sizeDistribution;
      const spacingDist = detectedFootnotes?.lineSpacingDistribution;

      let isSizeWrong = false;
      let sizeViolatingCount = 0;
      let sizeTotalCount = fnCount;
      let sizeActualStr = `${actualFnSize} pt`;

      if (footnoteSizePt != null) {
        if (sizeDist && sizeDist.length > 0) {
          sizeTotalCount = sumValueCounts(sizeDist);
          const violating = sizeDist.filter((it) => Math.abs(it.value - footnoteSizePt) > 0.1);
          sizeViolatingCount = sumValueCounts(violating);
          isSizeWrong = sizeViolatingCount > 0;
          sizeActualStr = formatCountedValues(sizeDist, (v) => `${v} pt`, itemUnit);
        } else {
          isSizeWrong = Math.abs(actualFnSize - footnoteSizePt) > 0.1;
          sizeViolatingCount = isSizeWrong ? fnCount : 0;
        }
      }

      let isSpacingWrong = false;
      let spacingViolatingCount = 0;
      let spacingTotalCount = fnCount;
      let spacingActualStr = isEn
        ? `${formatLineSpacingShort(actualFnSpacing, 'en')} line spacing`
        : `${actualFnSpacing} satır aralığı`;

      if (footnoteLineSpacing != null) {
        if (spacingDist && spacingDist.length > 0) {
          spacingTotalCount = sumValueCounts(spacingDist);
          const violating = spacingDist.filter(
            (it) => Math.abs(it.value - footnoteLineSpacing) > 0.06
          );
          spacingViolatingCount = sumValueCounts(violating);
          isSpacingWrong = spacingViolatingCount > 0;
          spacingActualStr = formatCountedValues(
            spacingDist,
            (v) => formatLineSpacingShort(v, locale),
            itemUnit
          );
        } else {
          isSpacingWrong = Math.abs(actualFnSpacing - footnoteLineSpacing) > 0.06;
          spacingViolatingCount = isSpacingWrong ? fnCount : 0;
        }
      }

      const actualParts: string[] = [];
      if (footnoteSizePt != null) actualParts.push(sizeActualStr);
      if (footnoteLineSpacing != null) actualParts.push(spacingActualStr);
      const actualValue = actualParts.join(' · ');

      const multiFootnoteAttr = footnoteSizePt != null && footnoteLineSpacing != null;
      const actualItems = [
        ...(footnoteSizePt != null
          ? buildCountedValueItems(
              sizeDist && sizeDist.length > 0
                ? sizeDist
                : [{ value: actualFnSize, count: fnCount }],
              (v) =>
                multiFootnoteAttr
                  ? isEn
                    ? `Font Size: ${v} pt`
                    : `Yazı Boyutu: ${v} pt`
                  : `${v} pt`,
              fnUnit,
              { isMatch: (v) => Math.abs(v - footnoteSizePt) <= 0.1 }
            )
          : []),
        ...(footnoteLineSpacing != null
          ? buildCountedValueItems(
              spacingDist && spacingDist.length > 0
                ? spacingDist
                : [{ value: actualFnSpacing, count: fnCount }],
              (v) =>
                multiFootnoteAttr
                  ? isEn
                    ? `Line Spacing: ${formatLineSpacingShort(v, 'en')}`
                    : `Satır Aralığı: ${v} satır`
                  : formatLineSpacingShort(v, locale),
              fnUnit,
              { isMatch: (v) => Math.abs(v - footnoteLineSpacing) <= 0.06 }
            )
          : []),
      ];

      if (isSizeWrong || isSpacingWrong) {
        const violationDetails: string[] = [];
        if (isSizeWrong) {
          violationDetails.push(
            isEn
              ? `${sizeViolatingCount} of ${sizeTotalCount} footnotes do not match the ${footnoteSizePt} pt rule`
              : `${sizeTotalCount} dipnottan ${sizeViolatingCount} tanesi ${footnoteSizePt} pt kuralına uymuyor`
          );
        }
        if (isSpacingWrong) {
          violationDetails.push(
            isEn
              ? `${spacingViolatingCount} of ${spacingTotalCount} footnotes do not match the ${formatLineSpacingShort(footnoteLineSpacing!, 'en')} line spacing rule`
              : `${spacingTotalCount} dipnottan ${spacingViolatingCount} tanesi ${footnoteLineSpacing} satır aralığı kuralına uymuyor`
          );
        }

        issues.push({
          id: 'footnote_size_error',
          category: 'typography',
          severity: 'warning',
          title: isEn ? 'Footnote Formatting Mismatch' : 'Dipnot Format Uyuşmazlığı',
          description:
            actualItems.length > 1
              ? `${violationDetails.join('; ')}.`
              : isEn
              ? `${violationDetails.join('; ')}. Detected: ${actualValue}.`
              : `${violationDetails.join('; ')}. Algılanan: ${actualValue}.`,
          ruleExpected: expectedText,
          actualValue,
          actualItems,
          location: isEn ? 'Footnote Text' : 'Dipnot Metinleri',
          fixInstructions: isEn
            ? `In Word: open the Styles pane, modify the 'Footnote Text' style, and set it to ${expectedText}.`
            : `Word'de: 'Stiller' bölmesinden 'Dipnot Metni' stilini düzenleyip ${expectedText} yapın.`,
        });
      } else {
        issues.push({
          id: 'footnote_size_ok',
          category: 'typography',
          severity: 'success',
          title: isEn ? 'Footnote Formatting Compliant' : 'Dipnot Formatı Uygun',
          description: isEn
            ? `Footnotes (${fnCount} ${itemUnit}) comply with the ${expectedText} rule.`
            : `Dipnotlar (${fnCount} adet) belirlenen ${expectedText} kuralına uygundur.`,
          ruleExpected: expectedText,
          actualValue,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  // 8. Block Quotes (Blok Alıntılar - dağılım bazlı aykırı değer tespiti dahil)
  const blockQuoteSizePt = typography?.block_quotes?.size_pt?.exact;
  const blockQuoteLineSpacing = typography?.block_quotes?.line_spacing_value?.exact;
  const blockQuoteLeftIndent = typography?.block_quotes?.left_indent_cm?.exact;
  const hasBlockQuoteRule =
    (blockQuoteSizePt !== null && blockQuoteSizePt !== undefined) ||
    (blockQuoteLineSpacing !== null && blockQuoteLineSpacing !== undefined) ||
    (blockQuoteLeftIndent !== null && blockQuoteLeftIndent !== undefined);
  const detectedBlockQuotes = fileInfo.blockQuotes;
  const bqCount = detectedBlockQuotes?.count ?? 0;

  if (hasBlockQuoteRule) {
    const expectedParts: string[] = [];
    if (blockQuoteSizePt != null) expectedParts.push(`${blockQuoteSizePt} pt`);
    if (blockQuoteLineSpacing != null) {
      expectedParts.push(
        isEn
          ? `${formatLineSpacingShort(blockQuoteLineSpacing, 'en')} line spacing`
          : `${blockQuoteLineSpacing} satır aralığı`
      );
    }
    if (blockQuoteLeftIndent != null) {
      expectedParts.push(
        isEn ? `${blockQuoteLeftIndent} cm indent` : `${blockQuoteLeftIndent} cm girinti`
      );
    }
    const expectedText = expectedParts.join(', ');

    if (bqCount === 0) {
      issues.push({
        id: 'blockquote_none_info',
        category: 'visuals',
        severity: 'info',
        title: isEn ? 'Block Quote Rule (Info)' : 'Blok Alıntı Kuralı (Bilgi)',
        description: isEn
          ? `No indented block quotes were detected in the document. If long direct quotes are used, the ${expectedText} rule applies.`
          : `Belgede girintili blok alıntı tespit edilmedi. Doğrudan alıntı kullanılması durumunda ${expectedText} kuralı geçerlidir.`,
        ruleExpected: expectedText,
        actualValue: isEn ? 'No Block Quotes Detected' : 'Blok Alıntı Tespit Edilmedi',
        fixInstructions: isEn
          ? 'If the document includes long direct quotes, adjust their left indent, line spacing, and font size according to the rule.'
          : 'Metinde uzun doğrudan alıntı varsa paragraf girintisini, satır aralığını ve puntosunu kurala göre ayarlayın.',
      });
    } else {
      const actualBqSize = detectedBlockQuotes?.fontSizePt ?? 12.0;
      const actualBqSpacing = detectedBlockQuotes?.lineSpacing ?? 1.0;
      const actualBqIndent = detectedBlockQuotes?.leftIndentCm ?? 1.0;

      const sizeDist = detectedBlockQuotes?.sizeDistribution;
      const spacingDist = detectedBlockQuotes?.lineSpacingDistribution;
      const indentDist = detectedBlockQuotes?.leftIndentDistribution;

      let sizeMismatch = false;
      let sizeViolatingCount = 0;
      let sizeTotalCount = bqCount;
      let sizeActualStr = `${actualBqSize} pt`;

      if (blockQuoteSizePt != null) {
        if (sizeDist && sizeDist.length > 0) {
          sizeTotalCount = sumValueCounts(sizeDist);
          const violating = sizeDist.filter((it) => Math.abs(it.value - blockQuoteSizePt) > 0.1);
          sizeViolatingCount = sumValueCounts(violating);
          sizeMismatch = sizeViolatingCount > 0;
          sizeActualStr = formatCountedValues(sizeDist, (v) => `${v} pt`, itemUnit);
        } else {
          sizeMismatch = Math.abs(actualBqSize - blockQuoteSizePt) > 0.1;
          sizeViolatingCount = sizeMismatch ? bqCount : 0;
        }
      }

      let spacingMismatch = false;
      let spacingViolatingCount = 0;
      let spacingTotalCount = bqCount;
      let spacingActualStr = formatLineSpacingShort(actualBqSpacing, locale);

      if (blockQuoteLineSpacing != null) {
        if (spacingDist && spacingDist.length > 0) {
          spacingTotalCount = sumValueCounts(spacingDist);
          const violating = spacingDist.filter(
            (it) => Math.abs(it.value - blockQuoteLineSpacing) > 0.06
          );
          spacingViolatingCount = sumValueCounts(violating);
          spacingMismatch = spacingViolatingCount > 0;
          spacingActualStr = formatCountedValues(
            spacingDist,
            (v) => formatLineSpacingShort(v, locale),
            itemUnit
          );
        } else {
          spacingMismatch = Math.abs(actualBqSpacing - blockQuoteLineSpacing) > 0.06;
          spacingViolatingCount = spacingMismatch ? bqCount : 0;
        }
      }

      let indentMismatch = false;
      let indentViolatingCount = 0;
      let indentTotalCount = bqCount;
      let indentActualStr = `${actualBqIndent} cm`;

      if (blockQuoteLeftIndent != null) {
        if (indentDist && indentDist.length > 0) {
          indentTotalCount = sumValueCounts(indentDist);
          const violating = indentDist.filter(
            (it) => Math.abs(it.value - blockQuoteLeftIndent) > 0.2
          );
          indentViolatingCount = sumValueCounts(violating);
          indentMismatch = indentViolatingCount > 0;
          indentActualStr = formatCountedValues(indentDist, (v) => `${v} cm`, itemUnit);
        } else {
          indentMismatch = Math.abs(actualBqIndent - blockQuoteLeftIndent) > 0.2;
          indentViolatingCount = indentMismatch ? bqCount : 0;
        }
      }

      const actualParts: string[] = [];
      if (blockQuoteSizePt != null) actualParts.push(sizeActualStr);
      if (blockQuoteLineSpacing != null) actualParts.push(spacingActualStr);
      if (blockQuoteLeftIndent != null) actualParts.push(indentActualStr);
      const actualText = actualParts.join(' · ');

      const activeBlockQuoteAttrs =
        Number(blockQuoteSizePt != null) +
        Number(blockQuoteLineSpacing != null) +
        Number(blockQuoteLeftIndent != null);
      const multiBlockQuoteAttr = activeBlockQuoteAttrs > 1;
      const actualItems = [
        ...(blockQuoteSizePt != null
          ? buildCountedValueItems(
              sizeDist && sizeDist.length > 0
                ? sizeDist
                : [{ value: actualBqSize, count: bqCount }],
              (v) =>
                multiBlockQuoteAttr
                  ? isEn
                    ? `Font Size: ${v} pt`
                    : `Yazı Boyutu: ${v} pt`
                  : `${v} pt`,
              quoteUnit,
              { isMatch: (v) => Math.abs(v - blockQuoteSizePt) <= 0.1 }
            )
          : []),
        ...(blockQuoteLineSpacing != null
          ? buildCountedValueItems(
              spacingDist && spacingDist.length > 0
                ? spacingDist
                : [{ value: actualBqSpacing, count: bqCount }],
              (v) =>
                multiBlockQuoteAttr
                  ? isEn
                    ? `Line Spacing: ${formatLineSpacingShort(v, 'en')}`
                    : `Satır Aralığı: ${v} satır`
                  : formatLineSpacingShort(v, locale),
              quoteUnit,
              { isMatch: (v) => Math.abs(v - blockQuoteLineSpacing) <= 0.06 }
            )
          : []),
        ...(blockQuoteLeftIndent != null
          ? buildCountedValueItems(
              indentDist && indentDist.length > 0
                ? indentDist
                : [{ value: actualBqIndent, count: bqCount }],
              (v) =>
                multiBlockQuoteAttr
                  ? isEn
                    ? `Left Indent: ${v} cm`
                    : `Sol Girinti: ${v} cm`
                  : `${v} cm`,
              quoteUnit,
              { isMatch: (v) => Math.abs(v - blockQuoteLeftIndent) <= 0.2 }
            )
          : []),
      ];

      if (sizeMismatch || spacingMismatch || indentMismatch) {
        const detailParts: string[] = [];
        if (sizeMismatch) {
          detailParts.push(
            isEn
              ? `${sizeViolatingCount} of ${sizeTotalCount} block quotes do not match the ${blockQuoteSizePt} pt rule`
              : `${sizeTotalCount} alıntıdan ${sizeViolatingCount} tanesi ${blockQuoteSizePt} pt kuralına uymuyor`
          );
        }
        if (spacingMismatch) {
          detailParts.push(
            isEn
              ? `${spacingViolatingCount} of ${spacingTotalCount} block quotes do not match the ${formatLineSpacingShort(blockQuoteLineSpacing!, 'en')} line spacing rule`
              : `${spacingTotalCount} alıntıdan ${spacingViolatingCount} tanesi ${blockQuoteLineSpacing} satır aralığı kuralına uymuyor`
          );
        }
        if (indentMismatch) {
          detailParts.push(
            isEn
              ? `${indentViolatingCount} of ${indentTotalCount} block quotes do not match the ${blockQuoteLeftIndent} cm left indent rule`
              : `${indentTotalCount} alıntıdan ${indentViolatingCount} tanesi ${blockQuoteLeftIndent} cm girinti kuralına uymuyor`
          );
        }

        issues.push({
          id: 'blockquote_format_diff',
          category: 'visuals',
          severity: 'warning',
          title: isEn ? 'Block Quote Formatting Mismatch' : 'Blok Alıntı Format Uyuşmazlığı',
          description:
            actualItems.length > 1
              ? `${detailParts.join('; ')}.`
              : isEn
              ? `${detailParts.join('; ')}. Detected: ${actualText}.`
              : `${detailParts.join('; ')}. Algılanan: ${actualText}.`,
          ruleExpected: expectedText,
          actualValue: actualText,
          actualItems,
          fixInstructions: isEn
            ? 'In Word: adjust the font size, line spacing, and left indentation of block quote paragraphs to match the rule.'
            : "Word'de: Alıntı paragrafının puntosunu, satır aralığını ve soldan girintisini kurala göre ayarlayın.",
        });
      } else {
        issues.push({
          id: 'blockquote_format_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Block Quote Formatting Compliant' : 'Blok Alıntı Formatı Uygun',
          description: isEn
            ? `Block quotes (${bqCount} ${itemUnit}) comply with the ${expectedText} rules.`
            : `Blok alıntılar (${bqCount} adet) ${expectedText} kurallarına uygundur.`,
          ruleExpected: expectedText,
          actualValue: actualText,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  return issues;
}
