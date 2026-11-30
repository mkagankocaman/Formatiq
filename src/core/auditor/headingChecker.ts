import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  HeadingLevelDetail,
  DetectedHeadingInfo,
} from '../../types/document';
import { normalizeCaseRule, normalizeAlignment, evaluateNumericRule } from './ruleNormalizer';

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
  const severityOnError = isL1 ? 'critical' : 'warning';
  const levelLabel = isL1 ? '1. Düzey Ana Başlık' : `${level}. Düzey Alt Başlık`;

  if (detectedList.length === 0) {
    if (isL1) {
      issues.push({
        id: 'heading_l1_missing_warn',
        category: 'headings',
        severity: 'warning',
        title: '1. Düzey Ana Başlık Tespit Edilemedi',
        description:
          'Belgede standart 1. Düzey ana başlık tespit edilemedi.',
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

  // 1. Check Case
  const allowedCases = (rule.case?.allowed || [])
    .map((c) => normalizeCaseRule(c))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (allowedCases.length > 0) {
    const violatingHeading = detectedList.find(
      (h) => h.caseType && !allowedCases.includes(h.caseType as any)
    );
    const expectedCaseLabel = allowedCases.includes('uppercase')
      ? 'TAMAMI BÜYÜK HARF (UPPERCASE)'
      : allowedCases.includes('title_case')
      ? 'Baş Harfler Büyük (Title Case)'
      : allowedCases.join(' / ');

    if (violatingHeading) {
      issues.push({
        id: `heading_l${level}_case_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} Harf Büyüklüğü Uyuşmazlığı`,
        description: `${levelLabel} metinleri [${expectedCaseLabel}] kuralına uygun yazılmalıdır. Algılanan başlık: "${violatingHeading.text}".`,
        ruleExpected: expectedCaseLabel,
        actualValue: violatingHeading.text,
        location: `Başlık: ${violatingHeading.text}`,
        fixInstructions: `Word'de: Başlık metnini seçip Shift + F3 ile '${expectedCaseLabel}' düzenine getirin.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_case_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Harf Düzeni Uygun`,
        description: `${levelLabel} metinleri (${detectedList.length} adet) ${expectedCaseLabel} kuralına uygundur.`,
        ruleExpected: expectedCaseLabel,
        actualValue: expectedCaseLabel,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 2. Check Bold
  if (rule.bold?.exact === true) {
    const nonBold = detectedList.find((h) => h.bold === false);
    if (nonBold) {
      issues.push({
        id: `heading_l${level}_bold_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} Kalın (Bold) Yazılmamış`,
        description: `${levelLabel} kalın (bold) olmalıdır. Algılanan: "${nonBold.text}".`,
        ruleExpected: 'Kalın (Bold)',
        actualValue: 'Normal (Kalın Değil)',
        location: nonBold.text,
        fixInstructions: "Word'de başlık metnini seçip Kalın (Ctrl + K) uygulayın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_bold_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Kalınlık Uygun`,
        description: `${levelLabel} metinleri belirlenen Kalın kuralına uygundur.`,
        ruleExpected: 'Kalın (Bold)',
        actualValue: 'Kalın (Bold)',
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  } else if (rule.bold?.exact === false) {
    const wronglyBold = detectedList.find((h) => h.bold === true);
    if (wronglyBold) {
      issues.push({
        id: `heading_l${level}_bold_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} Kalın Olmamalı`,
        description: `${levelLabel} normal (kalın değil) olmalıdır. Algılanan: "${wronglyBold.text}".`,
        ruleExpected: 'Normal (Kalın Değil)',
        actualValue: 'Kalın (Bold)',
        location: wronglyBold.text,
        fixInstructions: "Word'de başlıktan Kalın stilini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_bold_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Kalınlık Uygun`,
        description: `${levelLabel} metinleri normal (kalın değil) kuralına uygundur.`,
        ruleExpected: 'Normal (Kalın Değil)',
        actualValue: 'Normal (Kalın Değil)',
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 3. Check Italic
  if (rule.italic?.exact === true) {
    const nonItalic = detectedList.find((h) => h.italic === false);
    if (nonItalic) {
      issues.push({
        id: `heading_l${level}_italic_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} İtalik (Eğik) Yazılmamış`,
        description: `${levelLabel} italik olmalıdır. Algılanan: "${nonItalic.text}".`,
        ruleExpected: 'İtalik (Italic)',
        actualValue: 'Düz (İtalik Değil)',
        location: nonItalic.text,
        fixInstructions: "Word'de başlığa İtalik uygulayın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_italic_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} İtalik Uygun`,
        description: `${levelLabel} metinleri italik kuralına uygundur.`,
        ruleExpected: 'İtalik (Italic)',
        actualValue: 'İtalik (Italic)',
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  } else if (rule.italic?.exact === false) {
    const wronglyItalic = detectedList.find((h) => h.italic === true);
    if (wronglyItalic) {
      issues.push({
        id: `heading_l${level}_italic_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} İtalik Olmamalı`,
        description: `${levelLabel} düz (italik değil) olmalıdır. Algılanan: "${wronglyItalic.text}".`,
        ruleExpected: 'Düz (İtalik Değil)',
        actualValue: 'İtalik (Italic)',
        location: wronglyItalic.text,
        fixInstructions: "Word'de başlıktan İtalik stilini kaldırın.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_italic_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} İtalik Uygun`,
        description: `${levelLabel} metinleri düz (italik değil) kuralına uygundur.`,
        ruleExpected: 'Düz (İtalik Değil)',
        actualValue: 'Düz (İtalik Değil)',
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 4. Check Font Size (Punto)
  if (rule.size_pt.exact !== null && rule.size_pt.exact !== undefined) {
    const expectedSize = rule.size_pt.exact;
    const wrongSizeHeading = detectedList.find(
      (h) => h.fontSizePt !== undefined && Math.abs(h.fontSizePt - expectedSize) > 0.1
    );

    if (wrongSizeHeading) {
      issues.push({
        id: `heading_l${level}_size_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} Yazı Boyutu (Punto) Uyuşmazlığı`,
        description: `${levelLabel} tam olarak ${expectedSize} pt olmalıdır. Algılanan: "${wrongSizeHeading.text}" (${wrongSizeHeading.fontSizePt} pt).`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: `${wrongSizeHeading.fontSizePt} pt`,
        location: wrongSizeHeading.text,
        fixInstructions: `Word'de başlık puntosunu '${expectedSize} pt' olarak ayarlayın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_size_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Yazı Boyutu Uygun`,
        description: `${levelLabel} metinleri (${detectedList.length} adet) ${expectedSize} pt kuralına uygundur.`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: `${expectedSize} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 5. Check Alignment
  if (rule.alignment?.allowed && rule.alignment.allowed.length > 0) {
    const targetAlign = normalizeAlignment(rule.alignment.allowed[0]);
    const alignLabel =
      targetAlign === 'center'
        ? 'Ortalı'
        : targetAlign === 'justified'
        ? 'İki Yana Yaslı'
        : targetAlign === 'right'
        ? 'Sağa Yaslı'
        : 'Sola Yaslı';

    const wrongAlignHeading = detectedList.find(
      (h) => h.alignment && normalizeAlignment(h.alignment) !== targetAlign
    );

    if (wrongAlignHeading) {
      issues.push({
        id: `heading_l${level}_alignment_error`,
        category: 'headings',
        severity: 'warning',
        title: `${levelLabel} Hizalama Uyuşmazlığı`,
        description: `${levelLabel} '${alignLabel}' hizalanmalıdır. Algılanan: "${wrongAlignHeading.text}".`,
        ruleExpected: alignLabel,
        actualValue: wrongAlignHeading.alignment || 'Farklı Hizalama',
        location: wrongAlignHeading.text,
        fixInstructions: `Word'de başlık hizalamasını '${alignLabel}' yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_alignment_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Hizalama Uygun`,
        description: `${levelLabel} metinleri belirlenen '${alignLabel}' kuralına uygundur.`,
        ruleExpected: alignLabel,
        actualValue: alignLabel,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 6. Check Space Before
  if (rule.space_before_pt?.exact !== null && rule.space_before_pt?.exact !== undefined) {
    const expBefore = rule.space_before_pt.exact;
    const wrongBefore = detectedList.find(
      (h) => h.spaceBeforePt !== undefined && Math.abs(h.spaceBeforePt - expBefore) > 1.0
    );
    if (wrongBefore) {
      issues.push({
        id: `heading_l${level}_space_before_error`,
        category: 'headings',
        severity: 'warning',
        title: `${levelLabel} Önceki Boşluk Uyuşmazlığı`,
        description: `${levelLabel} öncesinde ${expBefore} pt boşluk olmalıdır. Algılanan: "${wrongBefore.text}" (${wrongBefore.spaceBeforePt} pt).`,
        ruleExpected: `${expBefore} pt`,
        actualValue: `${wrongBefore.spaceBeforePt} pt`,
        location: wrongBefore.text,
        fixInstructions: `Word'de başlık paragraf ayarlarından Önce (Before) boşluğunu ${expBefore} pt yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_space_before_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Önceki Boşluk Uygun`,
        description: `${levelLabel} önceki boşlukları ${expBefore} pt kuralına uygundur.`,
        ruleExpected: `${expBefore} pt`,
        actualValue: `${expBefore} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 7. Check Space After
  if (rule.space_after_pt?.exact !== null && rule.space_after_pt?.exact !== undefined) {
    const expAfter = rule.space_after_pt.exact;
    const wrongAfter = detectedList.find(
      (h) => h.spaceAfterPt !== undefined && Math.abs(h.spaceAfterPt - expAfter) > 1.0
    );
    if (wrongAfter) {
      issues.push({
        id: `heading_l${level}_space_after_error`,
        category: 'headings',
        severity: 'warning',
        title: `${levelLabel} Sonraki Boşluk Uyuşmazlığı`,
        description: `${levelLabel} sonrasında ${expAfter} pt boşluk olmalıdır. Algılanan: "${wrongAfter.text}" (${wrongAfter.spaceAfterPt} pt).`,
        ruleExpected: `${expAfter} pt`,
        actualValue: `${wrongAfter.spaceAfterPt} pt`,
        location: wrongAfter.text,
        fixInstructions: `Word'de başlık paragraf ayarlarından Sonra (After) boşluğunu ${expAfter} pt yapın.`,
      });
    } else {
      issues.push({
        id: `heading_l${level}_space_after_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Sonraki Boşluk Uygun`,
        description: `${levelLabel} sonraki boşlukları ${expAfter} pt kuralına uygundur.`,
        ruleExpected: `${expAfter} pt`,
        actualValue: `${expAfter} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 8. Check Page Break Before
  if (rule.page_break_before?.exact === true) {
    const missingBreak = detectedList.find((h, idx) => idx > 0 && h.pageBreakBefore === false);
    if (missingBreak) {
      issues.push({
        id: `heading_l${level}_page_break_error`,
        category: 'headings',
        severity: 'warning',
        title: `${levelLabel} Yeni Sayfadan Başlamıyor`,
        description: `${levelLabel} yeni sayfadan başlamalıdır. "${missingBreak.text}" öncesinde sayfa sonu bulunamadı.`,
        ruleExpected: 'Yeni Sayfadan Başla (Page Break Before)',
        actualValue: 'Sayfa Sonu Yok',
        location: missingBreak.text,
        fixInstructions: "Word'de: Paragraf > Satır ve Sayfa Sonları > 'Önce sayfa sonu' seçeneğini işaretleyin.",
      });
    } else {
      issues.push({
        id: `heading_l${level}_page_break_ok`,
        category: 'headings',
        severity: 'success',
        title: `${levelLabel} Sayfa Başı Düzeni Uygun`,
        description: `${levelLabel} yeni sayfadan başlama kuralına uygundur.`,
        ruleExpected: 'Yeni Sayfadan Başla',
        actualValue: 'Uygun',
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
