import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';
import { normalizeAlignment } from './ruleNormalizer';

export function checkTypography(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const meta = rules.institute_metadata;
  const typography = rules.typography;
  const fileInfo = state.fileInfo;

  const fontFamily =
    state.customOverrides?.fontFamily ?? fileInfo.detectedFontFamily ?? 'Times New Roman';
  const fontSizePt =
    typeof state.customOverrides?.fontSizePt === 'number'
      ? state.customOverrides.fontSizePt
      : (fileInfo.detectedFontSizePt ?? 12.0);
  const lineSpacing =
    typeof state.customOverrides?.lineSpacing === 'number'
      ? state.customOverrides.lineSpacing
      : (fileInfo.detectedLineSpacing ?? 1.5);
  const spaceBeforePt =
    typeof state.customOverrides?.spaceBeforePt === 'number'
      ? state.customOverrides.spaceBeforePt
      : (fileInfo.detectedSpaceBeforePt ?? 0.0);
  const spaceAfterPt =
    typeof state.customOverrides?.spaceAfterPt === 'number'
      ? state.customOverrides.spaceAfterPt
      : (fileInfo.detectedSpaceAfterPt ?? 0.0);
  const firstLineIndentCm =
    typeof state.customOverrides?.firstLineIndentCm === 'number'
      ? state.customOverrides.firstLineIndentCm
      : (fileInfo.detectedFirstLineIndentCm ?? 0.0);
  const alignment = fileInfo.detectedAlignment ?? 'both';

  // Allowed Font Families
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
        description: `${meta.university} ${meta.institute} yalnızca [${allowedFonts.join(', ')}] yazı tiplerine izin vermektedir. Algılanan yazı tipi: "${fontFamily}".`,
        ruleExpected: allowedFonts.join(', '),
        actualValue: fontFamily,
        location: 'Tüm Gövde Metni',
        fixInstructions: `Microsoft Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Tipini '${allowedFonts[0]}' olarak değiştirin.`,
      });
    } else {
      issues.push({
        id: 'font_family_ok',
        category: 'typography',
        severity: 'success',
        title: 'Yazı Tipi Kurala Uygun',
        description: `Kullanılan yazı tipi ("${fontFamily}") enstitü tarafından izin verilen font listesinde yer almaktadır.`,
        ruleExpected: allowedFonts.join(', '),
        actualValue: fontFamily,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // Body Font Size (Punto)
  // Check for conditional font-size pairing (e.g. Istanbul SBE: Arial 11 pt, Times New Roman 12 pt)
  let conditionalExpectedSize: number | null = null;
  let conditionalExpectedLabel: string | null = null;
  if (meta.id === 'istanbul_sbe') {
    if (fontFamily.toLowerCase().includes('arial')) {
      conditionalExpectedSize = 11.0;
      conditionalExpectedLabel = 'Arial için 11 pt';
    } else if (fontFamily.toLowerCase().includes('times')) {
      conditionalExpectedSize = 12.0;
      conditionalExpectedLabel = 'Times New Roman için 12 pt';
    }
  }

  if (conditionalExpectedSize !== null) {
    if (Math.abs(fontSizePt - conditionalExpectedSize) > 0.1) {
      issues.push({
        id: 'font_size_error',
        category: 'typography',
        severity: 'critical',
        title: 'Ana Metin Yazı Boyutu (Punto) Uyuşmazlığı',
        description: `${meta.university} kılavuzuna göre ${conditionalExpectedLabel} olmalıdır. Algılanan: ${fontSizePt} pt ("${fontFamily}").`,
        ruleExpected: `${conditionalExpectedSize} pt (${conditionalExpectedLabel})`,
        actualValue: `${fontSizePt} pt`,
        location: 'Ana Metin Paragrafları',
        fixInstructions: `Microsoft Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Boyutunu '${conditionalExpectedSize}' pt yapın.`,
      });
    } else {
      issues.push({
        id: 'font_size_ok',
        category: 'typography',
        severity: 'success',
        title: 'Ana Metin Yazı Boyutu Uygun',
        description: `Ana metin puntosu (${fontSizePt} pt) enstitünün ${conditionalExpectedLabel} standardı ile tam eşleşmektedir.`,
        ruleExpected: `${conditionalExpectedSize} pt (${conditionalExpectedLabel})`,
        actualValue: `${fontSizePt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  } else {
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
          description: `${meta.university} kılavuzuna göre ana metin gövdesi tam olarak ${expectedSize} pt olmalıdır. Algılanan: ${fontSizePt} pt.`,
          ruleExpected: `${expectedSize} pt`,
          actualValue: `${fontSizePt} pt`,
          location: 'Ana Metin Paragrafları',
          fixInstructions: `Microsoft Word'de: Tüm metni seçin (Ctrl + A) > Giriş sekmesinden Yazı Boyutunu '${expectedSize}' pt yapın.`,
        });
      } else {
        issues.push({
          id: 'font_size_ok',
          category: 'typography',
          severity: 'success',
          title: 'Ana Metin Yazı Boyutu Uygun',
          description: `Ana metin puntosu (${fontSizePt} pt) enstitü standardı ile tam eşleşmektedir.`,
          ruleExpected: `${expectedSize} pt`,
          actualValue: `${fontSizePt} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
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
          fixInstructions: `Word'de metin boyutunu ${expRange} aralığına ayarlayın.`,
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
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // Line Spacing (Satır Aralığı)
  const spacingRule = typography?.body_text?.line_spacing_value;
  const expectedSpacing = spacingRule?.exact;
  const minSpacing = spacingRule?.min;
  const maxSpacing = spacingRule?.max;
  const spacingTypeAllowed = typography?.body_text?.line_spacing_type?.allowed;

  if (expectedSpacing !== null && expectedSpacing !== undefined) {
    if (Math.abs(lineSpacing - expectedSpacing) > 0.06) {
      issues.push({
        id: 'line_spacing_error',
        category: 'typography',
        severity: 'critical',
        title: 'Satır Aralığı Uyuşmazlığı',
        description: `Enstitü kılavuzuna göre ana metin satır aralığı ${expectedSpacing} (${spacingTypeAllowed?.join(', ') || `${expectedSpacing} satır`}) olmalıdır. Algılanan: ${lineSpacing} satır.`,
        ruleExpected: `${expectedSpacing} (${spacingTypeAllowed?.join(', ') || 'Satır Aralığı'})`,
        actualValue: `${lineSpacing} Satır Aralığı`,
        location: 'Tüm Paragraflar',
        fixInstructions: `Microsoft Word'de: Metni seçin > 'Giriş' > 'Satır ve Paragraf Aralığı' simgesine tıklayıp '${expectedSpacing}' seçin.`,
      });
    } else {
      issues.push({
        id: 'line_spacing_ok',
        category: 'typography',
        severity: 'success',
        title: 'Satır Aralığı Doğru',
        description: `Ana metin satır aralığı ${expectedSpacing} ile tam uyumludur.`,
        ruleExpected: `${expectedSpacing} Satır Aralığı`,
        actualValue: `${lineSpacing}`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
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
        fixInstructions: `Word'de satır aralığını ${expRange} aralığına ayarlayın.`,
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
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // Paragraph Space Before / After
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
        description: `${meta.university} kılavuzuna göre paragrafların ÖNCESİNDE ${expectedSpaceBefore} pt boşluk bırakılmalıdır. Algılanan: ${spaceBeforePt} pt.`,
        ruleExpected: `${expectedSpaceBefore} pt Önce`,
        actualValue: `${spaceBeforePt} pt`,
        fixInstructions: `Word'de: Paragraf Ayarları > Aralık (Spacing) > Önce (Before): '${expectedSpaceBefore} nk/pt' yapın.`,
      });
    } else {
      issues.push({
        id: 'space_before_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf Öncesi Boşluk Uygun',
        description: `Paragraf öncesi boşluk (${spaceBeforePt} pt) kılavuzla tam uyumludur.`,
        ruleExpected: `${expectedSpaceBefore} pt`,
        actualValue: `${spaceBeforePt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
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
        fixInstructions: `Word'de paragraf öncesi boşluğu ${expRange} aralığında ayarlayın.`,
      });
    } else {
      issues.push({
        id: 'space_before_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf Öncesi Boşluk Uygun',
        description: `Paragraf öncesi boşluk (${spaceBeforePt} pt) kılavuz standartlarına uygundur.`,
        ruleExpected: expRange,
        actualValue: `${spaceBeforePt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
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
        description: `${meta.university} kılavuzuna göre paragrafların SONRASINDA ${expectedSpaceAfter} pt boşluk bırakılmalıdır. Algılanan: ${spaceAfterPt} pt.`,
        ruleExpected: `${expectedSpaceAfter} pt Sonra`,
        actualValue: `${spaceAfterPt} pt`,
        fixInstructions: `Word'de: Paragraf Ayarları > Aralık (Spacing) > Sonra (After): '${expectedSpaceAfter} nk/pt' yapın.`,
      });
    } else {
      issues.push({
        id: 'space_after_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf Sonrası Boşluk Uygun',
        description: `Paragraf sonrası boşluk (${spaceAfterPt} pt) kılavuzla tam uyumludur.`,
        ruleExpected: `${expectedSpaceAfter} pt`,
        actualValue: `${spaceAfterPt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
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
        fixInstructions: `Word'de paragraf sonrası boşluğu ${expRange} aralığında ayarlayın.`,
      });
    } else {
      issues.push({
        id: 'space_after_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf Sonrası Boşluk Uygun',
        description: `Paragraf sonrası boşluk (${spaceAfterPt} pt) kılavuz standartlarına uygundur.`,
        ruleExpected: expRange,
        actualValue: `${spaceAfterPt} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // First Line Indent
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
            ? `Kılavuza göre paragraflar blok olarak girintisiz (0.0 cm) başlamalıdır. Algılanan: ${firstLineIndentCm} cm.`
            : `Kılavuza göre her paragrafın ilk satırı ${expectedIndent} cm girintili başlamalıdır. Algılanan: ${firstLineIndentCm} cm.`,
        ruleExpected: `${expectedIndent} cm İlk Satır Girintisi`,
        actualValue: `${firstLineIndentCm} cm`,
        fixInstructions: `Word'de: Paragraf Ayarları > Girinti (Indentation) > Özel: 'İlk Satır' > Değer: '${expectedIndent} cm' yapın.`,
      });
    } else {
      issues.push({
        id: 'first_line_indent_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf İlk Satır Girintisi Uygun',
        description: `Paragraf girintisi (${firstLineIndentCm} cm) kılavuz standardıyla uyumludur.`,
        ruleExpected: `${expectedIndent} cm`,
        actualValue: `${firstLineIndentCm} cm`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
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
        fixInstructions: `Word'de paragraf ilk satır girintisini ${expRange} aralığında ayarlayın.`,
      });
    } else {
      issues.push({
        id: 'first_line_indent_ok',
        category: 'typography',
        severity: 'success',
        title: 'Paragraf İlk Satır Girintisi Uygun',
        description: `Paragraf girintisi (${firstLineIndentCm} cm) kılavuz standardıyla uyumludur.`,
        ruleExpected: expRange,
        actualValue: `${firstLineIndentCm} cm`,
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    }
  }

  // Text Alignment
  const bodyAlignment = typography?.body_text?.alignment?.allowed;
  if (bodyAlignment && bodyAlignment.length > 0) {
    const normalizedActual = normalizeAlignment(alignment);
    const isAllowed = bodyAlignment.some((a) => normalizeAlignment(a) === normalizedActual);
    if (isAllowed) {
      issues.push({
        id: 'body_alignment_ok',
        category: 'typography',
        severity: 'success',
        title: 'Metin Hizalama Uygun (İki Yana Yaslı)',
        description:
          'Ana metin gövdesi kılavuzun zorunlu kıldığı şekilde iki yana yaslı (Justified) olarak hizalanmıştır.',
        ruleExpected: 'İki Yana Yaslı (Justified)',
        actualValue: 'İki Yana Yaslı (Justified)',
        fixInstructions: 'Değişiklik gerekmiyor.',
      });
    } else {
      issues.push({
        id: 'body_alignment_error',
        category: 'typography',
        severity: 'warning',
        title: 'Metin Hizalama Uyuşmazlığı',
        description:
          'Kılavuza göre ana metin iki yana yaslı olmalıdır; belgenizde sola/farklı hizalı paragraflar tespit edildi.',
        ruleExpected: 'İki Yana Yaslı (Justified)',
        actualValue: alignment,
        fixInstructions: "Word'de: Tüm metni seçip Ctrl + D kısayolu ile iki yana yaslayın.",
      });
    }
  }

  // Footnotes Rules (Dipnotlar)
  const footnoteSizePt = typography?.footnotes?.size_pt?.exact;
  const footnoteLineSpacing = typography?.footnotes?.line_spacing_value?.exact;
  const detectedFootnotes = fileInfo.footnotes;
  const fnCount = detectedFootnotes?.count ?? 0;

  if (footnoteSizePt !== null && footnoteSizePt !== undefined) {
    if (fnCount === 0) {
      issues.push({
        id: 'footnote_none_info',
        category: 'typography',
        severity: 'info',
        title: 'Dipnot Tespit Edilmedi (Bilgi)',
        description: `Belgede dipnot tespit edilmedi. Dipnot kullanılması durumunda kılavuz standardı olan ${footnoteSizePt} pt punto${footnoteLineSpacing ? ` ve ${footnoteLineSpacing} satır aralığı` : ''} geçerlidir.`,
        ruleExpected: `${footnoteSizePt} pt, ${footnoteLineSpacing || 1.0} Satır Aralığı`,
        actualValue: 'Belgede Dipnot Yok',
        fixInstructions: 'Dipnot kullanmıyorsanız değişiklik gerekmiyor.',
      });
    } else {
      const actualFnSize = detectedFootnotes?.fontSizePt ?? footnoteSizePt;
      const actualFnSpacing = detectedFootnotes?.lineSpacing ?? 1.0;
      const isSizeWrong = Math.abs(actualFnSize - footnoteSizePt) > 0.1;
      const isSpacingWrong =
        footnoteLineSpacing != null && Math.abs(actualFnSpacing - footnoteLineSpacing) > 0.08;

      if (isSizeWrong || isSpacingWrong) {
        issues.push({
          id: 'footnote_size_error',
          category: 'typography',
          severity: 'warning',
          title: 'Dipnot Format Uyuşmazlığı',
          description: `Dipnotlar (${fnCount} adet) kılavuza göre ${footnoteSizePt} pt punto${footnoteLineSpacing ? ` ve ${footnoteLineSpacing} satır aralığı` : ''} ile yazılmalıdır. Algılanan: ${actualFnSize} pt, ${actualFnSpacing} satır aralığı.`,
          ruleExpected: `${footnoteSizePt} pt, ${footnoteLineSpacing || 1.0} Satır Aralığı`,
          actualValue: `${actualFnSize} pt, ${actualFnSpacing} Satır Aralığı`,
          location: 'Dipnot Metinleri',
          fixInstructions: `Word'de: 'Stiller' bölmesinden 'Dipnot Metni' stilini düzenleyip puntoyu ${footnoteSizePt} pt${footnoteLineSpacing ? ` ve satır aralığını ${footnoteLineSpacing}` : ''} yapın.`,
        });
      } else {
        issues.push({
          id: 'footnote_size_ok',
          category: 'typography',
          severity: 'success',
          title: 'Dipnot Formatı Uygun',
          description: `Dipnotlar (${fnCount} adet) ${footnoteSizePt} pt punto${footnoteLineSpacing ? ` ve ${footnoteLineSpacing} satır aralığı` : ''} kuralına uygundur.`,
          ruleExpected: `${footnoteSizePt} pt`,
          actualValue: `${actualFnSize} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // Block Quotes (Doğrudan Blok Alıntılar)
  const blockQuoteSizePt = typography?.block_quotes?.size_pt?.exact;
  const blockQuoteLeftIndent = typography?.block_quotes?.left_indent_cm?.exact;
  const detectedBlockQuotes = fileInfo.blockQuotes;
  const bqCount = detectedBlockQuotes?.count ?? 0;

  if (blockQuoteSizePt !== null && blockQuoteSizePt !== undefined) {
    if (bqCount === 0) {
      issues.push({
        id: 'blockquote_none_info',
        category: 'typography',
        severity: 'info',
        title: 'Blok Alıntı Standardı (Manuel Kontrol)',
        description: `Belgede girintili blok alıntı tespit edilmedi. Uzun doğrudan alıntıların (40+ kelime veya 3+ satır) ${blockQuoteSizePt} pt punto${blockQuoteLeftIndent ? ` ve soldan ${blockQuoteLeftIndent} cm girinti` : ''} ile biçimlendirildiğinden emin olun.`,
        ruleExpected: `${blockQuoteSizePt} pt${blockQuoteLeftIndent ? `, ${blockQuoteLeftIndent} cm Girinti` : ''}`,
        actualValue: 'Blok Alıntı Tespit Edilmedi',
        fixInstructions: 'Metinde uzun doğrudan alıntı varsa paragraf girintisini ve puntosunu kılavuza göre ayarlayın.',
      });
    } else {
      const actualBqSize = detectedBlockQuotes?.fontSizePt ?? blockQuoteSizePt;
      const actualBqIndent = detectedBlockQuotes?.leftIndentCm ?? (blockQuoteLeftIndent || 1.0);

      if (
        Math.abs(actualBqSize - blockQuoteSizePt) > 0.1 ||
        (blockQuoteLeftIndent != null && Math.abs(actualBqIndent - blockQuoteLeftIndent) > 0.2)
      ) {
        issues.push({
          id: 'blockquote_format_diff',
          category: 'typography',
          severity: 'warning',
          title: 'Blok Alıntı Format Uyuşmazlığı',
          description: `Uzun doğrudan alıntılar (${bqCount} adet) ${blockQuoteSizePt} pt punto${blockQuoteLeftIndent ? ` ve ${blockQuoteLeftIndent} cm girinti` : ''} ile biçimlendirilmelidir. Algılanan: ${actualBqSize} pt / ${actualBqIndent} cm.`,
          ruleExpected: `${blockQuoteSizePt} pt, ${blockQuoteLeftIndent ? `${blockQuoteLeftIndent} cm Girinti` : 'Blok Format'}`,
          actualValue: `${actualBqSize} pt, ${actualBqIndent} cm`,
          fixInstructions: "Word'de: Alıntı paragrafının soldan girintisini ve puntosunu kılavuza göre ayarlayın.",
        });
      } else {
        issues.push({
          id: 'blockquote_format_ok',
          category: 'typography',
          severity: 'success',
          title: 'Blok Alıntı Formatı Uygun',
          description: `Blok alıntılar (${bqCount} adet) ${blockQuoteSizePt} pt punto ve girinti kurallarına uygundur.`,
          ruleExpected: `${blockQuoteSizePt} pt`,
          actualValue: `${actualBqSize} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  return issues;
}
