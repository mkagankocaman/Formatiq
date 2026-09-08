import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkVisualElements(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const meta = rules.institute_metadata;
  const visual = rules.visual_elements;
  const fileInfo = state.fileInfo;
  const detectedTables = fileInfo.tables;

  const tableCount = detectedTables?.count ?? 0;
  const tableVerticalBorders = visual?.tables?.has_vertical_borders?.exact;

  if (tableVerticalBorders === false && tableCount > 0) {
    if (detectedTables?.hasVerticalBorders) {
      issues.push({
        id: 'table_vertical_borders_error',
        category: 'visuals',
        severity: 'warning',
        title: 'Tablolarda İstenmeyen Dikey Çizgiler Tespit Edildi',
        description: `${meta.university} kılavuzuna göre tablolarda dikey kenarlık (sütun çizgileri) kullanılmamalıdır (APA formatı).`,
        ruleExpected: 'Dikey Çizgisiz (No Vertical Borders)',
        actualValue: 'Dikey Çizgiler Var',
        fixInstructions:
          "Word'de: Tabloyu seçin > Tablo Tasarımı sekmesi > Kenarlıklar > 'İç Dikey Kenarlık' seçeneğini kaldırın."
      });
    } else {
      issues.push({
        id: 'table_vertical_borders_ok',
        category: 'visuals',
        severity: 'success',
        title: 'Tablo Çizgi Formatı Uygun (Dikey Çizgisiz)',
        description:
          'Tablolar dikey çizgisiz, yalnızca yatay üst/başlık/alt çizgileriyle APA formatına uygun tasarlanmıştır.',
        ruleExpected: 'Dikey Çizgisiz',
        actualValue: 'Dikey Çizgisiz',
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Table Font Size Check
  const tblSizeRule = visual?.tables?.font_size_pt;
  const expectedTableSize = tblSizeRule?.exact;
  const minTableSize = tblSizeRule?.min;
  const maxTableSize = tblSizeRule?.max;

  if (tableCount > 0) {
    const actualTblSize = detectedTables?.fontSizePt;

    if (expectedTableSize !== null && expectedTableSize !== undefined && actualTblSize) {
      if (Math.abs(actualTblSize - expectedTableSize) > 0.1) {
        issues.push({
          id: 'table_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablo İçi Yazı Boyutu (Punto) Uyuşmazlığı',
          description: `Tablo içi metinler ${expectedTableSize} pt olmalıdır. Algılanan: ${actualTblSize} pt.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: `${actualTblSize} pt`,
          location: 'Tablo Hücreleri',
          fixInstructions: `Word'de: Tablo içeriğini seçip yazı boyutunu ${expectedTableSize} pt olarak ayarlayın.`
        });
      } else {
        issues.push({
          id: 'table_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo İçi Yazı Boyutu Uygun',
          description: `Tablo içi metin boyutu (${actualTblSize} pt) kılavuzdaki ${expectedTableSize} pt kuralına uygundur.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: `${actualTblSize} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    } else if ((minTableSize != null || maxTableSize != null) && actualTblSize) {
      const isMinViolated = minTableSize != null && actualTblSize < minTableSize - 0.1;
      const isMaxViolated = maxTableSize != null && actualTblSize > maxTableSize + 0.1;
      const expRange =
        minTableSize != null && maxTableSize != null
          ? `${minTableSize} - ${maxTableSize} pt`
          : minTableSize != null
          ? `En az ${minTableSize} pt`
          : `En fazla ${maxTableSize} pt`;

      if (isMinViolated || isMaxViolated) {
        issues.push({
          id: 'table_font_size_range_error',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablo İçi Yazı Boyutu Aralık Dışı',
          description: `Tablo içi yazı boyutu ${expRange} aralığında olmalıdır. Algılanan: ${actualTblSize} pt.`,
          ruleExpected: expRange,
          actualValue: `${actualTblSize} pt`,
          location: 'Tablo Hücreleri',
          fixInstructions: `Word'de tablo içi yazı boyutunu ${expRange} aralığında ayarlayın.`
        });
      } else {
        issues.push({
          id: 'table_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo İçi Yazı Boyutu Uygun',
          description: `Tablo içi metin boyutu (${actualTblSize} pt) izin verilen ${expRange} aralığına uygundur.`,
          ruleExpected: expRange,
          actualValue: `${actualTblSize} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  const tableCaptionPos = visual?.tables?.caption_position?.allowed;
  if (tableCaptionPos && tableCount > 0) {
    const actualPos = detectedTables?.captionPosition || 'above';
    const isAllowed = tableCaptionPos.includes(actualPos);
    if (!isAllowed) {
      issues.push({
        id: 'table_caption_pos_error',
        category: 'visuals',
        severity: 'warning',
        title: 'Tablo Başlığı Konumu Uyuşmazlığı',
        description: `Kılavuza göre tablo başlıkları tablonun ${tableCaptionPos.includes('above') ? 'üstünde' : 'altında'} yer almalıdır.`,
        ruleExpected: `Tablo ${tableCaptionPos.includes('above') ? 'Üstünde' : 'Altında'}`,
        actualValue: `Tablo ${actualPos === 'above' ? 'Üstünde' : 'Altında'}`,
        fixInstructions: "Word'de: Tablo başlığını tablonun üstüne taşıyın."
      });
    } else {
      issues.push({
        id: 'table_caption_pos_ok',
        category: 'visuals',
        severity: 'success',
        title: 'Tablo Başlığı Konumu Doğru (Üstte)',
        description:
          'Tablo başlıkları kılavuza uygun olarak tablonun üstünde yer almaktadır.',
        ruleExpected: 'Tablo Üstünde (Above Table)',
        actualValue: 'Tablo Üstünde',
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  const detectedFigures = fileInfo.figures;
  const figureCount = detectedFigures?.count ?? 0;
  const figureCaptionPos = visual?.figures?.caption_position?.allowed;
  if (figureCaptionPos && figureCount > 0) {
    const actualFigPos = detectedFigures?.captionPosition || 'below';
    const isFigAllowed = figureCaptionPos.includes(actualFigPos);
    if (!isFigAllowed) {
      issues.push({
        id: 'figure_caption_pos_error',
        category: 'visuals',
        severity: 'warning',
        title: 'Şekil Başlığı Konumu Uyuşmazlığı',
        description: `Kılavuza göre şekil ve grafik başlıkları şeklin ${figureCaptionPos.includes('below') ? 'altında' : 'üstünde'} yer almalıdır.`,
        ruleExpected: `Şekil ${figureCaptionPos.includes('below') ? 'Altında' : 'Üstünde'}`,
        actualValue: `Şekil ${actualFigPos === 'below' ? 'Altında' : 'Üstünde'}`,
        fixInstructions: "Word'de: Şekil başlığını şeklin altına taşıyın."
      });
    } else {
      issues.push({
        id: 'figure_caption_pos_ok',
        category: 'visuals',
        severity: 'success',
        title: 'Şekil Başlığı Konumu Doğru (Altta)',
        description:
          'Şekil ve grafik başlıkları kılavuza uygun olarak şeklin altında yer almaktadır.',
        ruleExpected: 'Şekil Altında (Below Figure)',
        actualValue: 'Şekil Altında',
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
