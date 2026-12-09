import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  HeadingLevelDetail,
  DetectedHeadingInfo,
  ValueCountItem,
} from '../../types/document';
import { normalizeCaseRule, normalizeAlignment, evaluateNumericRule } from './ruleNormalizer';
import {
  AuditLocale,
  buildCountedValueItems,
  formatCountedValues,
  resolveLocaleUnitLabel,
  resolveProportionalSeverity,
} from './distributionFormatter';

const CASE_LABELS_BY_LOCALE: Record<AuditLocale, Record<string, string>> = {
  tr: {
    uppercase: 'TÜMÜ BÜYÜK',
    title_case: 'Baş Harfler Büyük',
    lowercase: 'küçük harf',
    mixed: 'Karma',
  },
  en: {
    uppercase: 'ALL CAPS',
    title_case: 'Title Case',
    lowercase: 'lowercase',
    mixed: 'Mixed',
  },
};

const ALIGN_LABELS_BY_LOCALE: Record<AuditLocale, Record<string, string>> = {
  tr: {
    center: 'Ortalı',
    justified: 'İki Yana Yaslı',
    right: 'Sağa Yaslı',
    left: 'Sola Yaslı',
  },
  en: {
    center: 'Center',
    justified: 'Justified',
    right: 'Right',
    left: 'Left',
  },
};

function countDistinctValues<T extends string | number>(values: T[]): ValueCountItem<T>[] {
  const map = new Map<T, number>();
  for (const val of values) {
    map.set(val, (map.get(val) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);
}

function formatSampleLocations(headings: DetectedHeadingInfo[]): string {
  return headings
    .slice(0, 2)
    .map((h) => h.text)
    .join('; ');
}

function hasAnyRuleSet(rule: HeadingLevelDetail): boolean {
  return Boolean(
    (rule.size_pt.exact !== null && rule.size_pt.exact !== undefined) ||
      (rule.bold?.exact !== null && rule.bold?.exact !== undefined) ||
      (rule.italic?.exact !== null && rule.italic?.exact !== undefined) ||
      (rule.case?.allowed && rule.case.allowed.length > 0) ||
      (rule.alignment?.allowed && rule.alignment.allowed.length > 0) ||
      (rule.space_before_pt?.exact !== null && rule.space_before_pt?.exact !== undefined) ||
      (rule.space_after_pt?.exact !== null && rule.space_after_pt?.exact !== undefined) ||
      (rule.page_break_before?.exact !== null && rule.page_break_before?.exact !== undefined)
  );
}

function formatExpectedSizeForInfo(
  sizeRule: HeadingLevelDetail['size_pt'],
  locale: AuditLocale
): string {
  if (locale !== 'en') {
    return evaluateNumericRule(undefined, sizeRule, 'pt', 0.1).expectedText;
  }
  const { exact, min, max } = sizeRule;
  if (exact !== null && exact !== undefined) return `${exact} pt`;
  if (min != null && max != null) return `${min} - ${max} pt`;
  if (min != null) return `At least ${min} pt`;
  if (max != null) return `At most ${max} pt`;
  return 'Not specified';
}

function checkHeadingLevel(
  level: 1 | 2 | 3 | 4,
  rule: HeadingLevelDetail | undefined,
  detectedList: DetectedHeadingInfo[],
  issues: AuditIssue[],
  locale: AuditLocale
): void {
  if (!rule || !hasAnyRuleSet(rule)) return;

  const isEn = locale === 'en';
  const caseLabels = CASE_LABELS_BY_LOCALE[locale];
  const alignLabels = ALIGN_LABELS_BY_LOCALE[locale];
  const itemUnit = resolveLocaleUnitLabel('item', locale);
  const noChangesText = isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.';

  const isL1 = level === 1;
  const severityOnError: 'critical' | 'warning' = isL1 ? 'critical' : 'warning';
  const levelLabel = isEn
    ? isL1
      ? 'Level 1 Heading'
      : `Level ${level} Subheading`
    : isL1
    ? '1. Düzey Ana Başlık'
    : `${level}. Düzey Alt Başlık`;

  if (detectedList.length === 0) {
    if (isL1) {
      issues.push({
        id: 'heading_l1_missing_warn',
        category: 'headings',
        severity: 'warning',
        title: isEn
          ? 'Level 1 Heading Not Detected'
          : '1. Düzey Ana Başlık Tespit Edilemedi',
        description: isEn
          ? 'No standard Level 1 main headings were detected in the document.'
          : 'Belgede standart 1. Düzey ana başlık tespit edilemedi.',
        ruleExpected: isEn ? 'Level 1 Headings Present' : '1. Düzey Başlıklar Mevcut',
        actualValue: isEn ? 'No Level 1 Headings Found' : '1. Düzey Başlık Bulunamadı',
        location: isEn ? 'Main Headings' : 'Ana Başlıklar',
        fixInstructions: isEn
          ? "In Word: apply the 'Heading 1' style to your main headings."
          : "Word'de ana başlıklarınıza 'Başlık 1' stilini uygulayın.",
      });
    } else {
      const hasSizeRule =
        rule.size_pt &&
        (rule.size_pt.exact !== null || rule.size_pt.min !== null || rule.size_pt.max !== null);
      if (hasSizeRule) {
        const expectedSizeText = formatExpectedSizeForInfo(rule.size_pt, locale);
        issues.push({
          id: `heading_l${level}_info`,
          category: 'headings',
          severity: 'info',
          title: isEn
            ? `${levelLabel} Not Detected (Info)`
            : `${levelLabel} Tespit Edilmedi (Bilgi)`,
          description: isEn
            ? `No Level ${level} subheadings were detected in the document. If used, the configured rules will apply.`
            : `Belgede ${level}. düzey alt başlık tespit edilmedi. Kullanılması durumunda belirlenen kurallar geçerlidir.`,
          ruleExpected: `${expectedSizeText}${rule.bold?.exact ? (isEn ? ', Bold' : ', Kalın') : ''}`,
          actualValue: isEn ? 'Not Detected' : 'Tespit Edilmedi',
          fixInstructions: isEn
            ? 'No changes needed if you do not use this subheading level.'
            : 'Alt başlık kullanmıyorsanız değişiklik gerekmiyor.',
        });
      }
    }
    return;
  }

  const totalCount = detectedList.length;

  // 1. Check Case
  const allowedCases = (rule.case?.allowed || [])
    .map((c) => normalizeCaseRule(c))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (allowedCases.length > 0) {
    const isCaseMatch = (c: NonNullable<DetectedHeadingInfo['caseType']>) =>
      allowedCases.includes(c as any);
    const violating = detectedList.filter((h) => h.caseType && !isCaseMatch(h.caseType));
    const expectedCaseLabel = allowedCases.includes('uppercase')
      ? isEn
        ? 'ALL CAPS (UPPERCASE)'
        : 'TAMAMI BÜYÜK HARF (UPPERCASE)'
      : allowedCases.includes('title_case')
      ? isEn
        ? 'Title Case'
        : 'Baş Harfler Büyük (Title Case)'
      : allowedCases.map((c) => caseLabels[c] || c).join(' / ');

    const caseCounts = countDistinctValues(
      detectedList.map((h) => h.caseType).filter((c): c is NonNullable<typeof c> => Boolean(c))
    );
    const actualCaseSummary =
      formatCountedValues(caseCounts, (v) => caseLabels[v] || v, itemUnit) || expectedCaseLabel;
    const actualItems =
      caseCounts.length > 0
        ? buildCountedValueItems(caseCounts, (v) => caseLabels[v] || v, itemUnit, {
            isMatch: isCaseMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_case_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: isEn
          ? `${levelLabel} Letter Case Mismatch`
          : `${levelLabel} Harf Büyüklüğü Uyuşmazlığı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the [${expectedCaseLabel}] rule. Example: "${violating[0].text}"`
          : `${totalCount} başlıktan ${violating.length} tanesi [${expectedCaseLabel}] kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: expectedCaseLabel,
        actualValue: actualCaseSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? `In Word: select the heading text and press Shift + F3 to switch to '${expectedCaseLabel}'.`
          : `Word'de: Başlık metnini seçip Shift + F3 ile '${expectedCaseLabel}' düzenine getirin.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_case_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn ? `${levelLabel} Letter Case Compliant` : `${levelLabel} Harf Düzeni Uygun`,
        description: isEn
          ? `${levelLabel} texts (${totalCount} ${itemUnit}) comply with the ${expectedCaseLabel} rule.`
          : `${levelLabel} metinleri (${totalCount} adet) ${expectedCaseLabel} kuralına uygundur.`,
        ruleExpected: expectedCaseLabel,
        actualValue: actualCaseSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 2. Check Bold
  if (rule.bold?.exact === true || rule.bold?.exact === false) {
    const expectedBold = rule.bold.exact;
    const violating = detectedList.filter((h) => h.bold === !expectedBold);
    const boldCounts = countDistinctValues(
      detectedList
        .filter((h) => h.bold !== undefined)
        .map((h) => (h.bold ? 'bold' : 'normal'))
    );
    const formatBold = (v: string) =>
      isEn ? (v === 'bold' ? 'Bold' : 'Regular') : v === 'bold' ? 'Kalın' : 'Normal';
    const actualBoldSummary =
      formatCountedValues(boldCounts, formatBold, itemUnit) ||
      formatBold(expectedBold ? 'bold' : 'normal');
    const actualItems =
      boldCounts.length > 0
        ? buildCountedValueItems(boldCounts, formatBold, itemUnit, {
            isMatch: (v) => (v === 'bold') === expectedBold,
          })
        : undefined;
    const expectedBoldLabel = isEn
      ? expectedBold
        ? 'Bold'
        : 'Regular (Not Bold)'
      : expectedBold
      ? 'Kalın (Bold)'
      : 'Normal (Kalın Değil)';

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_bold_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: isEn
          ? expectedBold
            ? `${levelLabel} Is Not Bold`
            : `${levelLabel} Should Not Be Bold`
          : expectedBold
          ? `${levelLabel} Kalın (Bold) Yazılmamış`
          : `${levelLabel} Kalın Olmamalı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the ${
              expectedBold ? 'bold' : 'regular (not bold)'
            } rule. Example: "${violating[0].text}"`
          : `${totalCount} başlıktan ${violating.length} tanesi ${
              expectedBold ? 'kalın (bold)' : 'normal (kalın değil)'
            } kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: expectedBoldLabel,
        actualValue: actualBoldSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? expectedBold
            ? 'In Word: select the heading text and apply Bold (Ctrl + B).'
            : 'In Word: remove Bold formatting from the heading.'
          : expectedBold
          ? "Word'de başlık metnini seçip Kalın (Ctrl + K) uygulayın."
          : "Word'de başlıktan Kalın stilini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_bold_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn ? `${levelLabel} Bold Style Compliant` : `${levelLabel} Kalınlık Uygun`,
        description: isEn
          ? `${levelLabel} texts (${totalCount} ${itemUnit}) comply with the ${
              expectedBold ? 'Bold' : 'regular (not bold)'
            } rule.`
          : `${levelLabel} metinleri (${totalCount} adet) ${
              expectedBold ? 'Kalın' : 'normal (kalın değil)'
            } kuralına uygundur.`,
        ruleExpected: expectedBoldLabel,
        actualValue: actualBoldSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 3. Check Italic
  if (rule.italic?.exact === true || rule.italic?.exact === false) {
    const expectedItalic = rule.italic.exact;
    const violating = detectedList.filter((h) => h.italic === !expectedItalic);
    const italicCounts = countDistinctValues(
      detectedList
        .filter((h) => h.italic !== undefined)
        .map((h) => (h.italic ? 'italic' : 'normal'))
    );
    const formatItalic = (v: string) =>
      isEn ? (v === 'italic' ? 'Italic' : 'Regular') : v === 'italic' ? 'İtalik' : 'Düz';
    const actualItalicSummary =
      formatCountedValues(italicCounts, formatItalic, itemUnit) ||
      formatItalic(expectedItalic ? 'italic' : 'normal');
    const actualItems =
      italicCounts.length > 0
        ? buildCountedValueItems(italicCounts, formatItalic, itemUnit, {
            isMatch: (v) => (v === 'italic') === expectedItalic,
          })
        : undefined;
    const expectedItalicLabel = isEn
      ? expectedItalic
        ? 'Italic'
        : 'Regular (Not Italic)'
      : expectedItalic
      ? 'İtalik (Italic)'
      : 'Düz (İtalik Değil)';

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_italic_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: isEn
          ? expectedItalic
            ? `${levelLabel} Is Not Italic`
            : `${levelLabel} Should Not Be Italic`
          : expectedItalic
          ? `${levelLabel} İtalik (Eğik) Yazılmamış`
          : `${levelLabel} İtalik Olmamalı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the ${
              expectedItalic ? 'italic' : 'regular (not italic)'
            } rule. Example: "${violating[0].text}"`
          : `${totalCount} başlıktan ${violating.length} tanesi ${
              expectedItalic ? 'italik' : 'düz (italik değil)'
            } kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: expectedItalicLabel,
        actualValue: actualItalicSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? expectedItalic
            ? 'In Word: apply Italic formatting (Ctrl + I) to the heading.'
            : 'In Word: remove Italic formatting from the heading.'
          : expectedItalic
          ? "Word'de başlığa İtalik uygulayın."
          : "Word'de başlıktan İtalik stilini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_italic_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn ? `${levelLabel} Italic Style Compliant` : `${levelLabel} İtalik Uygun`,
        description: isEn
          ? `${levelLabel} texts (${totalCount} ${itemUnit}) comply with the ${
              expectedItalic ? 'italic' : 'regular (not italic)'
            } rule.`
          : `${levelLabel} metinleri (${totalCount} adet) ${
              expectedItalic ? 'italik' : 'düz (italik değil)'
            } kuralına uygundur.`,
        ruleExpected: expectedItalicLabel,
        actualValue: actualItalicSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 4. Check Font Size (Punto)
  if (rule.size_pt.exact !== null && rule.size_pt.exact !== undefined) {
    const expectedSize = rule.size_pt.exact;
    const isSizeMatch = (v: number) => Math.abs(v - expectedSize) <= 0.1;
    const violating = detectedList.filter(
      (h) => h.fontSizePt !== undefined && !isSizeMatch(h.fontSizePt)
    );
    const sizeCounts = countDistinctValues(
      detectedList
        .map((h) => h.fontSizePt)
        .filter((s): s is number => s !== undefined)
    );
    const actualSizeSummary =
      formatCountedValues(sizeCounts, (v) => `${v} pt`, itemUnit) || `${expectedSize} pt`;
    const actualItems =
      sizeCounts.length > 0
        ? buildCountedValueItems(sizeCounts, (v) => `${v} pt`, itemUnit, {
            isMatch: isSizeMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_size_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: isEn
          ? `${levelLabel} Font Size Mismatch`
          : `${levelLabel} Yazı Boyutu (Punto) Uyuşmazlığı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the ${expectedSize} pt rule. Example: "${violating[0].text}" (${violating[0].fontSizePt} pt)`
          : `${totalCount} başlıktan ${violating.length} tanesi ${expectedSize} pt kuralına uymuyor. Örnek: "${violating[0].text}" (${violating[0].fontSizePt} pt)`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: actualSizeSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? `In Word: set the heading font size to '${expectedSize} pt'.`
          : `Word'de başlık puntosunu '${expectedSize} pt' olarak ayarlayın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_size_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn ? `${levelLabel} Font Size Compliant` : `${levelLabel} Yazı Boyutu Uygun`,
        description: isEn
          ? `${levelLabel} texts (${totalCount} ${itemUnit}) comply with the ${expectedSize} pt rule.`
          : `${levelLabel} metinleri (${totalCount} adet) ${expectedSize} pt kuralına uygundur.`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: actualSizeSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 5. Check Alignment
  if (rule.alignment?.allowed && rule.alignment.allowed.length > 0) {
    const targetAlign = normalizeAlignment(rule.alignment.allowed[0]);
    const alignLabel = (targetAlign && alignLabels[targetAlign]) || alignLabels.left;
    const isAlignMatch = (v: string) => normalizeAlignment(v) === targetAlign;

    const violating = detectedList.filter(
      (h) => h.alignment && !isAlignMatch(h.alignment)
    );
    const alignCounts = countDistinctValues(
      detectedList
        .map((h) => normalizeAlignment(h.alignment))
        .filter((a): a is NonNullable<typeof a> => Boolean(a))
    );
    const actualAlignSummary =
      formatCountedValues(alignCounts, (v) => alignLabels[v] || v, itemUnit) || alignLabel;
    const actualItems =
      alignCounts.length > 0
        ? buildCountedValueItems(alignCounts, (v) => alignLabels[v] || v, itemUnit, {
            isMatch: isAlignMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_alignment_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, 'warning'),
        title: isEn ? `${levelLabel} Alignment Mismatch` : `${levelLabel} Hizalama Uyuşmazlığı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the '${alignLabel}' alignment rule. Example: "${violating[0].text}"`
          : `${totalCount} başlıktan ${violating.length} tanesi '${alignLabel}' hizalama kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: alignLabel,
        actualValue: actualAlignSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? `In Word: set the heading alignment to '${alignLabel}'.`
          : `Word'de başlık hizalamasını '${alignLabel}' yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_alignment_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn ? `${levelLabel} Alignment Compliant` : `${levelLabel} Hizalama Uygun`,
        description: isEn
          ? `${levelLabel} texts (${totalCount} ${itemUnit}) comply with the '${alignLabel}' alignment rule.`
          : `${levelLabel} metinleri (${totalCount} adet) belirlenen '${alignLabel}' kuralına uygundur.`,
        ruleExpected: alignLabel,
        actualValue: actualAlignSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 6. Check Space Before
  if (rule.space_before_pt?.exact !== null && rule.space_before_pt?.exact !== undefined) {
    const expBefore = rule.space_before_pt.exact;
    const isBeforeMatch = (v: number) => Math.abs(v - expBefore) <= 1.0;
    const violating = detectedList.filter(
      (h) => h.spaceBeforePt !== undefined && !isBeforeMatch(h.spaceBeforePt)
    );
    const beforeCounts = countDistinctValues(
      detectedList
        .map((h) => h.spaceBeforePt)
        .filter((v): v is number => v !== undefined)
    );
    const actualBeforeSummary =
      formatCountedValues(beforeCounts, (v) => `${v} pt`, itemUnit) || `${expBefore} pt`;
    const actualItems =
      beforeCounts.length > 0
        ? buildCountedValueItems(beforeCounts, (v) => `${v} pt`, itemUnit, {
            isMatch: isBeforeMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_space_before_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, 'warning'),
        title: isEn
          ? `${levelLabel} Space Before Mismatch`
          : `${levelLabel} Önceki Boşluk Uyuşmazlığı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the ${expBefore} pt space-before rule. Example: "${violating[0].text}" (${violating[0].spaceBeforePt} pt)`
          : `${totalCount} başlıktan ${violating.length} tanesi ${expBefore} pt önceki boşluk kuralına uymuyor. Örnek: "${violating[0].text}" (${violating[0].spaceBeforePt} pt)`,
        ruleExpected: `${expBefore} pt`,
        actualValue: actualBeforeSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? `In Word: open Paragraph settings for the heading and set Spacing Before to ${expBefore} pt.`
          : `Word'de başlık paragraf ayarlarından Önce (Before) boşluğunu ${expBefore} pt yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_space_before_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn
          ? `${levelLabel} Space Before Compliant`
          : `${levelLabel} Önceki Boşluk Uygun`,
        description: isEn
          ? `${levelLabel} space before (${totalCount} ${itemUnit}) complies with the ${expBefore} pt rule.`
          : `${levelLabel} önceki boşlukları (${totalCount} adet) ${expBefore} pt kuralına uygundur.`,
        ruleExpected: `${expBefore} pt`,
        actualValue: actualBeforeSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 7. Check Space After
  if (rule.space_after_pt?.exact !== null && rule.space_after_pt?.exact !== undefined) {
    const expAfter = rule.space_after_pt.exact;
    const isAfterMatch = (v: number) => Math.abs(v - expAfter) <= 1.0;
    const violating = detectedList.filter(
      (h) => h.spaceAfterPt !== undefined && !isAfterMatch(h.spaceAfterPt)
    );
    const afterCounts = countDistinctValues(
      detectedList
        .map((h) => h.spaceAfterPt)
        .filter((v): v is number => v !== undefined)
    );
    const actualAfterSummary =
      formatCountedValues(afterCounts, (v) => `${v} pt`, itemUnit) || `${expAfter} pt`;
    const actualItems =
      afterCounts.length > 0
        ? buildCountedValueItems(afterCounts, (v) => `${v} pt`, itemUnit, {
            isMatch: isAfterMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_space_after_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, 'warning'),
        title: isEn
          ? `${levelLabel} Space After Mismatch`
          : `${levelLabel} Sonraki Boşluk Uyuşmazlığı`,
        description: isEn
          ? `${violating.length} of ${totalCount} headings do not match the ${expAfter} pt space-after rule. Example: "${violating[0].text}" (${violating[0].spaceAfterPt} pt)`
          : `${totalCount} başlıktan ${violating.length} tanesi ${expAfter} pt sonraki boşluk kuralına uymuyor. Örnek: "${violating[0].text}" (${violating[0].spaceAfterPt} pt)`,
        ruleExpected: `${expAfter} pt`,
        actualValue: actualAfterSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? `In Word: open Paragraph settings for the heading and set Spacing After to ${expAfter} pt.`
          : `Word'de başlık paragraf ayarlarından Sonra (After) boşluğunu ${expAfter} pt yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_space_after_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn
          ? `${levelLabel} Space After Compliant`
          : `${levelLabel} Sonraki Boşluk Uygun`,
        description: isEn
          ? `${levelLabel} space after (${totalCount} ${itemUnit}) complies with the ${expAfter} pt rule.`
          : `${levelLabel} sonraki boşlukları (${totalCount} adet) ${expAfter} pt kuralına uygundur.`,
        ruleExpected: `${expAfter} pt`,
        actualValue: actualAfterSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }

  // 8. Check Page Break Before (true: must break; false: must NOT break)
  if (rule.page_break_before?.exact === true) {
    const checkedHeadings = detectedList.slice(1);
    const violating = detectedList.filter((h, idx) => idx > 0 && h.pageBreakBefore === false);
    const pbCounts = countDistinctValues(
      checkedHeadings.map((h) => (h.pageBreakBefore === false ? 'no' : 'yes'))
    );
    const formatPb = (v: string) =>
      isEn
        ? v === 'yes'
          ? 'New Page'
          : 'No Page Break'
        : v === 'yes'
        ? 'Yeni Sayfa'
        : 'Sayfa Sonu Yok';
    const actualPbSummary =
      formatCountedValues(pbCounts, formatPb, itemUnit) || (isEn ? 'Compliant' : 'Uygun');
    const actualItems =
      pbCounts.length > 0
        ? buildCountedValueItems(pbCounts, formatPb, itemUnit, { isMatch: (v) => v === 'yes' })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_page_break_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(
          Math.max(1, checkedHeadings.length),
          violating.length,
          'warning'
        ),
        title: isEn
          ? `${levelLabel} Does Not Start on a New Page`
          : `${levelLabel} Yeni Sayfadan Başlamıyor`,
        description: isEn
          ? `${violating.length} of ${checkedHeadings.length} headings do not start on a new page. Example: "${violating[0].text}"`
          : `${checkedHeadings.length} başlıktan ${violating.length} tanesi yeni sayfadan başlama kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: isEn
          ? 'Page Break Before (New Page)'
          : 'Yeni Sayfadan Başla (Page Break Before)',
        actualValue: actualPbSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? "In Word: open Paragraph > Line and Page Breaks and check 'Page break before'."
          : "Word'de: Paragraf > Satır ve Sayfa Sonları > 'Önce sayfa sonu' seçeneğini işaretleyin.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_page_break_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn
          ? `${levelLabel} Page Break Rule Compliant`
          : `${levelLabel} Sayfa Başı Düzeni Uygun`,
        description: isEn
          ? `${levelLabel} complies with the page-break-before rule.`
          : `${levelLabel} yeni sayfadan başlama kuralına uygundur.`,
        ruleExpected: isEn ? 'Start on New Page' : 'Yeni Sayfadan Başla',
        actualValue: actualPbSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  } else if (rule.page_break_before?.exact === false) {
    const checkedHeadings = detectedList.slice(1);
    const violating = detectedList.filter((h, idx) => idx > 0 && h.pageBreakBefore === true);
    const pbCounts = countDistinctValues(
      checkedHeadings.map((h) => (h.pageBreakBefore === true ? 'yes' : 'no'))
    );
    const formatPb = (v: string) =>
      isEn
        ? v === 'yes'
          ? 'New Page'
          : 'Same Page'
        : v === 'yes'
        ? 'Yeni Sayfa'
        : 'Aynı Sayfa';
    const actualPbSummary =
      formatCountedValues(pbCounts, formatPb, itemUnit) || (isEn ? 'Same Page' : 'Aynı Sayfa');
    const actualItems =
      pbCounts.length > 0
        ? buildCountedValueItems(pbCounts, formatPb, itemUnit, { isMatch: (v) => v === 'no' })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_page_break_forbidden_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(
          Math.max(1, checkedHeadings.length),
          violating.length,
          'warning'
        ),
        title: isEn
          ? `Unwanted Page Break Before ${levelLabel}`
          : `${levelLabel} Öncesinde İstenmeyen Sayfa Sonu Var`,
        description: isEn
          ? `${violating.length} of ${checkedHeadings.length} headings violate the keep-on-same-page (no page break before) rule. Example: "${violating[0].text}"`
          : `${checkedHeadings.length} başlıktan ${violating.length} tanesi aynı sayfada devam etme (öncesinde sayfa sonu yok) kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: isEn
          ? 'Continue on Same Page (No Page Break)'
          : 'Aynı Sayfada Devam (Sayfa Sonu Yok)',
        actualValue: actualPbSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: isEn
          ? "In Word: open Paragraph > Line and Page Breaks and uncheck 'Page break before'."
          : "Word'de: Paragraf > Satır ve Sayfa Sonları > 'Önce sayfa sonu' seçeneğini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_page_break_ok`,
        category: 'headings',
        severity: 'success',
        title: isEn
          ? `${levelLabel} Page Break Rule Compliant`
          : `${levelLabel} Sayfa Başı Düzeni Uygun`,
        description: isEn
          ? `${levelLabel} complies with the continue-on-same-page rule.`
          : `${levelLabel} aynı sayfada devam etme kuralına uygundur.`,
        ruleExpected: isEn
          ? 'Continue on Same Page (No Page Break)'
          : 'Aynı Sayfada Devam (Sayfa Sonu Yok)',
        actualValue: actualPbSummary,
        actualItems,
        fixInstructions: noChangesText,
      });
    }
  }
}

export function checkHeadings(
  state: DocumentAnalysisState,
  rules: DocumentRules,
  locale: AuditLocale = 'tr'
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const headingRules = rules.heading_system?.levels;
  if (!headingRules) return issues;

  const detectedHeadings = state.fileInfo.headings || [];

  const l1List = detectedHeadings.filter((h) => h.level === 1);
  const l2List = detectedHeadings.filter((h) => h.level === 2);
  const l3List = detectedHeadings.filter((h) => h.level === 3);
  const l4List = detectedHeadings.filter((h) => h.level === 4);

  checkHeadingLevel(1, headingRules.level_1, l1List, issues, locale);
  checkHeadingLevel(2, headingRules.level_2, l2List, issues, locale);
  checkHeadingLevel(3, headingRules.level_3, l3List, issues, locale);
  checkHeadingLevel(4, headingRules.level_4, l4List, issues, locale);

  return issues;
}
