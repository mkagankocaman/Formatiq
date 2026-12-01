import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  TypographyDistributionItem,
} from '../../types/document';
import { normalizeAlignment } from './ruleNormalizer';

function formatOutlierLocations<T extends string | number>(
  outliers: TypographyDistributionItem<T>[],
  unit = ''
): string {
  const top = outliers.slice(0, 2);
  const parts = top.map((o) => {
    const valStr = unit ? `${o.value} ${unit}` : `${o.value}`;
    return o.sampleText ? `${valStr} ("${o.sampleText}")` : valStr;
  });
  return parts.join('; ');
}

function sumOutlierParagraphs<T extends string | number>(
  outliers: TypographyDistributionItem<T>[]
): number {
  return outliers.reduce((acc, o) => acc + Math.max(1, o.paragraphCount), 0);
}

function formatAlignLabel(norm?: string): string {
  if (norm === 'justified') return 'İki Yana Yaslı (Justified)';
  if (norm === 'center') return 'Ortalı (Center)';
  if (norm === 'right') return 'Sağa Yaslı (Right)';
  return 'Sola Yaslı (Left)';
}

export function checkTypography(
  state: DocumentAnalysisState,
  rules: DocumentRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const typography = rules.typography;
  const fileInfo = state.fileInfo;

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

  // 1. Allowed Font Families (Dominant + Paragraf/Run Aykırı Değer Kontrolü)
  const allowedFonts =
    typography?.allowed_font_families || typography?.body_text?.font_family?.allowed;
  if (allowedFonts && allowedFonts.length > 0) {
    const isFontAllowed = allowedFonts.some(
      (f) => f.trim().toLowerCase() === fontFamily.trim().toLowerCase()
    );

    if (!isFontAllowed) {
      issues.push({
        id: 'font_family_error',
        category: 'typography',
        severity: 'critical',
        title: 'Yazı Tipi (Font) Kural İhlali',
        description: `Belirlenen kural yalnızca [${allowedFonts.join(', ')}] yazı tiplerine izin vermektedir. Algılanan baskın yazı tipi: "${fontFamily}".`,
        ruleExpected: allowedFonts.join(', '),
        actualValue: fontFamily,
        location: 'Tüm Gövde Metni',
        fixInstructions: `Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Tipini '${allowedFonts[0]}' olarak değiştirin.`
      });
    } else {
      const outlierFonts = dist
        ? dist.fontFamilies.filter(
            (item) =>
              !allowedFonts.some(
                (f) => f.trim().toLowerCase() === item.value.trim().toLowerCase()
              )
          )
        : [];

      if (outlierFonts.length > 0) {
        const count = sumOutlierParagraphs(outlierFonts);
        const listStr = outlierFonts.map((o) => o.value).join(', ');
        issues.push({
          id: 'font_family_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Karışık Yazı Tipi Kullanımı (${count} Paragraf)`,
          description: `Ana metnin büyük kısmı "${fontFamily}" olsa da ${count} gövde paragrafında izin verilmeyen [${listStr}] yazı tipi tespit edildi.`,
          ruleExpected: allowedFonts.join(', '),
          actualValue: `${fontFamily} (+ aykırı: ${listStr})`,
          location: formatOutlierLocations(outlierFonts),
          fixInstructions: `Aykırı yazı tipine sahip paragrafları '${allowedFonts[0]}' fontuna çevirin veya 'Belgeyi Düzelt' ile tümünü eşitleyin.`
        });
      } else {
        issues.push({
          id: 'font_family_ok',
          category: 'typography',
          severity: 'success',
          title: 'Yazı Tipi Kurala Uygun',
          description: `Kullanılan yazı tipi ("${fontFamily}") tüm gövde metninde belirlenen font listesiyle uyumludur.`,
          ruleExpected: allowedFonts.join(', '),
          actualValue: fontFamily,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  // 2. Body Font Size (Punto)
  const expectedSize = typography?.body_text?.size_pt?.exact;
  const minSize = typography?.body_text?.size_pt?.min;
  const maxSize = typography?.body_text?.size_pt?.max;

  if (expectedSize !== null && expectedSize !== undefined) {
    if (Math.abs(fontSizePt - expectedSize) > 0.1) {
      issues.push({
        id: 'font_size_error',
        category: 'typography',
        severity: 'critical',
        title: 'Ana Metin Yazı Boyutu (Punto) Uyuşmazlığı',
        description: `Belirlenen kurala göre ana metin tam olarak ${expectedSize} pt olmalıdır. Algılanan baskın boyut: ${fontSizePt} pt.`,
        ruleExpected: `${expectedSize} pt`,
        actualValue: `${fontSizePt} pt`,
        location: 'Ana Metin Paragrafları',
        fixInstructions: `Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Boyutunu '${expectedSize}' pt yapın.`
      });
    } else {
      const outlierSizes = dist
        ? dist.fontSizesPt.filter((item) => Math.abs(item.value - expectedSize) > 0.1)
        : [];
      if (outlierSizes.length > 0) {
        const count = sumOutlierParagraphs(outlierSizes);
        const listStr = outlierSizes.map((o) => `${o.value} pt`).join(', ');
        issues.push({
          id: 'font_size_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Farklı Yazı Boyutu İçeren Paragraflar (${count} Paragraf)`,
          description: `Ana metnin çoğunluğu ${expectedSize} pt olsa da ${count} paragrafta [${listStr}] tespit edildi.`,
          ruleExpected: `${expectedSize} pt`,
          actualValue: `${fontSizePt} pt (+ ${listStr})`,
          location: formatOutlierLocations(outlierSizes, 'pt'),
          fixInstructions: `Belirtilen paragrafları ${expectedSize} pt olarak düzeltin.`
        });
      } else {
        issues.push({
          id: 'font_size_ok',
          category: 'typography',
          severity: 'success',
          title: 'Ana Metin Yazı Boyutu Uygun',
          description: `Ana metin puntosu (${fontSizePt} pt) tüm gövde paragraflarında kural standardı ile tam eşleşmektedir.`,
          ruleExpected: `${expectedSize} pt`,
          actualValue: `${fontSizePt} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  } else if (minSize != null || maxSize != null) {
    const isMinViolated = minSize != null && fontSizePt < minSize - 0.1;
    const isMaxViolated = maxSize != null && fontSizePt > maxSize + 0.1;
    const expRange =
      minSize != null && maxSize != null
        ? `${minSize} - ${maxSize} pt`
        : minSize != null
        ? `En az ${minSize} pt`
        : `En fazla ${maxSize} pt`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'font_size_range_error',
        category: 'typography',
        severity: 'critical',
        title: 'Yazı Boyutu Aralık Dışı',
        description: `Ana metin puntosu ${expRange} olmalıdır. Algılanan: ${fontSizePt} pt.`,
        ruleExpected: expRange,
        actualValue: `${fontSizePt} pt`,
        fixInstructions: `Word'de metin boyutunu ${expRange} aralığına ayarlayın.`
      });
    } else {
      issues.push({
        id: 'font_size_range_ok',
        category: 'typography',
        severity: 'success',
        title: 'Ana Metin Yazı Boyutu Uygun',
        description: `Ana metin puntosu (${fontSizePt} pt) izin verilen aralıktadır.`,
        ruleExpected: expRange,
        actualValue: `${fontSizePt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 3. Line Spacing (Satır Aralığı)
  const spacingRule = typography?.body_text?.line_spacing_value;
  const expectedSpacing = spacingRule?.exact;
  const minSpacing = spacingRule?.min;
  const maxSpacing = spacingRule?.max;

  if (expectedSpacing !== null && expectedSpacing !== undefined) {
    if (Math.abs(lineSpacing - expectedSpacing) > 0.06) {
      issues.push({
        id: 'line_spacing_error',
        category: 'typography',
        severity: 'critical',
        title: 'Satır Aralığı Uyuşmazlığı',
        description: `Belirlenen kurala göre ana metin satır aralığı ${expectedSpacing} satır olmalıdır. Algılanan: ${lineSpacing} satır.`,
        ruleExpected: `${expectedSpacing} Satır Aralığı`,
        actualValue: `${lineSpacing} Satır Aralığı`,
        location: 'Tüm Paragraflar',
        fixInstructions: `Word'de: Metni seçin > 'Giriş' > 'Satır ve Paragraf Aralığı' simgesine tıklayıp '${expectedSpacing}' seçin.`
      });
    } else {
      const outlierSpacings = dist
        ? dist.lineSpacings.filter((item) => Math.abs(item.value - expectedSpacing) > 0.06)
        : [];
      if (outlierSpacings.length > 0) {
        const count = sumOutlierParagraphs(outlierSpacings);
        const listStr = outlierSpacings.map((o) => `${o.value}`).join(', ');
        issues.push({
          id: 'line_spacing_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Farklı Satır Aralığı İçeren Paragraflar (${count} Paragraf)`,
          description: `Genel satır aralığı ${expectedSpacing} olsa da ${count} paragrafta [${listStr}] satır aralığı tespit edildi.`,
          ruleExpected: `${expectedSpacing} Satır Aralığı`,
          actualValue: `${lineSpacing} (+ ${listStr})`,
          location: formatOutlierLocations(outlierSpacings, 'satır'),
          fixInstructions: `Farklı satır aralığına sahip paragrafları ${expectedSpacing} satır aralığına getirin.`
        });
      } else {
        issues.push({
          id: 'line_spacing_ok',
          category: 'typography',
          severity: 'success',
          title: 'Satır Aralığı Doğru',
          description: `Ana metin satır aralığı (${lineSpacing}) tüm gövde paragraflarında kural standardı olan ${expectedSpacing} ile tam uyumludur.`,
          ruleExpected: `${expectedSpacing} Satır Aralığı`,
          actualValue: `${lineSpacing}`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  } else if (minSpacing != null || maxSpacing != null) {
    const isMinViolated = minSpacing != null && lineSpacing < minSpacing - 0.06;
    const isMaxViolated = maxSpacing != null && lineSpacing > maxSpacing + 0.06;
    const expRange =
      minSpacing != null && maxSpacing != null
        ? `${minSpacing} - ${maxSpacing} satır`
        : minSpacing != null
        ? `En az ${minSpacing} satır`
        : `En fazla ${maxSpacing} satır`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'line_spacing_range_error',
        category: 'typography',
        severity: 'critical',
        title: 'Satır Aralığı Aralık Dışı',
        description: `Ana metin satır aralığı ${expRange} olmalıdır. Algılanan: ${lineSpacing} satır.`,
        ruleExpected: expRange,
        actualValue: `${lineSpacing} Satır Aralığı`,
        location: 'Tüm Paragraflar',
        fixInstructions: `Word'de satır aralığını ${expRange} aralığına ayarlayın.`
      });
    } else {
      issues.push({
        id: 'line_spacing_ok',
        category: 'typography',
        severity: 'success',
        title: 'Satır Aralığı Doğru',
        description: `Ana metin satır aralığı (${lineSpacing}) izin verilen aralıktadır.`,
        ruleExpected: expRange,
        actualValue: `${lineSpacing}`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 4. Paragraph Space Before / After
  const spaceBeforeRule = typography?.body_text?.space_before_pt;
  const expectedSpaceBefore = spaceBeforeRule?.exact;
  const minSpaceBefore = spaceBeforeRule?.min;
  const maxSpaceBefore = spaceBeforeRule?.max;

  if (expectedSpaceBefore !== null && expectedSpaceBefore !== undefined) {
    if (Math.abs(spaceBeforePt - expectedSpaceBefore) > 1.0) {
      issues.push({
        id: 'space_before_error',
        category: 'typography',
        severity: 'warning',
        title: 'Paragraf Öncesi Boşluk Uyuşmazlığı',
        description: `Belirlenen kurala göre paragrafların ÖNCESİNDE ${expectedSpaceBefore} pt boşluk bırakılmalıdır. Algılanan: ${spaceBeforePt} pt.`,
        ruleExpected: `${expectedSpaceBefore} pt Önce`,
        actualValue: `${spaceBeforePt} pt`,
        fixInstructions: `Word'de: Paragraf Ayarları > Aralık (Spacing) > Önce (Before): '${expectedSpaceBefore} pt' yapın.`
      });
    } else {
      const outliers = dist
        ? dist.spaceBeforePts.filter((item) => Math.abs(item.value - expectedSpaceBefore) > 1.0)
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'space_before_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Farklı Paragraf Öncesi Boşluk (${count} Paragraf)`,
          description: `${count} gövde paragrafında kural dışı paragraf öncesi boşluk tespit edildi.`,
          ruleExpected: `${expectedSpaceBefore} pt Önce`,
          actualValue: outliers.map((o) => `${o.value} pt`).join(', '),
          location: formatOutlierLocations(outliers, 'pt'),
          fixInstructions: `İlgili paragraflarda Önce (Before) boşluğunu ${expectedSpaceBefore} pt yapın.`
        });
      } else {
        issues.push({
          id: 'space_before_ok',
          category: 'typography',
          severity: 'success',
          title: 'Paragraf Öncesi Boşluk Uygun',
          description: `Paragraf öncesi boşluk (${spaceBeforePt} pt) kural standardı ile tam uyumludur.`,
          ruleExpected: `${expectedSpaceBefore} pt`,
          actualValue: `${spaceBeforePt} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  } else if (minSpaceBefore != null || maxSpaceBefore != null) {
    const isMinViolated = minSpaceBefore != null && spaceBeforePt < minSpaceBefore - 1.0;
    const isMaxViolated = maxSpaceBefore != null && spaceBeforePt > maxSpaceBefore + 1.0;
    const expRange =
      minSpaceBefore != null && maxSpaceBefore != null
        ? `${minSpaceBefore} - ${maxSpaceBefore} pt`
        : minSpaceBefore != null
        ? `En az ${minSpaceBefore} pt`
        : `En fazla ${maxSpaceBefore} pt`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'space_before_range_error',
        category: 'typography',
        severity: 'warning',
        title: 'Paragraf Öncesi Boşluk Aralık Dışı',
        description: `Paragraf öncesi boşluk ${expRange} olmalıdır. Algılanan: ${spaceBeforePt} pt.`,
        ruleExpected: expRange,
        actualValue: `${spaceBeforePt} pt`,
        fixInstructions: `Word'de paragraf öncesi boşluğu ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'space_before_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf Öncesi Boşluk Uygun',
        description: `Paragraf öncesi boşluk (${spaceBeforePt} pt) kural standartlarına uygundur.`,
        ruleExpected: expRange,
        actualValue: `${spaceBeforePt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  const spaceAfterRule = typography?.body_text?.space_after_pt;
  const expectedSpaceAfter = spaceAfterRule?.exact;
  const minSpaceAfter = spaceAfterRule?.min;
  const maxSpaceAfter = spaceAfterRule?.max;

  if (expectedSpaceAfter !== null && expectedSpaceAfter !== undefined) {
    if (Math.abs(spaceAfterPt - expectedSpaceAfter) > 1.0) {
      issues.push({
        id: 'space_after_error',
        category: 'typography',
        severity: 'warning',
        title: 'Paragraf Sonrası Boşluk Uyuşmazlığı',
        description: `Belirlenen kurala göre paragrafların SONRASINDA ${expectedSpaceAfter} pt boşluk bırakılmalıdır. Algılanan: ${spaceAfterPt} pt.`,
        ruleExpected: `${expectedSpaceAfter} pt Sonra`,
        actualValue: `${spaceAfterPt} pt`,
        fixInstructions: `Word'de: Paragraf Ayarları > Aralık (Spacing) > Sonra (After): '${expectedSpaceAfter} pt' yapın.`
      });
    } else {
      const outliers = dist
        ? dist.spaceAfterPts.filter((item) => Math.abs(item.value - expectedSpaceAfter) > 1.0)
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'space_after_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Farklı Paragraf Sonrası Boşluk (${count} Paragraf)`,
          description: `${count} gövde paragrafında kural dışı paragraf sonrası boşluk tespit edildi.`,
          ruleExpected: `${expectedSpaceAfter} pt Sonra`,
          actualValue: outliers.map((o) => `${o.value} pt`).join(', '),
          location: formatOutlierLocations(outliers, 'pt'),
          fixInstructions: `İlgili paragraflarda Sonra (After) boşluğunu ${expectedSpaceAfter} pt yapın.`
        });
      } else {
        issues.push({
          id: 'space_after_ok',
          category: 'typography',
          severity: 'success',
          title: 'Paragraf Sonrası Boşluk Uygun',
          description: `Paragraf sonrası boşluk (${spaceAfterPt} pt) kural standardı ile tam uyumludur.`,
          ruleExpected: `${expectedSpaceAfter} pt`,
          actualValue: `${spaceAfterPt} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  } else if (minSpaceAfter != null || maxSpaceAfter != null) {
    const isMinViolated = minSpaceAfter != null && spaceAfterPt < minSpaceAfter - 1.0;
    const isMaxViolated = maxSpaceAfter != null && spaceAfterPt > maxSpaceAfter + 1.0;
    const expRange =
      minSpaceAfter != null && maxSpaceAfter != null
        ? `${minSpaceAfter} - ${maxSpaceAfter} pt`
        : minSpaceAfter != null
        ? `En az ${minSpaceAfter} pt`
        : `En fazla ${maxSpaceAfter} pt`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'space_after_range_error',
        category: 'typography',
        severity: 'warning',
        title: 'Paragraf Sonrası Boşluk Aralık Dışı',
        description: `Paragraf sonrası boşluk ${expRange} olmalıdır. Algılanan: ${spaceAfterPt} pt.`,
        ruleExpected: expRange,
        actualValue: `${spaceAfterPt} pt`,
        fixInstructions: `Word'de paragraf sonrası boşluğu ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'space_after_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf Sonrası Boşluk Uygun',
        description: `Paragraf sonrası boşluk (${spaceAfterPt} pt) kural standartlarına uygundur.`,
        ruleExpected: expRange,
        actualValue: `${spaceAfterPt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 5. First Line Indent (İlk Satır Girintisi)
  const indentRule = typography?.body_text?.first_line_indent_cm;
  const expectedIndent = indentRule?.exact;
  const minIndent = indentRule?.min;
  const maxIndent = indentRule?.max;

  if (expectedIndent !== null && expectedIndent !== undefined) {
    const diff = Math.abs(firstLineIndentCm - expectedIndent);
    if (diff > 0.15) {
      issues.push({
        id: 'first_line_indent_error',
        category: 'typography',
        severity: 'warning',
        title: 'Paragraf İlk Satır Girintisi Uyuşmazlığı',
        description:
          expectedIndent === 0
            ? `Belirlenen kurala göre paragraflar blok olarak girintisiz (0.0 cm) başlamalıdır. Algılanan: ${firstLineIndentCm} cm.`
            : `Belirlenen kurala göre her paragrafın ilk satırı ${expectedIndent} cm girintili başlamalıdır. Algılanan: ${firstLineIndentCm} cm.`,
        ruleExpected: `${expectedIndent} cm İlk Satır Girintisi`,
        actualValue: `${firstLineIndentCm} cm`,
        fixInstructions: `Word'de: Paragraf Ayarları > Girinti > Özel: 'İlk Satır' > Değer: '${expectedIndent} cm' yapın.`
      });
    } else {
      const outliers = dist
        ? dist.firstLineIndentsCm.filter((item) => Math.abs(item.value - expectedIndent) > 0.15)
        : [];
      if (outliers.length > 0) {
        const count = sumOutlierParagraphs(outliers);
        issues.push({
          id: 'first_line_indent_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Farklı İlk Satır Girintisi (${count} Paragraf)`,
          description: `${count} gövde paragrafında beklenen ${expectedIndent} cm ilk satır girintisinden sapma tespit edildi.`,
          ruleExpected: `${expectedIndent} cm`,
          actualValue: outliers.map((o) => `${o.value} cm`).join(', '),
          location: formatOutlierLocations(outliers, 'cm'),
          fixInstructions: `Belirtilen paragraflarda ilk satır girintisini ${expectedIndent} cm olarak ayarlayın.`
        });
      } else {
        issues.push({
          id: 'first_line_indent_ok',
          category: 'typography',
          severity: 'success',
          title: 'Paragraf İlk Satır Girintisi Uygun',
          description: `Paragraf girintisi (${firstLineIndentCm} cm) kural standardıyla uyumludur.`,
          ruleExpected: `${expectedIndent} cm`,
          actualValue: `${firstLineIndentCm} cm`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  } else if (minIndent != null || maxIndent != null) {
    const isMinViolated = minIndent != null && firstLineIndentCm < minIndent - 0.15;
    const isMaxViolated = maxIndent != null && firstLineIndentCm > maxIndent + 0.15;
    const expRange =
      minIndent != null && maxIndent != null
        ? `${minIndent} - ${maxIndent} cm`
        : minIndent != null
        ? `En az ${minIndent} cm`
        : `En fazla ${maxIndent} cm`;
    if (isMinViolated || isMaxViolated) {
      issues.push({
        id: 'first_line_indent_range_error',
        category: 'typography',
        severity: 'warning',
        title: 'Paragraf İlk Satır Girintisi Aralık Dışı',
        description: `Paragraf ilk satır girintisi ${expRange} olmalıdır. Algılanan: ${firstLineIndentCm} cm.`,
        ruleExpected: expRange,
        actualValue: `${firstLineIndentCm} cm`,
        fixInstructions: `Word'de paragraf ilk satır girintisini ${expRange} aralığında ayarlayın.`
      });
    } else {
      issues.push({
        id: 'first_line_indent_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf İlk Satır Girintisi Uygun',
        description: `Paragraf girintisi (${firstLineIndentCm} cm) kural standardıyla uyumludur.`,
        ruleExpected: expRange,
        actualValue: `${firstLineIndentCm} cm`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 6. Text Alignment (Metin Hizalama)
  const bodyAlignmentAllowed = typography?.body_text?.alignment?.allowed;
  if (bodyAlignmentAllowed && bodyAlignmentAllowed.length > 0) {
    const targetAlign = bodyAlignmentAllowed[0];
    const normalizedTarget = normalizeAlignment(targetAlign);
    const normalizedActual = normalizeAlignment(alignment);

    const alignLabel = formatAlignLabel(normalizedTarget);
    const actualLabel = formatAlignLabel(normalizedActual);

    if (normalizedTarget !== normalizedActual) {
      issues.push({
        id: 'body_alignment_error',
        category: 'typography',
        severity: 'warning',
        title: 'Metin Hizalama Uyuşmazlığı',
        description: `Belirlenen kurala göre ana metin ${alignLabel} olmalıdır; belgenizde baskın olarak ${actualLabel} tespit edildi.`,
        ruleExpected: alignLabel,
        actualValue: actualLabel,
        fixInstructions: `Word'de: Tüm metni seçip hizalama seçeneğini '${alignLabel}' yapın.`
      });
    } else {
      const outlierAligns = dist
        ? dist.alignments.filter((item) => normalizeAlignment(item.value) !== normalizedTarget)
        : [];
      if (outlierAligns.length > 0) {
        const count = sumOutlierParagraphs(outlierAligns);
        issues.push({
          id: 'body_alignment_outlier_error',
          category: 'typography',
          severity: 'warning',
          title: `Farklı Hizalanmış Paragraflar (${count} Paragraf)`,
          description: `${count} gövde paragrafında '${alignLabel}' dışında hizalama tespit edildi.`,
          ruleExpected: alignLabel,
          actualValue: outlierAligns
            .map((o) => formatAlignLabel(normalizeAlignment(o.value)))
            .join(', '),
          location: formatOutlierLocations(outlierAligns),
          fixInstructions: `İlgili paragrafları '${alignLabel}' düzenine getirin.`
        });
      } else {
        issues.push({
          id: 'body_alignment_ok',
          category: 'typography',
          severity: 'success',
          title: `Metin Hizalama Uygun (${alignLabel})`,
          description: `Ana metin gövdesi kuralda belirtildiği şekilde ${alignLabel} olarak hizalanmıştır.`,
          ruleExpected: alignLabel,
          actualValue: actualLabel,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  // 7. Footnotes Rules (Dipnotlar - punto ve/veya satır aralığı tek başına girilse bile çalışır)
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
    if (footnoteLineSpacing != null) expectedParts.push(`${footnoteLineSpacing} satır aralığı`);
    const expectedText = expectedParts.join(', ');

    if (fnCount === 0) {
      issues.push({
        id: 'footnote_none_info',
        category: 'typography',
        severity: 'info',
        title: 'Dipnot Tespit Edilmedi (Bilgi)',
        description: `Belgede dipnot tespit edilmedi. Dipnot kullanılması durumunda belirlenen ${expectedText} kuralı geçerlidir.`,
        ruleExpected: expectedText,
        actualValue: 'Belgede Dipnot Yok',
        fixInstructions: 'Dipnot kullanmıyorsanız değişiklik gerekmiyor.'
      });
    } else {
      const actualFnSize = detectedFootnotes?.fontSizePt ?? 10.0;
      const actualFnSpacing = detectedFootnotes?.lineSpacing ?? 1.0;
      const isSizeWrong =
        footnoteSizePt != null && Math.abs(actualFnSize - footnoteSizePt) > 0.1;
      const isSpacingWrong =
        footnoteLineSpacing != null &&
        Math.abs(actualFnSpacing - footnoteLineSpacing) > 0.06;

      if (isSizeWrong || isSpacingWrong) {
        issues.push({
          id: 'footnote_size_error',
          category: 'typography',
          severity: 'warning',
          title: 'Dipnot Format Uyuşmazlığı',
          description: `Dipnotlar (${fnCount} adet) belirlenen kurala göre ${expectedText} ile yazılmalıdır. Algılanan: ${actualFnSize} pt, ${actualFnSpacing} satır aralığı.`,
          ruleExpected: expectedText,
          actualValue: `${actualFnSize} pt, ${actualFnSpacing} satır aralığı`,
          location: 'Dipnot Metinleri',
          fixInstructions: `Word'de: 'Stiller' bölmesinden 'Dipnot Metni' stilini düzenleyip ${expectedText} yapın.`
        });
      } else {
        issues.push({
          id: 'footnote_size_ok',
          category: 'typography',
          severity: 'success',
          title: 'Dipnot Formatı Uygun',
          description: `Dipnotlar (${fnCount} adet) belirlenen ${expectedText} kuralına uygundur.`,
          ruleExpected: expectedText,
          actualValue: `${actualFnSize} pt, ${actualFnSpacing} satır aralığı`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  // 8. Block Quotes (Blok Alıntılar - punto, satır aralığı veya girinti tek başına girilse bile çalışır)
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
    if (blockQuoteLineSpacing != null) expectedParts.push(`${blockQuoteLineSpacing} satır aralığı`);
    if (blockQuoteLeftIndent != null) expectedParts.push(`${blockQuoteLeftIndent} cm girinti`);
    const expectedText = expectedParts.join(', ');

    if (bqCount === 0) {
      issues.push({
        id: 'blockquote_none_info',
        category: 'visuals',
        severity: 'info',
        title: 'Blok Alıntı Kuralı (Bilgi)',
        description: `Belgede girintili blok alıntı tespit edilmedi. Doğrudan alıntı kullanılması durumunda ${expectedText} kuralı geçerlidir.`,
        ruleExpected: expectedText,
        actualValue: 'Blok Alıntı Tespit Edilmedi',
        fixInstructions: 'Metinde uzun doğrudan alıntı varsa paragraf girintisini, satır aralığını ve puntosunu kurala göre ayarlayın.'
      });
    } else {
      const actualBqSize = detectedBlockQuotes?.fontSizePt ?? 12.0;
      const actualBqSpacing = detectedBlockQuotes?.lineSpacing ?? 1.0;
      const actualBqIndent = detectedBlockQuotes?.leftIndentCm ?? 1.0;

      const sizeMismatch =
        blockQuoteSizePt != null && Math.abs(actualBqSize - blockQuoteSizePt) > 0.1;
      const spacingMismatch =
        blockQuoteLineSpacing != null && Math.abs(actualBqSpacing - blockQuoteLineSpacing) > 0.06;
      const indentMismatch =
        blockQuoteLeftIndent != null && Math.abs(actualBqIndent - blockQuoteLeftIndent) > 0.2;

      const actualParts: string[] = [];
      if (blockQuoteSizePt != null) actualParts.push(`${actualBqSize} pt`);
      if (blockQuoteLineSpacing != null) actualParts.push(`${actualBqSpacing} satır`);
      if (blockQuoteLeftIndent != null) actualParts.push(`${actualBqIndent} cm`);
      const actualText = actualParts.join(', ');

      if (sizeMismatch || spacingMismatch || indentMismatch) {
        issues.push({
          id: 'blockquote_format_diff',
          category: 'visuals',
          severity: 'warning',
          title: 'Blok Alıntı Format Uyuşmazlığı',
          description: `Blok alıntılar (${bqCount} adet) ${expectedText} ile biçimlendirilmelidir. Algılanan: ${actualText}.`,
          ruleExpected: expectedText,
          actualValue: actualText,
          fixInstructions: "Word'de: Alıntı paragrafının puntosunu, satır aralığını ve soldan girintisini kurala göre ayarlayın."
        });
      } else {
        issues.push({
          id: 'blockquote_format_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Blok Alıntı Formatı Uygun',
          description: `Blok alıntılar (${bqCount} adet) ${expectedText} kurallarına uygundur.`,
          ruleExpected: expectedText,
          actualValue: actualText,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  return issues;
}
