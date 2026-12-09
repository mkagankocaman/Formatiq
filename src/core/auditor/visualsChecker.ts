import {
  DocumentRules,
  AuditIssue,
  DocumentAnalysisState,
  ValueCountItem,
} from '../../types/document';
import { normalizeCaptionPosition } from './ruleNormalizer';
import {
  AuditLocale,
  buildCountedValueItems,
  formatCountedValues,
  resolveLocaleUnitLabel,
  resolveProportionalSeverity,
} from './distributionFormatter';

function sumCounts<T extends string | number>(items: ValueCountItem<T>[]): number {
  return items.reduce((acc, it) => acc + it.count, 0);
}

export function checkVisualElements(
  state: DocumentAnalysisState,
  rules: DocumentRules,
  locale: AuditLocale = 'tr'
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const visual = rules.visual_elements;
  const fileInfo = state.fileInfo;
  const detectedTables = fileInfo.tables;
  const detectedFigures = fileInfo.figures;

  if (!visual) return issues;

  const isEn = locale === 'en';
  const itemUnit = resolveLocaleUnitLabel('item', locale);
  const tableUnit = resolveLocaleUnitLabel('table', locale);
  const noChangesText = isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.';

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

    const noVerticalLabel = isEn ? 'No Vertical Borders' : 'Dikey Çizgisiz';
    const withVerticalLabel = isEn ? 'With Vertical Borders' : 'Dikey Çizgili';

    const borderItems: ValueCountItem<string>[] = [];
    if (withoutCount > 0) borderItems.push({ value: noVerticalLabel, count: withoutCount });
    if (withCount > 0) borderItems.push({ value: withVerticalLabel, count: withCount });
    borderItems.sort((a, b) => b.count - a.count);
    const actualBorderSummary = formatCountedValues(borderItems, (v) => v, tableUnit);

    if (tableVerticalBorders === false) {
      const actualItems = buildCountedValueItems(borderItems, (v) => v, tableUnit, {
        isMatch: (v) => v === noVerticalLabel,
      });
      if (withCount > 0) {
        issues.push({
          id: 'table_vertical_borders_error',
          category: 'visuals',
          severity: resolveProportionalSeverity(tableCount, withCount, 'warning'),
          title: isEn
            ? 'Unwanted Vertical Borders in Tables'
            : 'Tablolarda İstenmeyen Dikey Çizgiler Var',
          description: isEn
            ? `Vertical borders were detected in ${withCount} of ${tableCount} tables. According to the rule, tables must not have vertical borders.`
            : `${tableCount} tablodan ${withCount} tanesinde dikey kenarlık tespit edildi. Belirlenen kurala göre tablolarda dikey çizgi kullanılmamalıdır.`,
          ruleExpected: isEn
            ? 'No Vertical Borders'
            : 'Dikey Çizgisiz (No Vertical Borders)',
          actualValue: actualBorderSummary || (isEn ? 'Vertical Borders Present' : 'Dikey Çizgiler Var'),
          actualItems,
          fixInstructions: isEn
            ? "In Word: select the table > Table Design tab > Borders > remove 'Inside Vertical Border' and outer left/right borders."
            : "Word'de: Tabloyu seçin > Tablo Tasarımı sekmesi > Kenarlıklar > 'İç Dikey Kenarlık' seçeneğini kaldırın.",
        });
      } else {
        issues.push({
          id: 'table_vertical_borders_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn
            ? 'Table Borders Compliant (No Vertical Borders)'
            : 'Tablo Çizgi Formatı Uygun (Dikey Çizgisiz)',
          description: isEn
            ? `Tables (${tableCount} ${itemUnit}) have no vertical borders and comply with the rule.`
            : `Tablolarda (${tableCount} adet) dikey çizgi bulunmamaktadır, kurala uygundur.`,
          ruleExpected: noVerticalLabel,
          actualValue: actualBorderSummary || noVerticalLabel,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    } else if (tableVerticalBorders === true) {
      const actualItems = buildCountedValueItems(borderItems, (v) => v, tableUnit, {
        isMatch: (v) => v === withVerticalLabel,
      });
      if (withoutCount > 0) {
        issues.push({
          id: 'table_vertical_borders_missing_warn',
          category: 'visuals',
          severity: resolveProportionalSeverity(tableCount, withoutCount, 'warning'),
          title: isEn
            ? 'Missing Vertical Borders in Tables'
            : 'Tablolarda Dikey Çizgi Eksik',
          description: isEn
            ? `Vertical borders are missing in ${withoutCount} of ${tableCount} tables. The rule requires vertical borders on all tables.`
            : `${tableCount} tablodan ${withoutCount} tanesinde dikey kenarlık eksik. Belirlenen kural tüm tablolarda dikey çizgilerin bulunmasını şart koşmaktadır.`,
          ruleExpected: isEn
            ? 'All Borders / With Vertical Borders'
            : 'Tüm Kenarlıklar / Dikey Çizgili',
          actualValue: actualBorderSummary || (isEn ? 'Missing Vertical Borders' : 'Dikey Çizgiler Eksik'),
          actualItems,
          fixInstructions: isEn
            ? "In Word: go to the Table Design tab and apply 'All Borders'."
            : "Word'de: Tablo Tasarımı sekmesinden 'Tüm Kenarlıklar' seçeneğini uygulayın.",
        });
      } else {
        issues.push({
          id: 'table_vertical_borders_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn
            ? 'Table Borders Compliant (With Vertical Borders)'
            : 'Tablo Kenarlıkları Uygun (Dikey Çizgili)',
          description: isEn
            ? `Vertical borders are present on all tables (${tableCount} ${itemUnit}).`
            : `Tablolarda (${tableCount} adet) dikey kenarlıklar mevcuttur.`,
          ruleExpected: withVerticalLabel,
          actualValue: actualBorderSummary || withVerticalLabel,
          actualItems,
          fixInstructions: noChangesText,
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
      const actualSummary = formatCountedValues(tblSizeDist, (v) => `${v} pt`, itemUnit);
      const actualItems = buildCountedValueItems(tblSizeDist, (v) => `${v} pt`, tableUnit, {
        isMatch,
      });

      if (violatingCount > 0) {
        issues.push({
          id: 'table_font_size_diff',
          category: 'visuals',
          severity: resolveProportionalSeverity(totalItems, violatingCount, 'warning'),
          title: isEn
            ? 'Table Font Size Mismatch'
            : 'Tablo İçi Yazı Boyutu (Punto) Uyuşmazlığı',
          description: isEn
            ? actualItems.length > 1
              ? `${violatingCount} of ${totalItems} tables do not match the ${expectedTableSize} pt font size rule.`
              : `Text inside tables must be ${expectedTableSize} pt. Detected: ${actualSummary}.`
            : actualItems.length > 1
            ? `${totalItems} tablodan ${violatingCount} tanesinde yazı boyutu ${expectedTableSize} pt kuralına uymuyor.`
            : `Tablo içi metinler ${expectedTableSize} pt olmalıdır. Algılanan: ${actualSummary}.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: actualSummary,
          actualItems,
          location: isEn ? 'Table Cells' : 'Tablo Hücreleri',
          fixInstructions: isEn
            ? `In Word: select the table content and set the font size to ${expectedTableSize} pt.`
            : `Word'de: Tablo içeriğini seçip yazı boyutunu ${expectedTableSize} pt olarak ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'table_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Table Font Size Compliant' : 'Tablo İçi Yazı Boyutu Uygun',
          description: isEn
            ? actualItems.length > 1
              ? `Table font size complies with the ${expectedTableSize} pt standard.`
              : `Table font size (${actualSummary}) complies with the ${expectedTableSize} pt standard.`
            : actualItems.length > 1
            ? `Tablo içi metin boyutu kuraldaki ${expectedTableSize} pt standardına uygundur.`
            : `Tablo içi metin boyutu (${actualSummary}) kuraldaki ${expectedTableSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: actualSummary,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    } else if (actualTblSize !== undefined) {
      const isMatch = (v: number) => Math.abs(v - expectedTableSize) <= 0.1;
      const actualItems = buildCountedValueItems(
        [{ value: actualTblSize, count: tableCount }],
        (v) => `${v} pt`,
        tableUnit,
        { isMatch }
      );
      if (!isMatch(actualTblSize)) {
        issues.push({
          id: 'table_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: isEn
            ? 'Table Font Size Mismatch'
            : 'Tablo İçi Yazı Boyutu (Punto) Uyuşmazlığı',
          description: isEn
            ? `Text inside tables must be ${expectedTableSize} pt. Detected: ${actualTblSize} pt.`
            : `Tablo içi metinler ${expectedTableSize} pt olmalıdır. Algılanan: ${actualTblSize} pt.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: `${actualTblSize} pt`,
          actualItems,
          location: isEn ? 'Table Cells' : 'Tablo Hücreleri',
          fixInstructions: isEn
            ? `In Word: select the table content and set the font size to ${expectedTableSize} pt.`
            : `Word'de: Tablo içeriğini seçip yazı boyutunu ${expectedTableSize} pt olarak ayarlayın.`,
        });
      } else {
        issues.push({
          id: 'table_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Table Font Size Compliant' : 'Tablo İçi Yazı Boyutu Uygun',
          description: isEn
            ? `Table font size (${actualTblSize} pt) complies with the ${expectedTableSize} pt standard.`
            : `Tablo içi metin boyutu (${actualTblSize} pt) kuraldaki ${expectedTableSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableSize} pt`,
          actualValue: `${actualTblSize} pt`,
          actualItems,
          fixInstructions: noChangesText,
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
      const actualSummary = formatCountedValues(tblCapSizeDist, (v) => `${v} pt`, itemUnit);
      const actualItems = buildCountedValueItems(tblCapSizeDist, (v) => `${v} pt`, itemUnit, {
        isMatch,
      });

      if (violatingCount > 0) {
        issues.push({
          id: 'table_caption_font_size_diff',
          category: 'visuals',
          severity: resolveProportionalSeverity(totalItems, violatingCount, 'warning'),
          title: isEn
            ? 'Table Caption Font Size Mismatch'
            : 'Tablo Başlık Yazı Boyutu Uyuşmazlığı',
          description: isEn
            ? actualItems.length > 1
              ? `${violatingCount} of ${totalItems} table captions do not match the ${expectedTableCaptionSize} pt rule.`
              : `Table captions must be ${expectedTableCaptionSize} pt. Detected: ${actualSummary}.`
            : actualItems.length > 1
            ? `${totalItems} tablo başlığından ${violatingCount} tanesi ${expectedTableCaptionSize} pt kuralına uymuyor.`
            : `Tablo başlıkları ${expectedTableCaptionSize} pt olmalıdır. Algılanan: ${actualSummary}.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          location: isEn ? 'Table Captions' : 'Tablo Başlıkları',
          fixInstructions: isEn
            ? `Set table caption font size to ${expectedTableCaptionSize} pt.`
            : `Tablo başlıklarının puntosunu ${expectedTableCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'table_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Table Caption Font Size Compliant' : 'Tablo Başlık Puntosu Uygun',
          description: isEn
            ? actualItems.length > 1
              ? `Table caption font size complies with the ${expectedTableCaptionSize} pt standard.`
              : `Table caption font size (${actualSummary}) complies with the ${expectedTableCaptionSize} pt standard.`
            : actualItems.length > 1
            ? `Tablo başlık puntosu kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`
            : `Tablo başlık puntosu (${actualSummary}) kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    } else if (detectedTableCaptionSize !== undefined) {
      const isMatch = (v: number) => Math.abs(v - expectedTableCaptionSize) <= 0.1;
      const actualItems = buildCountedValueItems(
        [{ value: detectedTableCaptionSize, count: 1 }],
        (v) => `${v} pt`,
        itemUnit,
        { isMatch }
      );
      if (!isMatch(detectedTableCaptionSize)) {
        issues.push({
          id: 'table_caption_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: isEn
            ? 'Table Caption Font Size Mismatch'
            : 'Tablo Başlık Yazı Boyutu Uyuşmazlığı',
          description: isEn
            ? `Table captions must be ${expectedTableCaptionSize} pt. Detected: ${detectedTableCaptionSize} pt.`
            : `Tablo başlıkları ${expectedTableCaptionSize} pt olmalıdır. Algılanan: ${detectedTableCaptionSize} pt.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: `${detectedTableCaptionSize} pt`,
          actualItems,
          location: isEn ? 'Table Captions' : 'Tablo Başlıkları',
          fixInstructions: isEn
            ? `Set table caption font size to ${expectedTableCaptionSize} pt.`
            : `Tablo başlıklarının puntosunu ${expectedTableCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'table_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Table Caption Font Size Compliant' : 'Tablo Başlık Puntosu Uygun',
          description: isEn
            ? `Table caption font size (${detectedTableCaptionSize} pt) complies with the ${expectedTableCaptionSize} pt standard.`
            : `Tablo başlık puntosu (${detectedTableCaptionSize} pt) kuraldaki ${expectedTableCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedTableCaptionSize} pt`,
          actualValue: `${detectedTableCaptionSize} pt`,
          actualItems,
          fixInstructions: noChangesText,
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
      const actualSummary = formatCountedValues(figCapSizeDist, (v) => `${v} pt`, itemUnit);
      const actualItems = buildCountedValueItems(figCapSizeDist, (v) => `${v} pt`, itemUnit, {
        isMatch,
      });

      if (violatingCount > 0) {
        issues.push({
          id: 'figure_caption_font_size_diff',
          category: 'visuals',
          severity: resolveProportionalSeverity(totalItems, violatingCount, 'warning'),
          title: isEn
            ? 'Figure Caption Font Size Mismatch'
            : 'Şekil Başlık Yazı Boyutu Uyuşmazlığı',
          description: isEn
            ? actualItems.length > 1
              ? `${violatingCount} of ${totalItems} figure captions do not match the ${expectedFigureCaptionSize} pt rule.`
              : `Figure captions must be ${expectedFigureCaptionSize} pt. Detected: ${actualSummary}.`
            : actualItems.length > 1
            ? `${totalItems} şekil başlığından ${violatingCount} tanesi ${expectedFigureCaptionSize} pt kuralına uymuyor.`
            : `Şekil başlıkları ${expectedFigureCaptionSize} pt olmalıdır. Algılanan: ${actualSummary}.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          location: isEn ? 'Figure Captions' : 'Şekil Başlıkları',
          fixInstructions: isEn
            ? `Set figure caption font size to ${expectedFigureCaptionSize} pt.`
            : `Şekil başlıklarının puntosunu ${expectedFigureCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'figure_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Figure Caption Font Size Compliant' : 'Şekil Başlık Puntosu Uygun',
          description: isEn
            ? actualItems.length > 1
              ? `Figure caption font size complies with the ${expectedFigureCaptionSize} pt standard.`
              : `Figure caption font size (${actualSummary}) complies with the ${expectedFigureCaptionSize} pt standard.`
            : actualItems.length > 1
            ? `Şekil başlık puntosu kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`
            : `Şekil başlık puntosu (${actualSummary}) kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: actualSummary,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    } else if (detectedFigureCaptionSize !== undefined) {
      const isMatch = (v: number) => Math.abs(v - expectedFigureCaptionSize) <= 0.1;
      const actualItems = buildCountedValueItems(
        [{ value: detectedFigureCaptionSize, count: 1 }],
        (v) => `${v} pt`,
        itemUnit,
        { isMatch }
      );
      if (!isMatch(detectedFigureCaptionSize)) {
        issues.push({
          id: 'figure_caption_font_size_diff',
          category: 'visuals',
          severity: 'warning',
          title: isEn
            ? 'Figure Caption Font Size Mismatch'
            : 'Şekil Başlık Yazı Boyutu Uyuşmazlığı',
          description: isEn
            ? `Figure captions must be ${expectedFigureCaptionSize} pt. Detected: ${detectedFigureCaptionSize} pt.`
            : `Şekil başlıkları ${expectedFigureCaptionSize} pt olmalıdır. Algılanan: ${detectedFigureCaptionSize} pt.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: `${detectedFigureCaptionSize} pt`,
          actualItems,
          location: isEn ? 'Figure Captions' : 'Şekil Başlıkları',
          fixInstructions: isEn
            ? `Set figure caption font size to ${expectedFigureCaptionSize} pt.`
            : `Şekil başlıklarının puntosunu ${expectedFigureCaptionSize} pt yapın.`,
        });
      } else {
        issues.push({
          id: 'figure_caption_font_size_ok',
          category: 'visuals',
          severity: 'success',
          title: isEn ? 'Figure Caption Font Size Compliant' : 'Şekil Başlık Puntosu Uygun',
          description: isEn
            ? `Figure caption font size (${detectedFigureCaptionSize} pt) complies with the ${expectedFigureCaptionSize} pt standard.`
            : `Şekil başlık puntosu (${detectedFigureCaptionSize} pt) kuraldaki ${expectedFigureCaptionSize} pt standardına uygundur.`,
          ruleExpected: `${expectedFigureCaptionSize} pt`,
          actualValue: `${detectedFigureCaptionSize} pt`,
          actualItems,
          fixInstructions: noChangesText,
        });
      }
    }
  }

  const aboveLabel = isEn ? 'Above' : 'Üstte';
  const belowLabel = isEn ? 'Below' : 'Altta';
  const missingCaptionLabel = isEn ? 'Missing Caption' : 'Başlık Eksik';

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
      ? isEn
        ? 'Above Table'
        : 'Tablonun Üstünde'
      : isEn
      ? 'Below Table'
      : 'Tablonun Altında';

    if (hasNoTableCaptionsAtAll) {
      const expectedParts: string[] = [];
      if (hasTableCaptionPosRule) expectedParts.push(expectedPosLabel);
      if (hasTableCaptionSizeRule) expectedParts.push(`${expectedTableCaptionSize} pt`);

      issues.push({
        id: 'table_caption_missing_warn',
        category: 'visuals',
        severity: 'warning',
        title: isEn ? 'Table Caption Not Detected' : 'Tablo Başlığı Tespit Edilemedi',
        description: isEn
          ? `The document contains ${tableCount} ${tableUnit}, but no table caption (e.g., 'Table 1...') was detected.`
          : `Belgede ${tableCount} adet tablo var ancak tablo başlığı ('Tablo 1...') tespit edilemedi.`,
        ruleExpected: expectedParts.join(' · '),
        actualValue: isEn ? 'No Caption Detected' : 'Başlık Tespit Edilmedi',
        location: isEn ? 'Table Captions' : 'Tablo Başlıkları',
        fixInstructions: isEn
          ? "In Word: add a table caption formatted as 'Table 1. ...' for each table."
          : "Word'de her tablo için 'Tablo 1. ...' biçiminde bir tablo başlığı ekleyin.",
      });
    } else if (hasTableCaptionPosRule) {
      const posCounts = detectedTables?.captionPositionCounts;
      if (posCounts) {
        const posItems: ValueCountItem<string>[] = [];
        if (posCounts.above > 0) posItems.push({ value: aboveLabel, count: posCounts.above });
        if (posCounts.below > 0) posItems.push({ value: belowLabel, count: posCounts.below });
        if (posCounts.missing > 0) {
          posItems.push({ value: missingCaptionLabel, count: posCounts.missing });
        }
        posItems.sort((a, b) => b.count - a.count);

        const totalChecked = posCounts.above + posCounts.below + posCounts.missing;
        const wrongAbove = !tableCaptionPosAllowed.includes('above') ? posCounts.above : 0;
        const wrongBelow = !tableCaptionPosAllowed.includes('below') ? posCounts.below : 0;
        const violatingCount = wrongAbove + wrongBelow + posCounts.missing;
        const actualSummary = formatCountedValues(posItems, (v) => v, itemUnit);
        const actualItems = buildCountedValueItems(posItems, (v) => v, itemUnit, {
          isMatch: (v) =>
            (v === aboveLabel && tableCaptionPosAllowed.includes('above')) ||
            (v === belowLabel && tableCaptionPosAllowed.includes('below')),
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
            title: isEn
              ? 'Table Caption Position Mismatch'
              : 'Tablo Başlık Konumu Uyuşmazlığı',
            description: isEn
              ? actualItems.length > 1
                ? `${violatingCount} of ${totalChecked} tables do not match the '${expectedPosLabel}' caption position rule.`
                : `${violatingCount} of ${totalChecked} tables do not match the '${expectedPosLabel}' caption position rule (${actualSummary}).`
              : actualItems.length > 1
              ? `${totalChecked} tablodan ${violatingCount} tanesinde tablo başlığı ${expectedPosLabel} kuralına uymuyor.`
              : `${totalChecked} tablodan ${violatingCount} tanesinde tablo başlığı ${expectedPosLabel} kuralına uymuyor (${actualSummary}).`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary,
            actualItems,
            location: isEn ? 'Table Captions' : 'Tablo Başlıkları',
            fixInstructions: isEn
              ? `In Word: place all table captions ${
                  tableCaptionPosAllowed.includes('above') ? 'above' : 'below'
                } their tables.`
              : `Word'de tüm tablo başlıklarını eksiksiz biçimde tablonun ${
                  tableCaptionPosAllowed.includes('above') ? 'üstüne' : 'altına'
                } yerleştirin.`,
          });
        } else if (totalChecked > 0) {
          issues.push({
            id: 'table_caption_pos_ok',
            category: 'visuals',
            severity: 'success',
            title: isEn ? 'Table Caption Position Compliant' : 'Tablo Başlık Konumu Uygun',
            description: isEn
              ? `Table captions (${totalChecked} ${itemUnit}) are positioned ${expectedPosLabel}.`
              : `Tablo başlıkları (${totalChecked} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary || expectedPosLabel,
            actualItems,
            fixInstructions: noChangesText,
          });
        }
      } else if (detectedTblCaption && detectedTblCaption !== 'none') {
        const isOk = tableCaptionPosAllowed.includes(detectedTblCaption);
        const label =
          detectedTblCaption === 'below'
            ? isEn
              ? 'Below Table'
              : 'Tablonun Altında'
            : isEn
            ? 'Above Table'
            : 'Tablonun Üstünde';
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
            title: isEn ? 'Table Caption Position Compliant' : 'Tablo Başlık Konumu Uygun',
            description: isEn
              ? `Table captions (${tableCount} ${itemUnit}) are positioned ${expectedPosLabel}.`
              : `Tablo başlıkları (${tableCount} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: expectedPosLabel,
            actualItems,
            fixInstructions: noChangesText,
          });
        } else {
          issues.push({
            id: 'table_caption_pos_error',
            category: 'visuals',
            severity: 'warning',
            title: isEn
              ? 'Table Caption Position Mismatch'
              : 'Tablo Başlık Konumu Uyuşmazlığı',
            description: isEn
              ? `Table captions must be positioned ${expectedPosLabel}. Detected: ${label}.`
              : `Tablo başlığı ${expectedPosLabel} olmalıdır. Algılanan: ${label}.`,
            ruleExpected: expectedPosLabel,
            actualValue: label,
            actualItems,
            fixInstructions: isEn
              ? `In Word: move the table caption ${
                  tableCaptionPosAllowed.includes('above') ? 'above' : 'below'
                } the table.`
              : `Word'de tablo başlığını tablonun ${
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
    const figureUnit = resolveLocaleUnitLabel('figure', locale);
    const expectedPosLabel = figCaptionPosAllowed.includes('below')
      ? isEn
        ? 'Below Figure'
        : 'Şeklin Altında'
      : isEn
      ? 'Above Figure'
      : 'Şeklin Üstünde';

    if (hasNoFigureCaptionsAtAll) {
      const expectedParts: string[] = [];
      if (hasFigCaptionPosRule) expectedParts.push(expectedPosLabel);
      if (hasFigCaptionSizeRule) expectedParts.push(`${expectedFigureCaptionSize} pt`);

      issues.push({
        id: 'figure_caption_missing_warn',
        category: 'visuals',
        severity: 'warning',
        title: isEn ? 'Figure Caption Not Detected' : 'Şekil Başlığı Tespit Edilemedi',
        description: isEn
          ? `The document contains ${figureCount} ${figureUnit}, but no figure caption (e.g., 'Figure 1...') was detected.`
          : `Belgede ${figureCount} adet şekil var ancak şekil başlığı ('Şekil 1...') tespit edilemedi.`,
        ruleExpected: expectedParts.join(' · '),
        actualValue: isEn ? 'No Caption Detected' : 'Başlık Tespit Edilmedi',
        location: isEn ? 'Figure Captions' : 'Şekil Başlıkları',
        fixInstructions: isEn
          ? "In Word: add a figure caption formatted as 'Figure 1. ...' for each figure."
          : "Word'de her şekil/görsel için 'Şekil 1. ...' biçiminde bir şekil başlığı ekleyin.",
      });
    } else if (hasFigCaptionPosRule) {
      const posCounts = detectedFigures?.captionPositionCounts;
      if (posCounts) {
        const posItems: ValueCountItem<string>[] = [];
        if (posCounts.above > 0) posItems.push({ value: aboveLabel, count: posCounts.above });
        if (posCounts.below > 0) posItems.push({ value: belowLabel, count: posCounts.below });
        if (posCounts.missing > 0) {
          posItems.push({ value: missingCaptionLabel, count: posCounts.missing });
        }
        posItems.sort((a, b) => b.count - a.count);

        const totalChecked = posCounts.above + posCounts.below + posCounts.missing;
        const wrongAbove = !figCaptionPosAllowed.includes('above') ? posCounts.above : 0;
        const wrongBelow = !figCaptionPosAllowed.includes('below') ? posCounts.below : 0;
        const violatingCount = wrongAbove + wrongBelow + posCounts.missing;
        const actualSummary = formatCountedValues(posItems, (v) => v, itemUnit);
        const actualItems = buildCountedValueItems(posItems, (v) => v, itemUnit, {
          isMatch: (v) =>
            (v === aboveLabel && figCaptionPosAllowed.includes('above')) ||
            (v === belowLabel && figCaptionPosAllowed.includes('below')),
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
            title: isEn
              ? 'Figure Caption Position Mismatch'
              : 'Şekil Başlık Konumu Uyuşmazlığı',
            description: isEn
              ? actualItems.length > 1
                ? `${violatingCount} of ${totalChecked} figures do not match the '${expectedPosLabel}' caption position rule.`
                : `${violatingCount} of ${totalChecked} figures do not match the '${expectedPosLabel}' caption position rule (${actualSummary}).`
              : actualItems.length > 1
              ? `${totalChecked} şekilden ${violatingCount} tanesinde şekil başlığı ${expectedPosLabel} kuralına uymuyor.`
              : `${totalChecked} şekilden ${violatingCount} tanesinde şekil başlığı ${expectedPosLabel} kuralına uymuyor (${actualSummary}).`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary,
            actualItems,
            location: isEn ? 'Figure Captions' : 'Şekil Başlıkları',
            fixInstructions: isEn
              ? `In Word: place all figure captions ${
                  figCaptionPosAllowed.includes('below') ? 'below' : 'above'
                } their figures.`
              : `Word'de tüm şekil başlıklarını eksiksiz biçimde şeklin ${
                  figCaptionPosAllowed.includes('below') ? 'altına' : 'üstüne'
                } yerleştirin.`,
          });
        } else if (totalChecked > 0) {
          issues.push({
            id: 'fig_caption_pos_ok',
            category: 'visuals',
            severity: 'success',
            title: isEn
              ? 'Figure Caption Position Compliant'
              : 'Şekil / Görsel Başlık Konumu Uygun',
            description: isEn
              ? `Figure captions (${totalChecked} ${itemUnit}) are positioned ${expectedPosLabel}.`
              : `Şekil başlıkları (${totalChecked} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: actualSummary || expectedPosLabel,
            actualItems,
            fixInstructions: noChangesText,
          });
        }
      } else if (detectedFigCaption && detectedFigCaption !== 'none') {
        const isOk = figCaptionPosAllowed.includes(detectedFigCaption);
        const label =
          detectedFigCaption === 'above'
            ? isEn
              ? 'Above Figure'
              : 'Şeklin Üstünde'
            : isEn
            ? 'Below Figure'
            : 'Şeklin Altında';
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
            title: isEn
              ? 'Figure Caption Position Compliant'
              : 'Şekil / Görsel Başlık Konumu Uygun',
            description: isEn
              ? `Figure captions (${figureCount} ${itemUnit}) are positioned ${expectedPosLabel}.`
              : `Şekil başlıkları (${figureCount} adet) ${expectedPosLabel} yer almaktadır.`,
            ruleExpected: expectedPosLabel,
            actualValue: expectedPosLabel,
            actualItems,
            fixInstructions: noChangesText,
          });
        } else {
          issues.push({
            id: 'fig_caption_pos_error',
            category: 'visuals',
            severity: 'warning',
            title: isEn
              ? 'Figure Caption Position Mismatch'
              : 'Şekil Başlık Konumu Uyuşmazlığı',
            description: isEn
              ? `Figure captions must be positioned ${expectedPosLabel}. Detected: ${label}.`
              : `Şekil başlığı ${expectedPosLabel} olmalıdır. Algılanan: ${label}.`,
            ruleExpected: expectedPosLabel,
            actualValue: label,
            actualItems,
            fixInstructions: isEn
              ? `In Word: move the figure caption ${
                  figCaptionPosAllowed.includes('below') ? 'below' : 'above'
                } the figure.`
              : `Word'de görsel/şekil başlığını şeklin ${
                  figCaptionPosAllowed.includes('below') ? 'altına' : 'üstüne'
                } taşıyın.`,
          });
        }
      }
    }
  }

  return issues;
}
