import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';
import { normalizeCaptionPosition } from './ruleNormalizer';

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
          "Word'de: Tabloyu seçin > Tablo Tasarımı sekmesi > Kenarlıklar > 'İç Dikey Kenarlık' seçeneğini kaldırın.",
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
        fixInstructions: 'Değişiklik gerekmiyor.',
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
          fixInstructions: `Word'de: Tablo içeriğini seçip yazı boyutunu ${expectedTableSize} pt olarak ayarlayın.`,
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
          fixInstructions: 'Değişiklik gerekmiyor.',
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
          fixInstructions: `Word'de tablo içi yazı boyutunu ${expRange} aralığında ayarlayın.`,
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
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // Table Caption Position Check (Normalized: "above" / "top_center" -> "above")
  const tableCaptionPosAllowed = (visual?.tables?.caption_position?.allowed || [])
    .map((p) => normalizeCaptionPosition(p))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (tableCaptionPosAllowed.length > 0 && tableCount > 0) {
    const actualPos = detectedTables?.captionPosition;
    const expectedLabel = tableCaptionPosAllowed.includes('above')
      ? 'Tablo Üstünde'
      : 'Tablo Altında';

    if (!actualPos || actualPos === 'none') {
      issues.push({
        id: 'table_caption_pos_unverified',
        category: 'visuals',
        severity: 'info',
        title: 'Tablo Başlığı Konumu (Manuel Kontrol)',
        description: `Belgede ${tableCount} adet tablo bulundu ancak standart 'Tablo X:' başlık satırı komşuluğu otomatik doğrulanamadı. Kılavuza göre tablo başlıkları ${expectedLabel.toLowerCase()} yer almalıdır.`,
        ruleExpected: expectedLabel,
        actualValue: 'Otomatik Doğrulanamadı – Manuel Kontrol Edin',
        fixInstructions: `Word'de: Tablo başlıklarının ${expectedLabel.toLowerCase()} yer aldığından emin olun.`,
      });
    } else {
      const normalizedActual = normalizeCaptionPosition(actualPos);
      const isAllowed = normalizedActual && tableCaptionPosAllowed.includes(normalizedActual);
      if (!isAllowed) {
        issues.push({
          id: 'table_caption_pos_error',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablo Başlığı Konumu Uyuşmazlığı',
          description: `Kılavuza göre tablo başlıkları ${expectedLabel.toLowerCase()} yer almalıdır.`,
          ruleExpected: expectedLabel,
          actualValue: normalizedActual === 'above' ? 'Tablo Üstünde' : 'Tablo Altında',
          fixInstructions: `Word'de: Tablo başlığını ${expectedLabel.toLowerCase()} taşıyın.`,
        });
      } else {
        issues.push({
          id: 'table_caption_pos_ok',
          category: 'visuals',
          severity: 'success',
          title: `Tablo Başlığı Konumu Doğru (${expectedLabel})`,
          description: `Tablo başlıkları kılavuza uygun olarak ${expectedLabel.toLowerCase()} yer almaktadır.`,
          ruleExpected: expectedLabel,
          actualValue: expectedLabel,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // Figure Caption Position Check (Normalized: "below" / "top_center")
  const detectedFigures = fileInfo.figures;
  const figureCount = detectedFigures?.count ?? 0;
  const figureCaptionPosAllowed = (visual?.figures?.caption_position?.allowed || [])
    .map((p) => normalizeCaptionPosition(p))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (figureCaptionPosAllowed.length > 0 && figureCount > 0) {
    const actualFigPos = detectedFigures?.captionPosition;
    const expectedFigLabel = figureCaptionPosAllowed.includes('below')
      ? 'Şekil Altında'
      : 'Şekil Üstünde';

    if (!actualFigPos || actualFigPos === 'none') {
      issues.push({
        id: 'figure_caption_pos_unverified',
        category: 'visuals',
        severity: 'info',
        title: 'Şekil Başlığı Konumu (Manuel Kontrol)',
        description: `Belgede ${figureCount} adet şekil/çizim bulundu ancak standart 'Şekil X:' başlık satırı komşuluğu otomatik doğrulanamadı. Kılavuza göre şekil başlıkları ${expectedFigLabel.toLowerCase()} yer almalıdır.`,
        ruleExpected: expectedFigLabel,
        actualValue: 'Otomatik Doğrulanamadı – Manuel Kontrol Edin',
        fixInstructions: `Word'de: Şekil başlıklarının ${expectedFigLabel.toLowerCase()} yer aldığından emin olun.`,
      });
    } else {
      const normalizedActualFig = normalizeCaptionPosition(actualFigPos);
      const isFigAllowed =
        normalizedActualFig && figureCaptionPosAllowed.includes(normalizedActualFig);
      if (!isFigAllowed) {
        issues.push({
          id: 'figure_caption_pos_error',
          category: 'visuals',
          severity: 'warning',
          title: 'Şekil Başlığı Konumu Uyuşmazlığı',
          description: `Kılavuza göre şekil ve grafik başlıkları ${expectedFigLabel.toLowerCase()} yer almalıdır.`,
          ruleExpected: expectedFigLabel,
          actualValue: normalizedActualFig === 'below' ? 'Şekil Altında' : 'Şekil Üstünde',
          fixInstructions: `Word'de: Şekil başlığını ${expectedFigLabel.toLowerCase()} taşıyın.`,
        });
      } else {
        issues.push({
          id: 'figure_caption_pos_ok',
          category: 'visuals',
          severity: 'success',
          title: `Şekil Başlığı Konumu Doğru (${expectedFigLabel})`,
          description: `Şekil ve grafik başlıkları kılavuza uygun olarak ${expectedFigLabel.toLowerCase()} yer almaktadır.`,
          ruleExpected: expectedFigLabel,
          actualValue: expectedFigLabel,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  return issues;
}
