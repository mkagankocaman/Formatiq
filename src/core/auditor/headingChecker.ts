import {
  InstituteRules,
  AuditIssue,
  ThesisAnalysisState,
  HeadingLevelDetail,
  DetectedHeadingInfo,
} from '../../types/thesis';
import { normalizeCaseRule, normalizeAlignment, evaluateNumericRule } from './ruleNormalizer';

function checkHeadingLevel(
  level: 1 | 2 | 3 | 4,
  rule: HeadingLevelDetail | undefined,
  detectedList: DetectedHeadingInfo[],
  issues: AuditIssue[]
): void {
  if (!rule) return;

  const isL1 = level === 1;
  const severityOnError = isL1 ? 'critical' : 'warning';
  const levelLabel = isL1 ? '1. Düzey Ana Başlık' : `${level}. Düzey Alt Başlık`;

  if (detectedList.length === 0) {
    if (isL1) {
      issues.push({
        id: 'heading_l1_missing_warn',
        category: 'headings',
        severity: 'warning',
        title: '1. Düzey Ana Bölüm Başlığı Tespit Edilemedi',
        description:
          'Belgede standart 1. Düzey ana bölüm başlığı (örn: BÖLÜM 1, 1. GİRİŞ, KAYNAKÇA vb.) tespit edilemedi.',
        ruleExpected: '1. Düzey Ana Bölüm Başlıkları Mevcut',
        actualValue: '1. Düzey Başlık Bulunamadı',
        location: 'Ana Bölüm Başlıkları',
        fixInstructions: "Word'de ana bölüm başlıklarınıza 'Başlık 1' stilini uygulayın.",
      });
    } else if (level === 2) {
      const sizeEval = evaluateNumericRule(undefined, rule.size_pt, 'pt', 0.1);
      if (sizeEval.isSpecified) {
        issues.push({
          id: 'heading_l2_info',
          category: 'headings',
          severity: 'info',
          title: '2. Düzey Alt Başlık Tespit Edilmedi (Bilgi)',
          description:
            'Belgede 2. düzey alt başlık tespit edilmedi. Kullanılması durumunda kılavuz standardı geçerlidir.',
          ruleExpected: `${sizeEval.expectedText}${rule.bold?.exact ? ', Kalın' : ''}`,
          actualValue: 'Tespit Edilmedi',
          fixInstructions: 'Alt başlık kullanmıyorsanız değişiklik gerekmiyor.',
        });
      }
    }
    return;
  }

  let levelHasError = false;

  // 1. Check Case (only when rule explicitly specifies allowed case)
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
      ? 'İlk Harfler Büyük (Title Case)'
      : allowedCases.join(' / ');

    if (violatingHeading) {
      levelHasError = true;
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
    } else if (isL1) {
      issues.push({
        id: 'heading_l1_case_ok',
        category: 'headings',
        severity: 'success',
        title: '1. Düzey Başlık Harf Düzeni Kuralına Uygun',
        description: `Ana bölüm başlıkları (${detectedList.length} adet) ${expectedCaseLabel} kuralına tam olarak uymaktadır.`,
        ruleExpected: expectedCaseLabel,
        actualValue: expectedCaseLabel,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // 2. Check Bold (only when rule explicitly specifies bold.exact)
  if (rule.bold?.exact === true) {
    const nonBold = detectedList.find((h) => h.bold === false);
    if (nonBold) {
      levelHasError = true;
      issues.push({
        id: `heading_l${level}_bold_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} Kalın (Bold) Yazılmamış`,
        description: `${levelLabel} kalın (bold) olmalıdır. Algılanan: "${nonBold.text}".`,
        ruleExpected: 'Kalın (Bold)',
        actualValue: 'Normal (Kalın Değil)',
        location: nonBold.text,
        fixInstructions:
          "Word'de başlık metnini seçip Ctrl + K (veya Giriş sekmesinden Kalın) uygulayın.",
      });
    }
  } else if (rule.bold?.exact === false) {
    const wronglyBold = detectedList.find((h) => h.bold === true);
    if (wronglyBold) {
      levelHasError = true;
      issues.push({
        id: `heading_l${level}_bold_error`,
        category: 'headings',
        severity: 'warning',
        title: `${levelLabel} Kalın Olmamalıdır`,
        description: `Kılavuza göre ${levelLabel} kalın (bold) yazılmamalıdır. Algılanan: "${wronglyBold.text}".`,
        ruleExpected: 'Normal (Kalın Değil)',
        actualValue: 'Kalın (Bold)',
        location: wronglyBold.text,
        fixInstructions: "Word'de başlık metninin kalın (bold) özelliğini kaldırın.",
      });
    }
  }

  // 3. Check Alignment (only when rule explicitly specifies alignment)
  const allowedAlignments = (rule.alignment?.allowed || [])
    .map((a) => normalizeAlignment(a))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  if (allowedAlignments.length > 0) {
    const wrongAlign = detectedList.find((h) => {
      const actualNorm = normalizeAlignment(h.alignment);
      return actualNorm && !allowedAlignments.includes(actualNorm);
    });
    if (wrongAlign) {
      levelHasError = true;
      const expectedAlignLabel = allowedAlignments.includes('center')
        ? 'Ortalı (Center)'
        : allowedAlignments.includes('left')
        ? 'Sola Yaslı (Left)'
        : allowedAlignments.join(' / ');
      issues.push({
        id: `heading_l${level}_align_error`,
        category: 'headings',
        severity: 'warning',
        title: `${levelLabel} Hizalama Uyuşmazlığı`,
        description: `${levelLabel} ${expectedAlignLabel} hizalanmalıdır. Algılanan: "${wrongAlign.text}" (${wrongAlign.alignment}).`,
        ruleExpected: expectedAlignLabel,
        actualValue: wrongAlign.alignment || 'Belirsiz',
        location: wrongAlign.text,
        fixInstructions: `Word'de başlığı '${expectedAlignLabel}' olarak hizalayın.`,
      });
    }
  }

  // 4. Check Font Size (exact or min/max range)
  const sampleEval = evaluateNumericRule(detectedList[0]?.fontSizePt, rule.size_pt, 'pt', 0.1);
  if (sampleEval.isSpecified) {
    const wrongSizeHeading = detectedList.find(
      (h) =>
        h.fontSizePt !== undefined &&
        !evaluateNumericRule(h.fontSizePt, rule.size_pt, 'pt', 0.1).isMatch
    );

    if (wrongSizeHeading) {
      levelHasError = true;
      issues.push({
        id: isL1 ? 'heading_l1_size_error' : `heading_l${level}_size_error`,
        category: 'headings',
        severity: severityOnError,
        title: `${levelLabel} Punto Uyuşmazlığı`,
        description: `${levelLabel} yazı boyutu ${sampleEval.expectedText} olmalıdır. Algılanan: ${wrongSizeHeading.fontSizePt} pt ("${wrongSizeHeading.text}").`,
        ruleExpected: sampleEval.expectedText,
        actualValue: `${wrongSizeHeading.fontSizePt} pt`,
        location: wrongSizeHeading.text,
        fixInstructions: `Word'de Başlık ${level} stilinin yazı boyutunu ${sampleEval.expectedText} olarak ayarlayın.`,
      });
    } else if (isL1) {
      issues.push({
        id: 'heading_l1_size_ok',
        category: 'headings',
        severity: 'success',
        title: '1. Düzey Başlık Yazı Boyutu Uygun',
        description: `1. Düzey başlıklar (${detectedList.length} adet) enstitü standardı olan ${sampleEval.expectedText} ile uyumludur.`,
        ruleExpected: sampleEval.expectedText,
        actualValue: `${detectedList[0]?.fontSizePt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // For L2, L3, L4 emit a single consolidated success card if at least one rule was checked and all passed
  const hasAnyRule =
    sampleEval.isSpecified ||
    allowedCases.length > 0 ||
    allowedAlignments.length > 0 ||
    rule.bold?.exact !== null;

  if (!isL1 && !levelHasError && hasAnyRule) {
    issues.push({
      id: `heading_l${level}_check_ok`,
      category: 'headings',
      severity: 'success',
      title: `${levelLabel} Yapısı Uygun`,
      description: `${levelLabel} (${detectedList.length} adet tespit edildi) kılavuz standartlarına uygundur.`,
      ruleExpected: `${sampleEval.isSpecified ? sampleEval.expectedText : 'Standart'}${
        rule.bold?.exact ? ', Kalın' : ''
      }`,
      actualValue: `${detectedList[0]?.fontSizePt ?? 12} pt`,
      fixInstructions: 'Değişiklik gerekmiyor.',
    });
  }
}

export function checkHeadings(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const headings = rules.heading_system;
  const headingsList = state.fileInfo.headings || [];

  checkHeadingLevel(
    1,
    headings?.levels?.level_1,
    headingsList.filter((h) => h.level === 1),
    issues
  );
  checkHeadingLevel(
    2,
    headings?.levels?.level_2,
    headingsList.filter((h) => h.level === 2),
    issues
  );
  checkHeadingLevel(
    3,
    headings?.levels?.level_3,
    headingsList.filter((h) => h.level === 3),
    issues
  );
  checkHeadingLevel(
    4,
    headings?.levels?.level_4,
    headingsList.filter((h) => h.level === 4),
    issues
  );

  return issues;
}
