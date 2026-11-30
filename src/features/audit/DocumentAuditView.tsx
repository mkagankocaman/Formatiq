import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Download,
  Columns,
  Trash2,
  Check,
  Loader2,
  RefreshCw,
  Wrench,
  ChevronDown,
} from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { compileManualRules, countActiveRules } from '../../core/rules/ruleCompiler';
import {
  DocumentRules,
  DocumentAnalysisState,
  AuditReportResult,
} from '../../types/document';
import { AuditService } from '../../services/auditService';
import { normalizeAlignment } from '../../core/auditor/ruleNormalizer';
import {
  DocumentUploadArea,
  AuditTabsNav,
  AuditIssuesList,
  MetricsComparison,
  ComparisonMetricRow,
} from './components';

const DocxDocumentViewer = lazy(() => import('../viewer/DocxDocumentViewer'));

const PreviewLoadingFallback: React.FC = () => (
  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 h-[60dvh] min-h-[380px] flex flex-col items-center justify-center gap-2.5 p-6">
    <Loader2 className="w-5 h-5 animate-spin text-zinc-700 dark:text-zinc-300" />
    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
      Önizleme motoru yükleniyor...
    </span>
  </div>
);

export interface DocumentAuditViewProps {
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

const ALIGN_LABELS: Record<string, string> = {
  both: 'İki Yana Yasla',
  justified: 'İki Yana Yasla',
  left: 'Sola Hizala',
  center: 'Ortala',
  right: 'Sağa Hizala',
};

const PN_POS_LABELS: Record<string, string> = {
  bottom_center: 'Alt Orta',
  bottom_right: 'Alt Sağ',
  bottom_left: 'Alt Sol',
  top_center: 'Üst Orta',
  top_right: 'Üst Sağ',
  top_left: 'Üst Sol',
};

const PN_STYLE_LABELS: Record<string, string> = {
  arabic: 'Arapça (1, 2, 3)',
  roman_lowercase: 'Küçük Roma (i, ii, iii)',
  roman_uppercase: 'Büyük Roma (I, II, III)',
};

export const DocumentAuditView: React.FC<DocumentAuditViewProps> = ({
  onOpenLegal,
}) => {
  const store = useDocumentStore();
  const [previewMode, setPreviewMode] = useState<'single' | 'split'>('single');
  const [hasOpenedPreview, setHasOpenedPreview] = useState(false);

  const compiledRules: DocumentRules | null = useMemo(() => {
    return compileManualRules(store.ruleForm);
  }, [store.ruleForm]);

  const activeRuleCount = countActiveRules(store.ruleForm);
  const hasFile = Boolean(store.fileName || store.documentText || store.docxSource);

  // Reset preview mount cache when document changes or is cleared
  useEffect(() => {
    setHasOpenedPreview(false);
    setPreviewMode('single');
  }, [store.docxSource]);

  // Mount preview once the user visits the preview tab and keep it alive across tab changes
  useEffect(() => {
    if (store.activeMainTab === 'preview' && store.docxSource) {
      setHasOpenedPreview(true);
    }
  }, [store.activeMainTab, store.docxSource]);

  const analysisState: DocumentAnalysisState = useMemo(() => {
    return {
      fileInfo: store.fileDetails || { name: 'belge.docx' },
      extractedText: store.documentText,
    };
  }, [store.fileDetails, store.documentText]);

  const auditReport: AuditReportResult = useMemo(() => {
    if (!hasFile || !compiledRules) {
      return {
        timestamp: new Date().toISOString(),
        issues: [],
        summaryStats: { critical: 0, warning: 0, info: 0, success: 0, total: 0 },
      };
    }
    return AuditService.computeAuditReport(analysisState, compiledRules);
  }, [analysisState, compiledRules, hasFile]);

  const comparisonMetrics: ComparisonMetricRow[] = useMemo(() => {
    if (!store.fileDetails) return [];
    const rows: ComparisonMetricRow[] = [];
    const details = store.fileDetails;
    const mRule = compiledRules?.page_setup.margins_mm;

    const targetPaper = compiledRules?.page_setup.paper_size.allowed?.[0];
    rows.push({
      category: 'Sayfa Düzeni',
      label: 'Kağıt Boyutu',
      detected: details.detectedPaperSize || 'A4',
      required: targetPaper || 'Belirtilmedi',
      status: targetPaper
        ? details.detectedPaperSize?.toLowerCase() === targetPaper.toLowerCase()
          ? 'pass'
          : 'fail'
        : 'unknown',
    });

    const targetOrient = compiledRules?.page_setup.orientation.allowed?.[0];
    rows.push({
      category: 'Sayfa Düzeni',
      label: 'Yönlendirme',
      detected: details.detectedOrientation === 'landscape' ? 'Yatay' : 'Dikey',
      required: targetOrient ? (targetOrient === 'landscape' ? 'Yatay' : 'Dikey') : 'Belirtilmedi',
      status: targetOrient
        ? details.detectedOrientation === targetOrient
          ? 'pass'
          : 'fail'
        : 'unknown',
    });

    const marginEntries: Array<{
      label: string;
      val: number | undefined;
      target: number | null | undefined;
      tol: number;
    }> = [
      { label: 'Sol Kenar Boşluğu', val: details.detectedMarginsMm?.left, target: mRule?.left.exact, tol: 0.5 },
      { label: 'Sağ Kenar Boşluğu', val: details.detectedMarginsMm?.right, target: mRule?.right.exact, tol: 0.5 },
      { label: 'Üst Kenar Boşluğu', val: details.detectedMarginsMm?.top, target: mRule?.top.exact, tol: 0.5 },
      { label: 'Alt Kenar Boşluğu', val: details.detectedMarginsMm?.bottom, target: mRule?.bottom.exact, tol: 0.5 },
      { label: 'Cilt Payı (Gutter)', val: details.detectedMarginsMm?.gutter, target: mRule?.gutter.exact, tol: 1.0 },
    ];

    marginEntries.forEach(({ label, val, target, tol }) => {
      rows.push({
        category: 'Sayfa Düzeni',
        label,
        detected: val !== undefined ? `${val} mm` : '—',
        required: target != null ? `${target} mm` : 'Belirtilmedi',
        status:
          target != null && val !== undefined
            ? Math.abs(val - target) <= tol
              ? 'pass'
              : 'fail'
            : 'unknown',
      });
    });

    const consistency = details.typographyConsistency;
    const dist =
      consistency &&
      compiledRules?.options?.protect_first_page &&
      consistency.excludingFirstPage &&
      consistency.excludingFirstPage.bodyParagraphCount > 0
        ? consistency.excludingFirstPage
        : consistency?.allBody;

    const allowedFonts =
      compiledRules?.typography.allowed_font_families ||
      compiledRules?.typography.body_text.font_family.allowed;
    const detectedFont = details.detectedFontFamily || 'Belirlenemedi';
    const hasOutlierFont = Boolean(
      allowedFonts &&
        allowedFonts.length > 0 &&
        dist?.fontFamilies.some(
          (f) => !allowedFonts.some((a) => a.toLowerCase() === f.value.toLowerCase())
        )
    );
    const allFontNames = dist?.fontFamilies.map((f) => f.value) || [detectedFont];
    rows.push({
      category: 'Tipografi',
      label: 'Yazı Tipi Ailesi',
      detected:
        allFontNames.length > 1
          ? `${detectedFont} (+${allFontNames.length - 1} farklı font)`
          : detectedFont,
      required: allowedFonts && allowedFonts.length > 0 ? allowedFonts.join(', ') : 'Belirtilmedi',
      status:
        allowedFonts && allowedFonts.length > 0
          ? !allowedFonts.some((a) => a.toLowerCase() === detectedFont.toLowerCase())
            ? 'fail'
            : hasOutlierFont
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetSize = compiledRules?.typography.body_text.size_pt.exact;
    const detectedSize = details.detectedFontSizePt;
    const hasOutlierSize = Boolean(
      targetSize != null && dist?.fontSizesPt.some((s) => Math.abs(s.value - targetSize) > 0.1)
    );
    rows.push({
      category: 'Tipografi',
      label: 'Gövde Yazı Boyutu',
      detected: detectedSize !== undefined ? `${detectedSize} pt` : '—',
      required: targetSize != null ? `${targetSize} pt` : 'Belirtilmedi',
      status:
        targetSize != null && detectedSize !== undefined
          ? Math.abs(detectedSize - targetSize) > 0.1
            ? 'fail'
            : hasOutlierSize
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetSpacing = compiledRules?.typography.body_text.line_spacing_value.exact;
    const detectedSpacing = details.detectedLineSpacing;
    rows.push({
      category: 'Tipografi',
      label: 'Satır Aralığı',
      detected: detectedSpacing !== undefined ? `${detectedSpacing} satır` : '—',
      required: targetSpacing != null ? `${targetSpacing} satır` : 'Belirtilmedi',
      status:
        targetSpacing != null && detectedSpacing !== undefined
          ? Math.abs(detectedSpacing - targetSpacing) <= 0.06
            ? 'pass'
            : 'fail'
          : 'unknown',
    });

    const targetIndent = compiledRules?.typography.body_text.first_line_indent_cm.exact;
    const detectedIndent = details.detectedFirstLineIndentCm;
    rows.push({
      category: 'Tipografi',
      label: 'İlk Satır Girintisi',
      detected: detectedIndent !== undefined ? `${detectedIndent} cm` : '—',
      required: targetIndent != null ? `${targetIndent} cm` : 'Belirtilmedi',
      status:
        targetIndent != null && detectedIndent !== undefined
          ? Math.abs(detectedIndent - targetIndent) <= 0.15
            ? 'pass'
            : 'warning'
          : 'unknown',
    });

    const targetAlign = compiledRules?.typography.body_text.alignment.allowed?.[0];
    const detectedAlign = details.detectedAlignment || 'both';
    rows.push({
      category: 'Tipografi',
      label: 'Paragraf Hizalaması',
      detected: ALIGN_LABELS[detectedAlign] || detectedAlign,
      required: targetAlign ? ALIGN_LABELS[targetAlign] || targetAlign : 'Belirtilmedi',
      status: targetAlign
        ? normalizeAlignment(detectedAlign) === normalizeAlignment(targetAlign)
          ? 'pass'
          : 'warning'
        : 'unknown',
    });

    rows.push({
      category: 'Yapısal Öğeler',
      label: 'Tespit Edilen Başlıklar',
      detected: `${details.headings?.length ?? 0} adet başlık`,
      required: compiledRules?.heading_system ? 'H1–H4 Kurallı' : 'Belirtilmedi',
      status: compiledRules?.heading_system ? 'pass' : 'unknown',
    });

    const pn = details.pageNumbering;
    const targetPnPos = compiledRules?.page_numbering?.position.allowed?.[0];
    rows.push({
      category: 'Sayfa Numaralandırma',
      label: 'Sayfa Numarası Konumu & Stili',
      detected: pn?.position
        ? `${PN_POS_LABELS[pn.position] || pn.position} · ${PN_STYLE_LABELS[pn.style || ''] || pn.style || '—'}`
        : 'Tespit Edilmedi',
      required: targetPnPos ? PN_POS_LABELS[targetPnPos] || targetPnPos : 'Belirtilmedi',
      status: targetPnPos ? (pn?.position === targetPnPos ? 'pass' : 'warning') : 'unknown',
    });

    if ((details.tables?.count ?? 0) > 0) {
      const forbidVertical = compiledRules?.visual_elements?.tables.has_vertical_borders?.exact === false;
      rows.push({
        category: 'Tablolar',
        label: `Tablo Kenarlıkları (${details.tables?.count} tablo)`,
        detected: details.tables?.hasVerticalBorders ? 'Dikey Çizgiler Var' : 'Dikey Çizgisiz',
        required: forbidVertical ? 'Dikey Çizgisiz (APA)' : 'Belirtilmedi',
        status: forbidVertical
          ? details.tables?.hasVerticalBorders
            ? 'warning'
            : 'pass'
          : 'unknown',
      });
    }

    const totalWords = details.totalWordCount ?? 0;
    const minW = compiledRules?.content_constraints?.total_words.min ?? 0;
    const maxW = compiledRules?.content_constraints?.total_words.max ?? Infinity;
    const hasWordRule = Boolean(compiledRules?.content_constraints && (minW > 0 || maxW < Infinity));
    rows.push({
      category: 'İçerik',
      label: 'Toplam Kelime Sayısı',
      detected: `${totalWords} kelime`,
      required: hasWordRule
        ? `${minW > 0 ? `Min: ${minW}` : ''} ${maxW < Infinity ? `Max: ${maxW}` : ''}`.trim()
        : 'Belirtilmedi',
      status: hasWordRule ? (totalWords >= minW && totalWords <= maxW ? 'pass' : 'fail') : 'unknown',
    });

    return rows;
  }, [store.fileDetails, compiledRules]);

  const handleDownloadFixedDocx = () => {
    if (!store.fixedDocxBlob) return;
    const url = URL.createObjectURL(store.fixedDocxBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = store.fixedFileName || 'duzeltilmis_belge.docx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const triggerAutoFix = async () => {
    if (!compiledRules) return;
    try {
      await store.handleAutoFix(compiledRules);
    } catch (err: any) {
      alert(err?.message || 'Otomatik düzeltme sırasında bir hata oluştu.');
    }
  };

  return (
    <div className="flex-1 px-3.5 py-3.5 sm:px-6 lg:px-8 space-y-4 max-w-5xl mx-auto w-full">
      {!hasFile ? (
        <DocumentUploadArea
          isUploading={store.isUploading}
          onFileUpload={store.handleFileUpload}
          onOpenLegal={onOpenLegal}
        />
      ) : (
        <div className="space-y-3.5">
          {/* Mobil Odaklı Kompakt Belge & Düzeltme Kartı */}
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 sm:px-4 space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3">
            <div className="flex items-start sm:items-center justify-between gap-2.5 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate max-w-[200px] xs:max-w-xs sm:max-w-sm">
                      {store.fileName || 'Belge.docx'}
                    </h3>
                    {store.isFixStale && (
                      <span className="text-[11px] font-medium px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/60">
                        Kurallar değişti
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                    {store.fileDetails
                      ? `${store.fileDetails.totalWordCount ?? 0} kelime · ${store.fileDetails.detectedFontFamily} ${store.fileDetails.detectedFontSizePt} pt · ${activeRuleCount} kural`
                      : `${activeRuleCount} kural devrede`}
                  </p>
                </div>
              </div>

              {/* Mobilde sağ üstte tek dokunuş Belge Değiştir / Sil butonu */}
              <button
                type="button"
                onClick={store.resetDocument}
                className="sm:hidden w-10 h-10 -mr-1 -mt-1 rounded-md text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                title="Farklı bir belge yükle"
                aria-label="Farklı bir belge yükle"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              {!store.fixedDocxBlob ? (
                <button
                  type="button"
                  onClick={triggerAutoFix}
                  disabled={store.isFixing || !compiledRules || activeRuleCount === 0}
                  className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-sm sm:text-xs font-semibold sm:font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  {store.isFixing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Düzeltiliyor...</span>
                    </>
                  ) : (
                    <>
                      <Wrench className="w-4 h-4" />
                      <span>Kurallara Göre Düzelt</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  {(store.isFixStale || store.appliedFixes.length > 0) && (
                    <div className="flex items-center gap-2">
                      {store.isFixStale && (
                        <button
                          type="button"
                          onClick={triggerAutoFix}
                          disabled={store.isFixing}
                          className="flex-1 sm:flex-none h-10 sm:h-9 px-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[13px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${store.isFixing ? 'animate-spin' : ''}`} />
                          <span>Yeniden Düzelt</span>
                        </button>
                      )}

                      {store.appliedFixes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => store.setShowAppliedFixesList((prev) => !prev)}
                          className="flex-1 sm:flex-none h-10 sm:h-9 px-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[13px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <span>{store.appliedFixes.length} işlem</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              store.showAppliedFixesList ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadFixedDocx}
                    className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-sm sm:text-xs font-semibold sm:font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>İndir (.docx)</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={store.resetDocument}
                className="hidden sm:inline-flex h-9 px-2.5 rounded-md text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 text-xs font-medium items-center gap-1 cursor-pointer transition-colors"
                title="Farklı bir belge yükle"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Değiştir</span>
              </button>
            </div>
          </div>

          {/* Uygulanan Düzeltmeler Özeti */}
          {store.fixedDocxBlob && store.appliedFixes.length > 0 && store.showAppliedFixesList && (
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  Uygulanan düzeltmeler ({store.appliedFixes.length})
                </span>
                <button
                  type="button"
                  onClick={() => store.setShowAppliedFixesList(false)}
                  className="py-1 px-2 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                >
                  Gizle
                </button>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
                {store.appliedFixes.map((fix, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-4 h-4 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{fix}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sekme Navigasyonu */}
          <AuditTabsNav
            activeTab={store.activeMainTab}
            onTabChange={store.setActiveMainTab}
            rules={compiledRules}
            auditReport={auditReport}
          />

          {/* Sekme 1: Denetim Raporu */}
          {store.activeMainTab === 'report' && (
            <AuditIssuesList
              rules={compiledRules}
              auditReport={auditReport}
              activeFilter={store.activeFilter}
              onFilterChange={store.setActiveFilter}
            />
          )}

          {/* Sekme 2: Değerler & Ölçümler */}
          {store.activeMainTab === 'metrics' && (
            <MetricsComparison metrics={comparisonMetrics} />
          )}

          {/* Sekme 3: Belge Önizleme (React.lazy + Keep-Alive) */}
          {hasOpenedPreview && store.docxSource && (
            <div
              className={store.activeMainTab === 'preview' ? 'block space-y-3' : 'hidden'}
              aria-hidden={store.activeMainTab !== 'preview'}
            >
              {store.fixedDocxBlob && (
                <div className="flex items-center justify-between gap-2 bg-white dark:bg-zinc-950 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-md flex-1 sm:flex-none">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewMode('single');
                        store.setActiveDocVersion('original');
                      }}
                      className={`flex-1 sm:flex-none h-9 px-3 rounded text-[13px] font-medium transition-colors cursor-pointer ${
                        previewMode === 'single' && store.activeDocVersion === 'original'
                          ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      Orijinal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewMode('single');
                        store.setActiveDocVersion('fixed');
                      }}
                      className={`flex-1 sm:flex-none h-9 px-3 rounded text-[13px] font-medium transition-colors cursor-pointer ${
                        previewMode === 'single' && store.activeDocVersion === 'fixed'
                          ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      Düzeltilmiş
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewMode((prev) => (prev === 'single' ? 'split' : 'single'))}
                    className={`h-9 px-3 rounded-md border text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      previewMode === 'split'
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Columns className="w-4 h-4" />
                    <span>{previewMode === 'split' ? 'Tek Ekran' : 'Karşılaştır'}</span>
                  </button>
                </div>
              )}

              <Suspense fallback={<PreviewLoadingFallback />}>
                {/* Mobilde alt alta, masaüstünde yan yana karşılaştırma */}
                {previewMode === 'split' && store.fixedDocxBlob ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-1">
                        Orijinal Belge
                      </div>
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={store.docxSource}
                        fileName={store.fileName || 'Orijinal.docx'}
                        isActive={store.activeMainTab === 'preview' && previewMode === 'split'}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-1">
                        Düzeltilmiş Belge
                      </div>
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={store.fixedDocxBlob}
                        fileName={store.fixedFileName || 'Duzeltilmis.docx'}
                        onDownloadDocx={handleDownloadFixedDocx}
                        isActive={store.activeMainTab === 'preview' && previewMode === 'split'}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Orijinal ve Düzeltilmiş örnekleri ayrı DOM yuvalarında kalıcı tut */}
                    <div
                      className={
                        !store.fixedDocxBlob || store.activeDocVersion === 'original'
                          ? 'block'
                          : 'hidden'
                      }
                    >
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={store.docxSource}
                        fileName={store.fileName || 'Belge.docx'}
                        isActive={
                          store.activeMainTab === 'preview' &&
                          previewMode === 'single' &&
                          (!store.fixedDocxBlob || store.activeDocVersion === 'original')
                        }
                      />
                    </div>

                    {store.fixedDocxBlob && (
                      <div
                        className={store.activeDocVersion === 'fixed' ? 'block' : 'hidden'}
                      >
                        <DocxDocumentViewer
                          fileOrUrlOrBuffer={store.fixedDocxBlob}
                          fileName={store.fixedFileName || 'Duzeltilmis.docx'}
                          onDownloadDocx={handleDownloadFixedDocx}
                          isActive={
                            store.activeMainTab === 'preview' &&
                            previewMode === 'single' &&
                            store.activeDocVersion === 'fixed'
                          }
                        />
                      </div>
                    )}
                  </>
                )}
              </Suspense>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
