import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  ValueCountItem,
} from '../../types/document';
import { normalizeCaptionPosition } from './ruleNormalizer';
import {
  buildCountedValueItems,
  formatCountedValues,
  resolveProportionalSeverity,
} from './distributionFormatter';

function sumCounts<T extends string | number>(items: ValueCountItem<T>[]): number {
  return items.reduce((acc, it) => acc + it.count, 0);
}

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

  // 1. Table Vertical Borders Check (per-table counts + proportional severity)
  const tableVerticalBorders = visual?.tables?.has_vertical_borders?.exact;
  if (tableCount > 0 && tableVerticalBorders !== null && tableVerticalBorders !== undefined) {
    const withCount =
      detectedTables?.withVerticalBordersCount ??
      (detectedTables?.hasVerticalBorders ? tableCount : 0);
    const withoutCount =
      detectedTables?.withoutVerticalBordersCount ?? Math.max(0, tableCount - withCount);

    const borderItems: ValueCountItem<string>[] = [];
    if (withoutCount > 0) borderItems.push({ value: 'Dikey Çizgisiz', count: withoutCount });
    if (withCount > 0) borderItems.push({ value: 'Dikey Çizgili', count: withCount });
    borderItems.sort((a, b) => b.count - a.count);
    const actualBorderSummary = formatCountedValues(borderItems, (v) => v, 'tablo');

    if (tableVerticalBorders === false) {
      const actualItems = buildCountedValueItems(borderItems, (v) => v, 'tablo', {
        isMatch: (v) => v === 'Dikey Çizgisiz',
      });
      if (withCount > 0) {
        issues.push({
          id: 'table_vertical_borders_error',
          category: 'visuals',
          severity: resolveProportionalSeverity(tableCount, withCount, 'warning'),
          title: 'Tablolarda İstenmeyen Dikey Çizgiler Var',
          description: `${tableCount} tablodan ${withCount} tanesinde dikey kenarlık tespit edildi. Belirlenen kurala göre tablolarda dikey çizgi kullanılmamalıdır.`,
          ruleExpected: 'Dikey Çizgisiz (No Vertical Borders)',
          actualValue: actualBorderSummary || 'Dikey Çizgiler Var',
          actualItems,
          fixInstructions:
            "Word'de: Tabloyu seçin > Tablo Tasarımı sekmesi > Kenarlıklar > 'İç Dikey Kenarlık' seçeneğini kaldırın.",
        });
      } else {
        issues.push({
          id: 'table_vertical_borders_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo Çizgi Formatı Uygun (Dikey Çizgisiz)',
          description: `Tablolarda (${tableCount} adet) dikey çizgi bulunmamaktadır, kurala uygundur.`,
          ruleExpected: 'Dikey Çizgisiz',
          actualValue: actualBorderSummary || 'Dikey Çizgisiz',
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    } else if (tableVerticalBorders === true) {
      const actualItems = buildCountedValueItems(borderItems, (v) => v, 'tablo', {
        isMatch: (v) => v === 'Dikey Çizgili',
      });
      if (withoutCount > 0) {
        issues.push({
          id: 'table_vertical_borders_missing_warn',
          category: 'visuals',
          severity: resolveProportionalSeverity(tableCount, withoutCount, 'warning'),
          title: 'Tablolarda Dikey Çizgi Eksik',
          description: `${tableCount} tablodan ${withoutCount} tanesinde dikey kenarlık eksik. Belirlenen kural tüm tablolarda dikey çizgilerin bulunmasını şart koşmaktadır.`,
          ruleExpected: 'Tüm Kenarlıklar / Dikey Çizgili',
          actualValue: actualBorderSummary || 'Dikey Çizgiler Eksik',
          actualItems,
          fixInstructions:
            "Word'de: Tablo Tasarımı sekmesinden 'Tüm Kenarlıklar' seçeneğini uygulayın.",
        });
      } else {
        issues.push({
          id: 'table_vertical_borders_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo Kenarlıkları Uygun (Dikey Çizgili)',
          description: `Tablolarda (${tableCount} adet) dikey kenarlıklar mevcuttur.`,
          ruleExpected: 'Dikey Çizgili',
          actualValue: actualBorderSummary || 'Dikey Çizgili',
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // 2. Table Font Size Check (inspect full fontSizeDistribution for outlier tables)
  const tblSizeRule = visual?.tables?.font_size_pt;
  const expectedTableSize = tblSizeRule?.exact;

  if (tableCount > 0 && expectedTableSize !== null && expectedTableSize !== undefined) {
    const tblSizeDist = detectedTables?.fontSizeDistribution;
    const actualTblSize = detectedTables?.fontSizePt;

    if (tblSizeDist && tblSizeDist.length > 0) {
      const totalItems = sumCounts(tblSizeDist);
      const isMatch = (v: number) => Math.abs(v - expectedTableSize) <= 0.1;
      const violating = tblSizeDist.filter((it) => !isMatch(it.value));
      const violatingCount = sumCounts(violating);
      const actualSummary = formatCountedValues(tblSizeDist, (v) => `${v} pt`, 'adet');
      const actualItems = buildCountedValueItems(tblSizeDist, (v) => `${v} pt`, 'tablo', {
        isMatch,
      });

      if (violatingCount > 0) {
        issues.push({
          id: 'table_font_size_diff',
          category: 'visuals',
          severity: resolveProportionalSeverity(totalItems, violatingCount, 'warning'),
          title: 'Tablo İçi Yazı Boyutu (Punto) Uyuşmazlığı',
          description:
            actualItems.length > 1
              ? `${totalItems} tablodan ${violatingCount} tanesinde yazı boyutu ${expectedTableSize} pt kuralına uymuyor.`
              : `Tablo içi metinler ${expectedTableSize} pt olmalıdır. Algılanan: ${actualSummary}.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: actualSummary,
          actualItems,
          location: 'Tablo Hücreleri',
          fixInstructions: `Word'de: Tablo içeriğini seçip yazı boyutunu ${expectedTableSize} pt olarak ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'table_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo İçi Yazı Boyutu Uygun',
          description:
            actualItems.length > 1
              ? `Tablo içi metin boyutu kuraldaki ${expectedTableSize} pt standardına uygundur.`
              : `Tablo içi metin boyutu (${actualSummary}) kuraldaki ${expectedTableSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: actualSummary,
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    } else if (actualTblSize !== undefined) {
      const isMatch = (v: number) => Math.abs(v - expectedTableSize) <= 0.1;
      const actualItems = buildCountedValueItems(
        [{ value: actualTblSize, count: tableCount }],
        (v) => `${v} pt`,
        'tablo',
        { isMatch }
      );
      if (!isMatch(actualTblSize)) {
        issues.push({
          id: 'table_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablo İçi Yazı Boyutu (Punto) Uyuşmazlığı',
          description: `Tablo içi metinler ${expectedTableSize} pt olmalıdır. Algılanan: ${actualTblSize} pt.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: `${actualTblSize} pt`,
          actualItems,
          location: 'Tablo Hücreleri',
          fixInstructions: `Word'de: Tablo içeriğini seçip yazı boyutunu ${expectedTableSize} pt olarak ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'table_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo İçi Yazı Boyutu Uygun',
          description: `Tablo içi metin boyutu (${actualTblSize} pt) kuraldaki ${expectedTableSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: `${actualTblSize} pt`,
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // 3a. Table Caption Font Size Check (Tablo Başlık Puntosu - dağılım bazlı)
  const expectedTableCaptionSize = visual?.tables?.caption_font_size_pt?.exact;
  const detectedTableCaptionSize = detectedTables?.captionFontSizePt;

  if (
    tableCount > 0 &&
    expectedTableCaptionSize !== null &&
    expectedTableCaptionSize !== undefined
  ) {
    const tblCapSizeDist = detectedTables?.captionSizeDistribution;
    if (tblCapSizeDist && tblCapSizeDist.length > 0) {
      const totalItems = sumCounts(tblCapSizeDist);
      const isMatch = (v: number) => Math.abs(v - expectedTableCaptionSize) <= 0.1;
      const violating = tblCapSizeDist.filter((it) => !isMatch(it.value));
      const violatingCount = sumCounts(violating);
      const actualSummary = formatCountedValues(tblCapSizeDist, (v) => `${v} pt`, 'adet');
      const actualItems = buildCountedValueItems(tblCapSizeDist, (v) => `${v} pt`, 'adet', {
        isMatch,
      });

      if (violatingCount > 0) {
        issues.push({
          id: 'table_caption_font_size_diff',
          category: 'visuals',
          severity: resolveProportionalSeverity(totalItems, violatingCount, 'warning'),
          title: 'Tablo Başlık Yazı Boyutu Uyuşmazlığı',
          description:
            actualItems.length > 1
              ? `${totalItems} tablo başlığından ${violatingCount} tanesi ${expectedTableCaptionSize} pt kuralına uymuyor.`
              : `Tablo başlıkları ${expectedTableCaptionSize} pt olmalıdır. Algılanan: ${actualSummary}.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          location: 'Tablo Başlıkları',
          fixInstructions: `Tablo başlıklarının puntosunu ${expectedTableCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'table_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo Başlık Puntosu Uygun',
          description:
            actualItems.length > 1
              ? `Tablo başlık puntosu kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`
              : `Tablo başlık puntosu (${actualSummary}) kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    } else if (detectedTableCaptionSize !== undefined) {
      const isMatch = (v: number) => Math.abs(v - expectedTableCaptionSize) <= 0.1;
      const actualItems = buildCountedValueItems(
        [{ value: detectedTableCaptionSize, count: 1 }],
        (v) => `${v} pt`,
        'adet',
        { isMatch }
      );
      if (!isMatch(detectedTableCaptionSize)) {
        issues.push({
          id: 'table_caption_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: 'Tablo Başlık Yazı Boyutu Uyuşmazlığı',
          description: `Tablo başlıkları ${expectedTableCaptionSize} pt olmalıdır. Algılanan: ${detectedTableCaptionSize} pt.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: `${detectedTableCaptionSize} pt`,
          actualItems,
          location: 'Tablo Başlıkları',
          fixInstructions: `Tablo başlıklarının puntosunu ${expectedTableCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'table_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Tablo Başlık Puntosu Uygun',
          description: `Tablo başlık puntosu (${detectedTableCaptionSize} pt) kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: `${detectedTableCaptionSize} pt`,
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // 3b. Figure Caption Font Size Check (Şekil Başlık Puntosu - dağılım bazlı)
  const expectedFigureCaptionSize = visual?.figures?.caption_font_size_pt?.exact;
  const detectedFigureCaptionSize = detectedFigures?.captionFontSizePt;

  if (
    figureCount > 0 &&
    expectedFigureCaptionSize !== null &&
    expectedFigureCaptionSize !== undefined
  ) {
    const figCapSizeDist = detectedFigures?.captionSizeDistribution;
    if (figCapSizeDist && figCapSizeDist.length > 0) {
      const totalItems = sumCounts(figCapSizeDist);
      const isMatch = (v: number) => Math.abs(v - expectedFigureCaptionSize) <= 0.1;
      const violating = figCapSizeDist.filter((it) => !isMatch(it.value));
      const violatingCount = sumCounts(violating);
      const actualSummary = formatCountedValues(figCapSizeDist, (v) => `${v} pt`, 'adet');
      const actualItems = buildCountedValueItems(figCapSizeDist, (v) => `${v} pt`, 'adet', {
        isMatch,
      });

      if (violatingCount > 0) {
        issues.push({
          id: 'figure_caption_font_size_diff',
          category: 'visuals',
          severity: resolveProportionalSeverity(totalItems, violatingCount, 'warning'),
          title: 'Şekil Başlık Yazı Boyutu Uyuşmazlığı',
          description:
            actualItems.length > 1
              ? `${totalItems} şekil başlığından ${violatingCount} tanesi ${expectedFigureCaptionSize} pt kuralına uymuyor.`
              : `Şekil başlıkları ${expectedFigureCaptionSize} pt olmalıdır. Algılanan: ${actualSummary}.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          location: 'Şekil Başlıkları',
          fixInstructions: `Şekil başlıklarının puntosunu ${expectedFigureCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'figure_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Şekil Başlık Puntosu Uygun',
          description:
            actualItems.length > 1
              ? `Şekil başlık puntosu kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`
              : `Şekil başlık puntosu (${actualSummary}) kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    } else if (detectedFigureCaptionSize !== undefined) {
      const isMatch = (v: number) => Math.abs(v - expectedFigureCaptionSize) <= 0.1;
      const actualItems = buildCountedValueItems(
        [{ value: detectedFigureCaptionSize, count: 1 }],
        (v) => `${v} pt`,
        'adet',
        { isMatch }
      );
      if (!isMatch(detectedFigureCaptionSize)) {
        issues.push({
          id: 'figure_caption_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: 'Şekil Başlık Yazı Boyutu Uyuşmazlığı',
          description: `Şekil başlıkları ${expectedFigureCaptionSize} pt olmalıdır. Algılanan: ${detectedFigureCaptionSize} pt.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: `${detectedFigureCaptionSize} pt`,
          actualItems,
          location: 'Şekil Başlıkları',
          fixInstructions: `Şekil başlıklarının puntosunu ${expectedFigureCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'figure_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: 'Şekil Başlık Puntosu Uygun',
          description: `Şekil başlık puntosu (${detectedFigureCaptionSize} pt) kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: `${detectedFigureCaptionSize} pt`,
          actualItems,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // 4. Table Caption Presence & Position Check
  const tableCaptionPosAllowed = (visual?.tables?.caption_position?.allowed || [])
    .map((p) => normalizeCaptionPosition(p))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const hasTableCaptionPosRule = tableCaptionPosAllowed.length > 0;
  const hasTableCaptionSizeRule =
    expectedTableCaptionSize !== null && expectedTableCaptionSize !== undefined;
  const detectedTblCaption = detectedTables?.captionPosition;
  const hasNoTableCaptionsAtAll =
    (detectedTables?.captionCount ?? 0) === 0 &&
    detectedTableCaptionSize === undefined &&
    (!detectedTblCaption || detectedTblCaption === 'none');

  if (tableCount > 0 && (hasTableCaptionPosRule || hasTableCaptionSizeRule)) {
    const expectedPosLabel = tableCaptionPosAllowed.includes('above')
      ? 'Tablonun Üstünde'
      : 'Tablonun Altında';

    if (hasNoTableCaptionsAtAll) {
      const expectedParts: string[] = [];
      if (hasTableCaptionPosRule) expectedParts.push(expectedPosLabel);
      if (hasTableCaptionSizeRule) expectedParts.push(`${expectedTableCaptionSize} pt`);

      issues.push({
        id: 'table_caption_missing_warn',
        category: 'visuals',
        severity: 'warning',
        title: 'Tablo Başlığı Tespit Edilemedi',
        description: `Belgede ${tableCount} adet tablo var ancak tablo başlığı ('Tablo 1...') tespit edilemedi.`,
        ruleExpected: expectedParts.join(' · '),
        actualValue: 'Başlık Tespit Edilmedi',
        location: 'Tablo Başlıkları',
        fixInstructions:
          "Word'de her tablo için 'Tablo 1. ...' biçiminde bir tablo başlığı ekleyin.",
      });
    } else if (hasTableCaptionPosRule) {
      const posCounts = detectedTables?.captionPositionCounts;
      if (posCounts) {
        const posItems: ValueCountItem<string>[] = [];
        if (posCounts.above > 0) posItems.push({ value: 'Üstte', count: posCounts.above });
        if (posCounts.below > 0) posItems.push({ value: 'Altta', count: posCounts.below });
        if (posCounts.missing > 0) {
          posItems.push({ value: 'Başlık Eksik', count: posCounts.missing });
        }
        posItems.sort((a, b) => b.count - a.count);

        const totalChecked = posCounts.above + posCounts.below + posCounts.missing;
        const wrongAbove = !tableCaptionPosAllowed.includes('above') ? posCounts.above : 0;
        const wrongBelow = !tableCaptionPosAllowed.includes('below') ? posCounts.below : 0;
        const violatingCount = wrongAbove + wrongBelow + posCounts.missing;
        const actualSummary = formatCountedValues(posItems, (v) => v, 'adet');
        const actualItems = buildCountedValueItems(posItems, (v) => v, 'adet', {
          isMatch: (v) =>
            (v === 'Üstte' && tableCaptionPosAllowed.includes('above')) ||
            (v === 'Altta' && tableCaptionPosAllowed.includes('below')),
        });

        if (violatingCount > 0) {
          issues.push({
            id: 'table_caption_pos_error',
            category: 'visuals',
            severity: resolveProportionalSeverity(
              Math.max(1, totalChecked),
              violatingCount,
              'warning'
            ),
            title: 'Tablo Başlık Konumu Uyuşmazlığı',
            description:
              actualItems.length > 1
                ? `${totalChecked} tablodan ${violatingCount} tanesinde tablo başlığı ${expectedPosLabel} kuralına uymuyor.`
                : `${totalChecked} tablodan ${violatingCount} tanesinde tablo başlığı ${expectedPosLabel} kuralına uymuyor (${actualSummary}).`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary,
            actualItems,
            location: 'Tablo Başlıkları',
            fixInstructions: `Word'de tüm tablo başlıklarını eksiksiz biçimde tablonun ${
              tableCaptionPosAllowed.includes('above') ? 'üstüne' : 'altına'
            } yerleştirin.`,
          });
        } else if (totalChecked > 0) {
          issues.push({
            id: 'table_caption_pos_ok',
            category: 'visuals',
            severity: 'success',
            title: 'Tablo Başlık Konumu Uygun',
            description: `Tablo başlıkları (${totalChecked} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary || expectedPosLabel,
            actualItems,
            fixInstructions: 'Değişiklik gerekmiyor.',
          });
        }
      } else if (detectedTblCaption && detectedTblCaption !== 'none') {
        const isOk = tableCaptionPosAllowed.includes(detectedTblCaption);
        const label =
          detectedTblCaption === 'below' ? 'Tablonun Altında' : 'Tablonun Üstünde';
        const actualItems = [
          {
            text: isOk ? expectedPosLabel : label,
            matchState: (isOk ? 'match' : 'mismatch') as 'match' | 'mismatch',
          },
        ];
        if (isOk) {
          issues.push({
            id: 'table_caption_pos_ok',
            category: 'visuals',
            severity: 'success',
            title: 'Tablo Başlık Konumu Uygun',
            description: `Tablo başlıkları (${tableCount} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: expectedPosLabel,
            actualItems,
            fixInstructions: 'Değişiklik gerekmiyor.',
          });
        } else {
          issues.push({
            id: 'table_caption_pos_error',
            category: 'visuals',
            severity: 'warning',
            title: 'Tablo Başlık Konumu Uyuşmazlığı',
            description: `Tablo başlığı ${expectedPosLabel} olmalıdır. Algılanan: ${label}.`,
            ruleExpected: expectedPosLabel,
            actualValue: label,
            actualItems,
            fixInstructions: `Word'de tablo başlığını tablonun ${
              tableCaptionPosAllowed.includes('above') ? 'üstüne' : 'altına'
            } taşıyın.`,
          });
        }
      }
    }
  }

  // 5. Figure Caption Presence & Position Check
  const figCaptionPosAllowed = (visual?.figures?.caption_position?.allowed || [])
    .map((p) => normalizeCaptionPosition(p))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const hasFigCaptionPosRule = figCaptionPosAllowed.length > 0;
  const hasFigCaptionSizeRule =
    expectedFigureCaptionSize !== null && expectedFigureCaptionSize !== undefined;
  const detectedFigCaption = detectedFigures?.captionPosition;
  const hasNoFigureCaptionsAtAll =
    (detectedFigures?.captionCount ?? 0) === 0 &&
    detectedFigureCaptionSize === undefined &&
    (!detectedFigCaption || detectedFigCaption === 'none');

  if (figureCount > 0 && (hasFigCaptionPosRule || hasFigCaptionSizeRule)) {
    const expectedPosLabel = figCaptionPosAllowed.includes('below')
      ? 'Şeklin Altında'
      : 'Şeklin Üstünde';

    if (hasNoFigureCaptionsAtAll) {
      const expectedParts: string[] = [];
      if (hasFigCaptionPosRule) expectedParts.push(expectedPosLabel);
      if (hasFigCaptionSizeRule) expectedParts.push(`${expectedFigureCaptionSize} pt`);

      issues.push({
        id: 'figure_caption_missing_warn',
        category: 'visuals',
        severity: 'warning',
        title: 'Şekil Başlığı Tespit Edilemedi',
        description: `Belgede ${figureCount} adet şekil var ancak şekil başlığı ('Şekil 1...') tespit edilemedi.`,
        ruleExpected: expectedParts.join(' · '),
        actualValue: 'Başlık Tespit Edilmedi',
        location: 'Şekil Başlıkları',
        fixInstructions:
          "Word'de her şekil/görsel için 'Şekil 1. ...' biçiminde bir şekil başlığı ekleyin.",
      });
    } else if (hasFigCaptionPosRule) {
      const posCounts = detectedFigures?.captionPositionCounts;
      if (posCounts) {
        const posItems: ValueCountItem<string>[] = [];
        if (posCounts.above > 0) posItems.push({ value: 'Üstte', count: posCounts.above });
        if (posCounts.below > 0) posItems.push({ value: 'Altta', count: posCounts.below });
        if (posCounts.missing > 0) {
          posItems.push({ value: 'Başlık Eksik', count: posCounts.missing });
        }
        posItems.sort((a, b) => b.count - a.count);

        const totalChecked = posCounts.above + posCounts.below + posCounts.missing;
        const wrongAbove = !figCaptionPosAllowed.includes('above') ? posCounts.above : 0;
        const wrongBelow = !figCaptionPosAllowed.includes('below') ? posCounts.below : 0;
        const violatingCount = wrongAbove + wrongBelow + posCounts.missing;
        const actualSummary = formatCountedValues(posItems, (v) => v, 'adet');
        const actualItems = buildCountedValueItems(posItems, (v) => v, 'adet', {
          isMatch: (v) =>
            (v === 'Üstte' && figCaptionPosAllowed.includes('above')) ||
            (v === 'Altta' && figCaptionPosAllowed.includes('below')),
        });

        if (violatingCount > 0) {
          issues.push({
            id: 'fig_caption_pos_error',
            category: 'visuals',
            severity: resolveProportionalSeverity(
              Math.max(1, totalChecked),
              violatingCount,
              'warning'
            ),
            title: 'Şekil Başlık Konumu Uyuşmazlığı',
            description:
              actualItems.length > 1
                ? `${totalChecked} şekilden ${violatingCount} tanesinde şekil başlığı ${expectedPosLabel} kuralına uymuyor.`
                : `${totalChecked} şekilden ${violatingCount} tanesinde şekil başlığı ${expectedPosLabel} kuralına uymuyor (${actualSummary}).`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary,
            actualItems,
            location: 'Şekil Başlıkları',
            fixInstructions: `Word'de tüm şekil başlıklarını eksiksiz biçimde şeklin ${
              figCaptionPosAllowed.includes('below') ? 'altına' : 'üstüne'
            } yerleştirin.`,
          });
        } else if (totalChecked > 0) {
          issues.push({
            id: 'fig_caption_pos_ok',
            category: 'visuals',
            severity: 'success',
            title: 'Şekil / Görsel Başlık Konumu Uygun',
            description: `Şekil başlıkları (${totalChecked} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary || expectedPosLabel,
            actualItems,
            fixInstructions: 'Değişiklik gerekmiyor.',
          });
        }
      } else if (detectedFigCaption && detectedFigCaption !== 'none') {
        const isOk = figCaptionPosAllowed.includes(detectedFigCaption);
        const label =
          detectedFigCaption === 'above' ? 'Şeklin Üstünde' : 'Şeklin Altında';
        const actualItems = [
          {
            text: isOk ? expectedPosLabel : label,
            matchState: (isOk ? 'match' : 'mismatch') as 'match' | 'mismatch',
          },
        ];
        if (isOk) {
          issues.push({
            id: 'fig_caption_pos_ok',
            category: 'visuals',
            severity: 'success',
            title: 'Şekil / Görsel Başlık Konumu Uygun',
            description: `Şekil başlıkları (${figureCount} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: expectedPosLabel,
            actualItems,
            fixInstructions: 'Değişiklik gerekmiyor.',
          });
        } else {
          issues.push({
            id: 'fig_caption_pos_error',
            category: 'visuals',
            severity: 'warning',
            title: 'Şekil Başlık Konumu Uyuşmazlığı',
            description: `Şekil başlığı ${expectedPosLabel} olmalıdır. Algılanan: ${label}.`,
            ruleExpected: expectedPosLabel,
            actualValue: label,
            actualItems,
            fixInstructions: `Word'de görsel/şekil başlığını şeklin ${
              figCaptionPosAllowed.includes('below') ? 'altına' : 'üstüne'
            } taşıyın.`,
          });
        }
      }
    }
  }

  return issues;
}
