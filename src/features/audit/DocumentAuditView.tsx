import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Download,
  Columns,
  Trash2,
  Sliders,
  CheckCircle2,
  Check,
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
import { DocxDocumentViewer } from '../viewer/DocxDocumentViewer';
import {
  DocumentUploadArea,
  AuditTabsNav,
  AuditIssuesList,
  MetricsComparison,
  AutoFixBanner,
  ComparisonMetricRow,
} from './components';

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
  arabic: 'Arapça (1, 2, 3...)',
  roman_lowercase: 'Küçük Roma (i, ii, iii...)',
  roman_uppercase: 'Büyük Roma (I, II, III...)',
};

export const DocumentAuditView: React.FC<DocumentAuditViewProps> = ({
  onOpenLegal,
}) => {
  const store = useDocumentStore();
  const [previewMode, setPreviewMode] = useState<'single' | 'split'>('single');

  // Canlı kuralları form verilerinden anında derle (< 1ms reaktif hesaplama)
  const compiledRules: DocumentRules | null = useMemo(() => {
    return compileManualRules(store.ruleForm);
  }, [store.ruleForm]);

  const activeRuleCount = countActiveRules(store.ruleForm);
  const hasFile = Boolean(store.fileName || store.documentText || store.docxSource);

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

  // Belgeden çekilen tüm gerçek özellikler ve hedeflenen kurallarla yan yana karşılaştırma
  const comparisonMetrics: ComparisonMetricRow[] = useMemo(() => {
    if (!store.fileDetails) return [];
    const rows: ComparisonMetricRow[] = [];
    const details = store.fileDetails;
    const mRule = compiledRules?.page_setup.margins_mm;

    // 1. Sayfa Düzeni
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

    // 2. Tipografi & Tutarlılık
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

    // 3. Başlıklar, Sayfa No, Tablo, Kelime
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
        ? `${PN_POS_LABELS[pn.position] || pn.position} • ${PN_STYLE_LABELS[pn.style || ''] || pn.style || '—'}`
        : 'Tespit Edilmedi',
      required: targetPnPos ? PN_POS_LABELS[targetPnPos] || targetPnPos : 'Belirtilmedi',
      status: targetPnPos
        ? pn?.position === targetPnPos
          ? 'pass'
          : 'warning'
        : 'unknown',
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
    <div className="flex-1 px-4 py-6 sm:px-8 space-y-6 max-w-6xl mx-auto w-full">
      {/* 1. Belge Yüklenmediyse Yükleme Alanı Göster */}
      {!hasFile ? (
        <div className="py-6">
          <DocumentUploadArea
            isUploading={store.isUploading}
            onFileUpload={store.handleFileUpload}
            onOpenLegal={onOpenLegal}
          />
        </div>
      ) : (
        /* 2. Belge Yüklüyse Çalışma Alanı ve Denetim Gösterimi */
        <div className="space-y-6">
          {/* Belge Başlık Barı & Hızlı İşlemler */}
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center flex-shrink-0 shadow-xs">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate max-w-xs sm:max-w-md">
                    {store.fileName || 'Belge.docx'}
                  </h3>
                  {store.fileDetails && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {store.fileDetails.totalWordCount ? `${store.fileDetails.totalWordCount} Kelime` : store.fileDetails.detectedPaperSize}
                    </span>
                  )}
                  {store.fileDetails && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {store.fileDetails.detectedFontFamily} &bull; {store.fileDetails.detectedFontSizePt}pt
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Denetim Motoru: {activeRuleCount} aktif kural devrede
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
              {/* Mobil Kural Paneli Butonu */}
              <button
                type="button"
                onClick={() => store.setIsRulePanelOpen(true)}
                className="md:hidden px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Kurallar</span>
              </button>

              {/* Yeni Belge Yükle */}
              <button
                type="button"
                onClick={store.resetDocument}
                className="px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title="Mevcut belgeyi kaldır ve yeni dosya yükle"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Belgeyi Değiştir</span>
              </button>
            </div>
          </div>

          {/* Otomatik Düzeltme Afişi (AutoFix Banner) */}
          <AutoFixBanner
            rules={compiledRules}
            fixedDocxBlob={store.fixedDocxBlob}
            isFixing={store.isFixing}
            isFixStale={store.isFixStale}
            appliedFixes={store.appliedFixes}
            showAppliedFixesList={store.showAppliedFixesList}
            onToggleAppliedFixesList={() => store.setShowAppliedFixesList((prev) => !prev)}
            onAutoFix={triggerAutoFix}
            onInspectFix={() => {
              store.setActiveDocVersion('fixed');
              store.setActiveMainTab('preview');
            }}
            onDownloadFixedDocx={handleDownloadFixedDocx}
          />

          {/* Düzeltmeler Listesi (Açılır Çekmece) */}
          {store.fixedDocxBlob && store.appliedFixes.length > 0 && store.showAppliedFixesList && (
            <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-900/60 rounded-2xl p-4 sm:p-5 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Belgenizde Yapılan Otomatik Düzeltmeler ({store.appliedFixes.length} işlem):
                </span>
                <button
                  type="button"
                  onClick={() => store.setShowAppliedFixesList(false)}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Gizle
                </button>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                {store.appliedFixes.map((fix, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 mt-0.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                    <span>{fix}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sekme Navigasyonu (3 Sekme) */}
          <AuditTabsNav
            activeTab={store.activeMainTab}
            onTabChange={store.setActiveMainTab}
            rules={compiledRules}
            auditReport={auditReport}
          />

          {/* Sekme 1: Denetim Raporu */}
          {store.activeMainTab === 'report' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
            >
              <AuditIssuesList
                rules={compiledRules}
                auditReport={auditReport}
                activeFilter={store.activeFilter}
                onFilterChange={store.setActiveFilter}
                onOpenRulePanel={() => store.setIsRulePanelOpen(true)}
              />
            </motion.div>
          )}

          {/* Sekme 2: Karşılaştırmalı Ölçümler */}
          {store.activeMainTab === 'metrics' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
            >
              <MetricsComparison metrics={comparisonMetrics} />
            </motion.div>
          )}

          {/* Sekme 3: Belge Önizleme (@extend-ai/react-docx) */}
          {store.activeMainTab === 'preview' && store.docxSource && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* Orijinal vs Düzeltilmiş Versiyon ve Split-Screen Kontrolleri */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                {store.fixedDocxBlob ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => store.setActiveDocVersion('original')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        store.activeDocVersion === 'original'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      Orijinal Belge
                    </button>
                    <button
                      type="button"
                      onClick={() => store.setActiveDocVersion('fixed')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                        store.activeDocVersion === 'fixed'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Düzeltilmiş Belge</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Orijinal Belge Önizlemesi
                  </span>
                )}

                {store.fixedDocxBlob && (
                  <button
                    type="button"
                    onClick={() => setPreviewMode((prev) => (prev === 'single' ? 'split' : 'single'))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>{previewMode === 'split' ? 'Tek Ekran' : 'Yan Yana Karşılaştır (Split)'}</span>
                  </button>
                )}
              </div>

              {/* Önizleyici Alanı */}
              {previewMode === 'split' && store.fixedDocxBlob ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                    <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
                      Orijinal Belge
                    </div>
                    <DocxDocumentViewer
                      fileOrUrlOrBuffer={store.docxSource}
                      fileName={store.fileName || 'Orijinal.docx'}
                      isActive={store.activeMainTab === 'preview'}
                      autoStart={true}
                    />
                  </div>
                  <div className="border border-emerald-200 dark:border-emerald-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                    <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/70 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                      <span>Düzeltilmiş Belge</span>
                      <button
                        type="button"
                        onClick={handleDownloadFixedDocx}
                        className="text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> İndir
                      </button>
                    </div>
                    <DocxDocumentViewer
                      fileOrUrlOrBuffer={store.fixedDocxBlob}
                      fileName={store.fixedFileName || 'Duzeltilmis.docx'}
                      onDownloadDocx={handleDownloadFixedDocx}
                      isActive={store.activeMainTab === 'preview'}
                      autoStart={true}
                    />
                  </div>
                </div>
              ) : (
                <DocxDocumentViewer
                  fileOrUrlOrBuffer={
                    store.activeDocVersion === 'fixed' && store.fixedDocxBlob
                      ? store.fixedDocxBlob
                      : store.docxSource
                  }
                  fileName={
                    store.activeDocVersion === 'fixed'
                      ? store.fixedFileName || 'Duzeltilmis.docx'
                      : store.fileName || 'Belge.docx'
                  }
                  onDownloadDocx={store.fixedDocxBlob ? handleDownloadFixedDocx : undefined}
                  isActive={store.activeMainTab === 'preview'}
                  autoStart={true}
                />
              )}
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
};
