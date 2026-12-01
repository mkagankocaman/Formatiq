import { DocumentRules, AuditIssue, DocumentAnalysisState } from '../../types/document';
import { normalizeCaptionPosition } from './ruleNormalizer';

export function checkVisualElements(
  state: DocumentAnalysisState,
  rules: DocumentRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const visual = rules.visual_elements;
  const fileInfo = state.fileInfo;
  const detectedTables = fileInfo.tables;
  const detectedFigures = fileInfo.figures;

  if (!visual) return issues;

  const tableCount = detectedTables?.count ?? 0;
  const figureCount = detectedFigures?.count ?? 0;

  // 1. Table Vertical Borders Check
  const tableVerticalBorders = visual?.tables?.has_vertical_borders?.exact;
  if (tableCount > 0 && tableVerticalBorders !== null && tableVerticalBorders !== undefined) {
    if (tableVerticalBorders === false) {
      if (detectedTables?.hasVerticalBorders) {
        issues.push({
          id: 'table_vertical_borders_error',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablolarda İstenmeyen Dikey Çizgiler Var',
          description: 'Belirlenen kurala göre tablolarda dikey kenarlık (sütun çizgileri) kullanılmamalıdır.',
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
          description: 'Tablolarda dikey çizgi bulunmamaktadır, kurala uygundur.',
          ruleExpected: 'Dikey Çizgisiz',
          actualValue: 'Dikey Çizgisiz',
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    } else if (tableVerticalBorders === true) {
      if (!detectedTables?.hasVerticalBorders) {
        issues.push({
          id: 'table_vertical_borders_missing_warn',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablolarda Dikey Çizgi Eksik',
          description: 'Belirlenen kural tablolarda tüm kenarlıkların (dikey çizgiler dahil) bulunmasını şart koşmaktadır.',
          ruleExpected: 'Tüm Kenarlıklar / Dikey Çizgili',
          actualValue: 'Dikey Çizgiler Eksik',
          fixInstructions:
            "Word'de: Tablo Tasarımı sekmesinden 'Tüm Kenarlıklar' seçeneğini uygulayın."
        });
      } else {
        issues.push({
          id: 'table_vertical_borders_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo Kenarlıkları Uygun (Dikey Çizgili)',
          description: 'Tablolarda dikey kenarlıklar mevcuttur.',
          ruleExpected: 'Dikey Çizgili',
          actualValue: 'Dikey Çizgili',
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  // 2. Table Font Size Check
  const tblSizeRule = visual?.tables?.font_size_pt;
  const expectedTableSize = tblSizeRule?.exact;

  if (tableCount > 0 && expectedTableSize !== null && expectedTableSize !== undefined) {
    const actualTblSize = detectedTables?.fontSizePt;
    if (actualTblSize && Math.abs(actualTblSize - expectedTableSize) > 0.1) {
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
    } else if (actualTblSize) {
      issues.push({
        id: 'table_font_size_ok',
        category: 'visuals',
        severity: 'success',
        title: 'Tablo İçi Yazı Boyutu Uygun',
        description: `Tablo içi metin boyutu (${actualTblSize} pt) kuraldaki ${expectedTableSize} pt standardına uygundur.`,
        ruleExpected: `${expectedTableSize} pt`,
        actualValue: `${actualTblSize} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 3a. Table Caption Font Size Check (Tablo Başlık Puntosu - Bağımsız)
  const expectedTableCaptionSize = visual?.tables?.caption_font_size_pt?.exact;
  const detectedTableCaptionSize = detectedTables?.captionFontSizePt;

  if (tableCount > 0 && expectedTableCaptionSize !== null && expectedTableCaptionSize !== undefined) {
    if (
      detectedTableCaptionSize !== undefined &&
      Math.abs(detectedTableCaptionSize - expectedTableCaptionSize) > 0.1
    ) {
      issues.push({
        id: 'table_caption_font_size_diff',
        category: 'visuals',
        severity: 'warning',
        title: 'Tablo Başlık Yazı Boyutu Uyuşmazlığı',
        description: `Tablo başlıkları ${expectedTableCaptionSize} pt olmalıdır. Algılanan: ${detectedTableCaptionSize} pt.`,
        ruleExpected: `${expectedTableCaptionSize} pt`,
        actualValue: `${detectedTableCaptionSize} pt`,
        location: 'Tablo Başlıkları',
        fixInstructions: `Tablo başlıklarının puntosunu ${expectedTableCaptionSize} pt yapın.`
      });
    } else if (detectedTableCaptionSize !== undefined) {
      issues.push({
        id: 'table_caption_font_size_ok',
        category: 'visuals',
        severity: 'success',
        title: 'Tablo Başlık Puntosu Uygun',
        description: `Tablo başlık puntosu (${detectedTableCaptionSize} pt) kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`,
        ruleExpected: `${expectedTableCaptionSize} pt`,
        actualValue: `${detectedTableCaptionSize} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 3b. Figure Caption Font Size Check (Şekil Başlık Puntosu - Bağımsız)
  const expectedFigureCaptionSize = visual?.figures?.caption_font_size_pt?.exact;
  const detectedFigureCaptionSize = detectedFigures?.captionFontSizePt;

  if (figureCount > 0 && expectedFigureCaptionSize !== null && expectedFigureCaptionSize !== undefined) {
    if (
      detectedFigureCaptionSize !== undefined &&
      Math.abs(detectedFigureCaptionSize - expectedFigureCaptionSize) > 0.1
    ) {
      issues.push({
        id: 'figure_caption_font_size_diff',
        category: 'visuals',
        severity: 'warning',
        title: 'Şekil Başlık Yazı Boyutu Uyuşmazlığı',
        description: `Şekil başlıkları ${expectedFigureCaptionSize} pt olmalıdır. Algılanan: ${detectedFigureCaptionSize} pt.`,
        ruleExpected: `${expectedFigureCaptionSize} pt`,
        actualValue: `${detectedFigureCaptionSize} pt`,
        location: 'Şekil Başlıkları',
        fixInstructions: `Şekil başlıklarının puntosunu ${expectedFigureCaptionSize} pt yapın.`
      });
    } else if (detectedFigureCaptionSize !== undefined) {
      issues.push({
        id: 'figure_caption_font_size_ok',
        category: 'visuals',
        severity: 'success',
        title: 'Şekil Başlık Puntosu Uygun',
        description: `Şekil başlık puntosu (${detectedFigureCaptionSize} pt) kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`,
        ruleExpected: `${expectedFigureCaptionSize} pt`,
        actualValue: `${detectedFigureCaptionSize} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 4. Table Caption Position Check
  const tableCaptionPosAllowed = (visual?.tables?.caption_position?.allowed || [])
    .map((p) => normalizeCaptionPosition(p))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (tableCount > 0 && tableCaptionPosAllowed.length > 0) {
    const detectedTblCaption = detectedTables?.captionPosition;
    const expectedLabel = tableCaptionPosAllowed.includes('above')
      ? 'Tablonun Üstünde'
      : 'Tablonun Altında';

    if (detectedTblCaption && detectedTblCaption !== 'none') {
      const isOk = tableCaptionPosAllowed.includes(detectedTblCaption);
      if (isOk) {
        issues.push({
          id: 'table_caption_pos_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo Başlık Konumu Uygun',
          description: `Tablo başlıkları (${tableCount} adet) ${expectedLabel} yer almaktadır.`,
          ruleExpected: expectedLabel,
          actualValue: expectedLabel,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      } else {
        issues.push({
          id: 'table_caption_pos_error',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablo Başlık Konumu Uyuşmazlığı',
          description: `Tablo başlığı ${expectedLabel} olmalıdır. Algılanan: Tablonun ${
            detectedTblCaption === 'below' ? 'Altında' : 'Üstünde'
          }.`,
          ruleExpected: expectedLabel,
          actualValue: detectedTblCaption === 'below' ? 'Tablonun Altında' : 'Tablonun Üstünde',
          fixInstructions: `Word'de tablo başlığını tablonun ${
            tableCaptionPosAllowed.includes('above') ? 'üstüne' : 'altına'
          } taşıyın.`
        });
      }
    }
  }

  // 5. Figure Caption Position Check
  const figCaptionPosAllowed = (visual?.figures?.caption_position?.allowed || [])
    .map((p) => normalizeCaptionPosition(p))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (figureCount > 0 && figCaptionPosAllowed.length > 0) {
    const detectedFigCaption = detectedFigures?.captionPosition;
    const expectedLabel = figCaptionPosAllowed.includes('below')
      ? 'Şeklin Altında'
      : 'Şeklin Üstünde';

    if (detectedFigCaption && detectedFigCaption !== 'none') {
      const isOk = figCaptionPosAllowed.includes(detectedFigCaption);
      if (isOk) {
        issues.push({
          id: 'fig_caption_pos_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Şekil / Görsel Başlık Konumu Uygun',
          description: `Şekil başlıkları (${figureCount} adet) ${expectedLabel} yer almaktadır.`,
          ruleExpected: expectedLabel,
          actualValue: expectedLabel,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      } else {
        issues.push({
          id: 'fig_caption_pos_error',
          category: 'visuals',
          severity: 'warning',
          title: 'Şekil Başlık Konumu Uyuşmazlığı',
          description: `Şekil başlığı ${expectedLabel} olmalıdır. Algılanan: Şeklin ${
            detectedFigCaption === 'above' ? 'Üstünde' : 'Altında'
          }.`,
          ruleExpected: expectedLabel,
          actualValue: detectedFigCaption === 'above' ? 'Şeklin Üstünde' : 'Şeklin Altında',
          fixInstructions: `Word'de görsel/şekil başlığını şeklin ${
            figCaptionPosAllowed.includes('below') ? 'altına' : 'üstüne'
          } taşıyın.`
        });
      }
    }
  }

  return issues;
}
