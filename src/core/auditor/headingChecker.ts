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
  buildCountedValueItems,
  formatCountedValues,
  resolveProportionalSeverity,
} from './distributionFormatter';

const CASE_LABELS: Record<string, string> = {
  uppercase: 'TÜMÜ BÜYÜK',
  title_case: 'Baş Harfler Büyük',
  lowercase: 'küçük harf',
  mixed: 'Karma',
};

const ALIGN_LABELS: Record<string, string> = {
  center: 'Ortalı',
  justified: 'İki Yana Yaslı',
  right: 'Sağa Yaslı',
  left: 'Sola Yaslı',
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

function checkHeadingLevel(
  level: 1 | 2 | 3 | 4,
  rule: HeadingLevelDetail | undefined,
  detectedList: DetectedHeadingInfo[],
  issues: AuditIssue[]
): void {
  if (!rule || !hasAnyRuleSet(rule)) return;

  const isL1 = level === 1;
  const severityOnError: 'critical' | 'warning' = isL1 ? 'critical' : 'warning';
  const levelLabel = isL1 ? '1. Düzey Ana Başlık' : `${level}. Düzey Alt Başlık`;

  if (detectedList.length === 0) {
    if (isL1) {
      issues.push({
        id: 'heading_l1_missing_warn',
        category: 'headings',
        severity: 'warning',
        title: '1. Düzey Ana Başlık Tespit Edilemedi',
        description: 'Belgede standart 1. Düzey ana başlık tespit edilemedi.',
        ruleExpected: '1. Düzey Başlıklar Mevcut',
        actualValue: '1. Düzey Başlık Bulunamadı',
        location: 'Ana Başlıklar',
        fixInstructions: "Word'de ana başlıklarınıza 'Başlık 1' stilini uygulayın.",
      });
    } else {
      const hasSizeRule =
        rule.size_pt &&
        (rule.size_pt.exact !== null || rule.size_pt.min !== null || rule.size_pt.max !== null);
      if (hasSizeRule) {
        const sizeEval = evaluateNumericRule(undefined, rule.size_pt, 'pt', 0.1);
        issues.push({
          id: `heading_l${level}_info`,
          category: 'headings',
          severity: 'info',
          title: `${levelLabel} Tespit Edilmedi (Bilgi)`,
          description: `Belgede ${level}. düzey alt başlık tespit edilmedi. Kullanılması durumunda belirlenen kurallar geçerlidir.`,
          ruleExpected: `${sizeEval.expectedText}${rule.bold?.exact ? ', Kalın' : ''}`,
          actualValue: 'Tespit Edilmedi',
          fixInstructions: 'Alt başlık kullanmıyorsanız değişiklik gerekmiyor.',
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
      ? 'TAMAMI BÜYÜK HARF (UPPERCASE)'
      : allowedCases.includes('title_case')
      ? 'Baş Harfler Büyük (Title Case)'
      : allowedCases.join(' / ');

    const caseCounts = countDistinctValues(
      detectedList.map((h) => h.caseType).filter((c): c is NonNullable<typeof c> => Boolean(c))
    );
    const actualCaseSummary =
      formatCountedValues(caseCounts, (v) => CASE_LABELS[v] || v, 'adet') || expectedCaseLabel;
    const actualItems =
      caseCounts.length > 0
        ? buildCountedValueItems(caseCounts, (v) => CASE_LABELS[v] || v, 'adet', {
            isMatch: isCaseMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_case_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: `${levelLabel} Harf Büyüklüğü Uyuşmazlığı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi [${expectedCaseLabel}] kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: expectedCaseLabel,
        actualValue: actualCaseSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: `Word'de: Başlık metnini seçip Shift + F3 ile '${expectedCaseLabel}' düzenine getirin.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_case_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Harf Düzeni Uygun`,
        description: `${levelLabel} metinleri (${totalCount} adet) ${expectedCaseLabel} kuralına uygundur.`,
        ruleExpected: expectedCaseLabel,
        actualValue: actualCaseSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
    const actualBoldSummary =
      formatCountedValues(boldCounts, (v) => (v === 'bold' ? 'Kalın' : 'Normal'), 'adet') ||
      (expectedBold ? 'Kalın' : 'Normal');
    const actualItems =
      boldCounts.length > 0
        ? buildCountedValueItems(
            boldCounts,
            (v) => (v === 'bold' ? 'Kalın' : 'Normal'),
            'adet',
            { isMatch: (v) => (v === 'bold') === expectedBold }
          )
        : undefined;
    const expectedBoldLabel = expectedBold ? 'Kalın (Bold)' : 'Normal (Kalın Değil)';

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_bold_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: expectedBold
          ? `${levelLabel} Kalın (Bold) Yazılmamış`
          : `${levelLabel} Kalın Olmamalı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi ${
          expectedBold ? 'kalın (bold)' : 'normal (kalın değil)'
        } kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: expectedBoldLabel,
        actualValue: actualBoldSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: expectedBold
          ? "Word'de başlık metnini seçip Kalın (Ctrl + K) uygulayın."
          : "Word'de başlıktan Kalın stilini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_bold_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Kalınlık Uygun`,
        description: `${levelLabel} metinleri (${totalCount} adet) ${
          expectedBold ? 'Kalın' : 'normal (kalın değil)'
        } kuralına uygundur.`,
        ruleExpected: expectedBoldLabel,
        actualValue: actualBoldSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
    const actualItalicSummary =
      formatCountedValues(italicCounts, (v) => (v === 'italic' ? 'İtalik' : 'Düz'), 'adet') ||
      (expectedItalic ? 'İtalik' : 'Düz');
    const actualItems =
      italicCounts.length > 0
        ? buildCountedValueItems(
            italicCounts,
            (v) => (v === 'italic' ? 'İtalik' : 'Düz'),
            'adet',
            { isMatch: (v) => (v === 'italic') === expectedItalic }
          )
        : undefined;
    const expectedItalicLabel = expectedItalic ? 'İtalik (Italic)' : 'Düz (İtalik Değil)';

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_italic_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: expectedItalic
          ? `${levelLabel} İtalik (Eğik) Yazılmamış`
          : `${levelLabel} İtalik Olmamalı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi ${
          expectedItalic ? 'italik' : 'düz (italik değil)'
        } kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: expectedItalicLabel,
        actualValue: actualItalicSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: expectedItalic
          ? "Word'de başlığa İtalik uygulayın."
          : "Word'de başlıktan İtalik stilini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_italic_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} İtalik Uygun`,
        description: `${levelLabel} metinleri (${totalCount} adet) ${
          expectedItalic ? 'italik' : 'düz (italik değil)'
        } kuralına uygundur.`,
        ruleExpected: expectedItalicLabel,
        actualValue: actualItalicSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
      formatCountedValues(sizeCounts, (v) => `${v} pt`, 'adet') || `${expectedSize} pt`;
    const actualItems =
      sizeCounts.length > 0
        ? buildCountedValueItems(sizeCounts, (v) => `${v} pt`, 'adet', {
            isMatch: isSizeMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_size_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, severityOnError),
        title: `${levelLabel} Yazı Boyutu (Punto) Uyuşmazlığı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi ${expectedSize} pt kuralına uymuyor. Örnek: "${violating[0].text}" (${violating[0].fontSizePt} pt)`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: actualSizeSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: `Word'de başlık puntosunu '${expectedSize} pt' olarak ayarlayın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_size_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Yazı Boyutu Uygun`,
        description: `${levelLabel} metinleri (${totalCount} adet) ${expectedSize} pt kuralına uygundur.`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: actualSizeSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 5. Check Alignment
  if (rule.alignment?.allowed && rule.alignment.allowed.length > 0) {
    const targetAlign = normalizeAlignment(rule.alignment.allowed[0]);
    const alignLabel = (targetAlign && ALIGN_LABELS[targetAlign]) || 'Sola Yaslı';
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
      formatCountedValues(alignCounts, (v) => ALIGN_LABELS[v] || v, 'adet') || alignLabel;
    const actualItems =
      alignCounts.length > 0
        ? buildCountedValueItems(alignCounts, (v) => ALIGN_LABELS[v] || v, 'adet', {
            isMatch: isAlignMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_alignment_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, 'warning'),
        title: `${levelLabel} Hizalama Uyuşmazlığı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi '${alignLabel}' hizalama kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: alignLabel,
        actualValue: actualAlignSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: `Word'de başlık hizalamasını '${alignLabel}' yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_alignment_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Hizalama Uygun`,
        description: `${levelLabel} metinleri (${totalCount} adet) belirlenen '${alignLabel}' kuralına uygundur.`,
        ruleExpected: alignLabel,
        actualValue: actualAlignSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
      formatCountedValues(beforeCounts, (v) => `${v} pt`, 'adet') || `${expBefore} pt`;
    const actualItems =
      beforeCounts.length > 0
        ? buildCountedValueItems(beforeCounts, (v) => `${v} pt`, 'adet', {
            isMatch: isBeforeMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_space_before_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, 'warning'),
        title: `${levelLabel} Önceki Boşluk Uyuşmazlığı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi ${expBefore} pt önceki boşluk kuralına uymuyor. Örnek: "${violating[0].text}" (${violating[0].spaceBeforePt} pt)`,
        ruleExpected: `${expBefore} pt`,
        actualValue: actualBeforeSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: `Word'de başlık paragraf ayarlarından Önce (Before) boşluğunu ${expBefore} pt yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_space_before_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Önceki Boşluk Uygun`,
        description: `${levelLabel} önceki boşlukları (${totalCount} adet) ${expBefore} pt kuralına uygundur.`,
        ruleExpected: `${expBefore} pt`,
        actualValue: actualBeforeSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
      formatCountedValues(afterCounts, (v) => `${v} pt`, 'adet') || `${expAfter} pt`;
    const actualItems =
      afterCounts.length > 0
        ? buildCountedValueItems(afterCounts, (v) => `${v} pt`, 'adet', {
            isMatch: isAfterMatch,
          })
        : undefined;

    if (violating.length > 0) {
      issues.push({
        id: `heading_l${level}_space_after_error`,
        category: 'headings',
        severity: resolveProportionalSeverity(totalCount, violating.length, 'warning'),
        title: `${levelLabel} Sonraki Boşluk Uyuşmazlığı`,
        description: `${totalCount} başlıktan ${violating.length} tanesi ${expAfter} pt sonraki boşluk kuralına uymuyor. Örnek: "${violating[0].text}" (${violating[0].spaceAfterPt} pt)`,
        ruleExpected: `${expAfter} pt`,
        actualValue: actualAfterSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions: `Word'de başlık paragraf ayarlarından Sonra (After) boşluğunu ${expAfter} pt yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_space_after_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Sonraki Boşluk Uygun`,
        description: `${levelLabel} sonraki boşlukları (${totalCount} adet) ${expAfter} pt kuralına uygundur.`,
        ruleExpected: `${expAfter} pt`,
        actualValue: actualAfterSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
    const actualPbSummary =
      formatCountedValues(
        pbCounts,
        (v) => (v === 'yes' ? 'Yeni Sayfa' : 'Sayfa Sonu Yok'),
        'adet'
      ) || 'Uygun';
    const actualItems =
      pbCounts.length > 0
        ? buildCountedValueItems(
            pbCounts,
            (v) => (v === 'yes' ? 'Yeni Sayfa' : 'Sayfa Sonu Yok'),
            'adet',
            { isMatch: (v) => v === 'yes' }
          )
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
        title: `${levelLabel} Yeni Sayfadan Başlamıyor`,
        description: `${checkedHeadings.length} başlıktan ${violating.length} tanesi yeni sayfadan başlama kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: 'Yeni Sayfadan Başla (Page Break Before)',
        actualValue: actualPbSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions:
          "Word'de: Paragraf > Satır ve Sayfa Sonları > 'Önce sayfa sonu' seçeneğini işaretleyin.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_page_break_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Sayfa Başı Düzeni Uygun`,
        description: `${levelLabel} yeni sayfadan başlama kuralına uygundur.`,
        ruleExpected: 'Yeni Sayfadan Başla',
        actualValue: actualPbSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  } else if (rule.page_break_before?.exact === false) {
    const checkedHeadings = detectedList.slice(1);
    const violating = detectedList.filter((h, idx) => idx > 0 && h.pageBreakBefore === true);
    const pbCounts = countDistinctValues(
      checkedHeadings.map((h) => (h.pageBreakBefore === true ? 'yes' : 'no'))
    );
    const actualPbSummary =
      formatCountedValues(
        pbCounts,
        (v) => (v === 'yes' ? 'Yeni Sayfa' : 'Aynı Sayfa'),
        'adet'
      ) || 'Aynı Sayfa';
    const actualItems =
      pbCounts.length > 0
        ? buildCountedValueItems(
            pbCounts,
            (v) => (v === 'yes' ? 'Yeni Sayfa' : 'Aynı Sayfa'),
            'adet',
            { isMatch: (v) => v === 'no' }
          )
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
        title: `${levelLabel} Öncesinde İstenmeyen Sayfa Sonu Var`,
        description: `${checkedHeadings.length} başlıktan ${violating.length} tanesi aynı sayfada devam etme (öncesinde sayfa sonu yok) kuralına uymuyor. Örnek: "${violating[0].text}"`,
        ruleExpected: 'Aynı Sayfada Devam (Sayfa Sonu Yok)',
        actualValue: actualPbSummary,
        actualItems,
        location: formatSampleLocations(violating),
        fixInstructions:
          "Word'de: Paragraf > Satır ve Sayfa Sonları > 'Önce sayfa sonu' seçeneğini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_page_break_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Sayfa Başı Düzeni Uygun`,
        description: `${levelLabel} aynı sayfada devam etme kuralına uygundur.`,
        ruleExpected: 'Aynı Sayfada Devam (Sayfa Sonu Yok)',
        actualValue: actualPbSummary,
        actualItems,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }
}

export function checkHeadings(
  state: DocumentAnalysisState,
  rules: DocumentRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const headingRules = rules.heading_system?.levels;
  if (!headingRules) return issues;

  const detectedHeadings = state.fileInfo.headings || [];

  const l1List = detectedHeadings.filter((h) => h.level === 1);
  const l2List = detectedHeadings.filter((h) => h.level === 2);
  const l3List = detectedHeadings.filter((h) => h.level === 3);
  const l4List = detectedHeadings.filter((h) => h.level === 4);

  checkHeadingLevel(1, headingRules.level_1, l1List, issues);
  checkHeadingLevel(2, headingRules.level_2, l2List, issues);
  checkHeadingLevel(3, headingRules.level_3, l3List, issues);
  checkHeadingLevel(4, headingRules.level_4, l4List, issues);

  return issues;
}
