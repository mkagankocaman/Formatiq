import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Download,
  FileDown,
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
import { DocxDocumentViewer } from '../viewer/DocxDocumentViewer';
import { PageLayoutSimulator } from '../simulator/PageLayoutSimulator';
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

  // Belge analiz durumunu hazırla
  const analysisState: DocumentAnalysisState = useMemo(() => {
    return {
      fileInfo: store.fileDetails || { name: 'belge.docx' },
      extractedText: store.documentText,
    };
  }, [store.fileDetails, store.documentText]);

  // Denetim raporunu hesapla (kural formu veya dosya değiştiğinde derhal güncellenir)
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

  // Metrik karşılaştırma satırlarını üret
  const comparisonMetrics: ComparisonMetricRow[] = useMemo(() => {
    if (!store.fileDetails || !compiledRules) return [];
    const rows: ComparisonMetricRow[] = [];
    const details = store.fileDetails;

    // 1. Sayfa Boyutu
    const targetPaper = compiledRules.page_setup.paper_size.allowed?.[0];
    if (targetPaper && details.detectedPaperSize) {
      const match = details.detectedPaperSize.toLowerCase() === targetPaper.toLowerCase();
      rows.push({
        category: 'Sayfa Düzeni',
        label: 'Kağıt Boyutu',
        detected: details.detectedPaperSize,
        required: targetPaper,
        status: match ? 'pass' : 'fail',
      });
    }

    // 2. Kenar Boşlukları (Margins)
    const m = compiledRules.page_setup.margins_mm;
    if (m.left.exact !== null && m.left.exact !== undefined) {
      const diff = Math.abs((details.detectedMarginsMm?.left ?? 0) - m.left.exact);
      rows.push({
        category: 'Sayfa Düzeni',
        label: 'Sol Kenar Boşluğu (Cilt)',
        detected: `${details.detectedMarginsMm?.left ?? '—'} mm`,
        required: `${m.left.exact} mm`,
        status: diff <= 1.0 ? 'pass' : 'fail',
      });
    }
    if (m.right.exact !== null && m.right.exact !== undefined) {
      const diff = Math.abs((details.detectedMarginsMm?.right ?? 0) - m.right.exact);
      rows.push({
        category: 'Sayfa Düzeni',
        label: 'Sağ Kenar Boşluğu',
        detected: `${details.detectedMarginsMm?.right ?? '—'} mm`,
        required: `${m.right.exact} mm`,
        status: diff <= 1.0 ? 'pass' : 'fail',
      });
    }
    if (m.top.exact !== null && m.top.exact !== undefined) {
      const diff = Math.abs((details.detectedMarginsMm?.top ?? 0) - m.top.exact);
      rows.push({
        category: 'Sayfa Düzeni',
        label: 'Üst Kenar Boşluğu',
        detected: `${details.detectedMarginsMm?.top ?? '—'} mm`,
        required: `${m.top.exact} mm`,
        status: diff <= 1.0 ? 'pass' : 'fail',
      });
    }
    if (m.bottom.exact !== null && m.bottom.exact !== undefined) {
      const diff = Math.abs((details.detectedMarginsMm?.bottom ?? 0) - m.bottom.exact);
      rows.push({
        category: 'Sayfa Düzeni',
        label: 'Alt Kenar Boşluğu',
        detected: `${details.detectedMarginsMm?.bottom ?? '—'} mm`,
        required: `${m.bottom.exact} mm`,
        status: diff <= 1.0 ? 'pass' : 'fail',
      });
    }

    // 3. Yazı Tipi
    const allowedFonts =
      compiledRules.typography.allowed_font_families ||
      compiledRules.typography.body_text.font_family.allowed;
    if (allowedFonts && allowedFonts.length > 0) {
      const primary = allowedFonts[0];
      const font = details.detectedFontFamily || 'Belirlenemedi';
      const isAllowed = allowedFonts.some(
        (alt) => alt.toLowerCase() === font.toLowerCase()
      );
      rows.push({
        category: 'Tipografi',
        label: 'Yazı Tipi Ailesi',
        detected: font,
        required: primary,
        status: isAllowed ? 'pass' : 'fail',
      });
    }

    // 4. Yazı Boyutu
    if (
      compiledRules.typography.body_text.size_pt.exact !== null &&
      compiledRules.typography.body_text.size_pt.exact !== undefined
    ) {
      const detectedSize = details.detectedFontSizePt ?? 0;
      const targetSize = compiledRules.typography.body_text.size_pt.exact;
      const match = Math.abs(detectedSize - targetSize) <= 0.25;
      rows.push({
        category: 'Tipografi',
        label: 'Gövde Metni Yazı Boyutu',
        detected: `${detectedSize} pt`,
        required: `${targetSize} pt`,
        status: match ? 'pass' : 'fail',
      });
    }

    // 5. Satır Aralığı
    if (
      compiledRules.typography.body_text.line_spacing_value.exact !== null &&
      compiledRules.typography.body_text.line_spacing_value.exact !== undefined
    ) {
      const detectedSpacing = details.detectedLineSpacing ?? 0;
      const targetSpacing = compiledRules.typography.body_text.line_spacing_value.exact;
      const match = Math.abs(detectedSpacing - targetSpacing) <= 0.05;
      rows.push({
        category: 'Tipografi',
        label: 'Satır Aralığı',
        detected: `${detectedSpacing} satır`,
        required: `${targetSpacing} satır`,
        status: match ? 'pass' : 'fail',
      });
    }

    // 6. İlk Satır Girintisi
    if (
      compiledRules.typography.body_text.first_line_indent_cm.exact !== null &&
      compiledRules.typography.body_text.first_line_indent_cm.exact !== undefined
    ) {
      const detectedIndent = details.detectedFirstLineIndentCm ?? 0;
      const targetIndent = compiledRules.typography.body_text.first_line_indent_cm.exact;
      const match = Math.abs(detectedIndent - targetIndent) <= 0.1;
      rows.push({
        category: 'Tipografi',
        label: 'İlk Satır Girintisi',
        detected: `${detectedIndent} cm`,
        required: `${targetIndent} cm`,
        status: match ? 'pass' : 'warning',
      });
    }

    // 7. Hizalama
    const targetAlign = compiledRules.typography.body_text.alignment.allowed?.[0];
    if (targetAlign) {
      const detectedAlign = details.detectedAlignment || 'both';
      const alignLabels: Record<string, string> = {
        both: 'İki Yana Yasla',
        justified: 'İki Yana Yasla',
        left: 'Sola Hizala',
        center: 'Ortala',
        right: 'Sağa Hizala',
      };
      rows.push({
        category: 'Tipografi',
        label: 'Paragraf Hizalaması',
        detected: alignLabels[detectedAlign] || detectedAlign,
        required: alignLabels[targetAlign] || targetAlign,
        status: detectedAlign === targetAlign ? 'pass' : 'warning',
      });
    }

    // 8. Kelime Sayısı
    if (compiledRules.content_constraints) {
      const totalWords = details.totalWordCount ?? 0;
      const min = compiledRules.content_constraints.total_words.min ?? 0;
      const max = compiledRules.content_constraints.total_words.max ?? Infinity;
      if (min > 0 || max < Infinity) {
        const isOk = totalWords >= min && totalWords <= max;
        rows.push({
          category: 'Kelime Sayısı',
          label: 'Toplam Kelime Sayısı',
          detected: `${totalWords} kelime`,
          required: `${min > 0 ? `Min: ${min}` : ''} ${max < Infinity ? `Max: ${max}` : ''}`.trim(),
          status: isOk ? 'pass' : 'fail',
        });
      }
    }

    return rows;
  }, [store.fileDetails, compiledRules]);

  // Eylemler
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

  const handleExportPdf = () => {
    AuditService.exportPdf(
      auditReport,
      store.fileName || 'belge.docx',
      compiledRules,
      store.fileDetails
    );
  };

  const handleExportMarkdown = () => {
    AuditService.exportMarkdown(
      auditReport,
      store.fileName || 'belge.docx',
      compiledRules,
      store.fileDetails
    );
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
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 space-y-6 max-w-6xl mx-auto w-full">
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
                className="md:hidden px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 text-xs font-bold flex items-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Kurallar</span>
              </button>

              {/* Rapor İndir Menüsü */}
              <button
                type="button"
                onClick={handleExportPdf}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center gap-1.5"
                title="Raporu PDF formatında indir"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF Rapor</span>
              </button>

              <button
                type="button"
                onClick={handleExportMarkdown}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center gap-1.5"
                title="Raporu Markdown formatında indir"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>MD</span>
              </button>

              {/* Yeni Belge Yükle */}
              <button
                type="button"
                onClick={store.resetDocument}
                className="px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 text-xs font-bold transition flex items-center gap-1.5"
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
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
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

          {/* Sekme Navigasyonu */}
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

          {/* Sekme 3: Canlı Word Önizleyicisi */}
          {store.activeMainTab === 'preview' && (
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
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>{previewMode === 'split' ? 'Tek Ekran' : 'Yan Yana Karşılaştır (Split)'}</span>
                  </button>
                )}
              </div>

              {/* Önizleyici Alanı */}
              {previewMode === 'split' && store.fixedDocxBlob ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                    <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
                      Orijinal Belge
                    </div>
                    <DocxDocumentViewer
                      fileOrUrlOrBuffer={store.docxSource!}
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
                        className="text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1"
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
                      : store.docxSource!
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

          {/* Sekme 4: Sayfa Simülatörü */}
          {store.activeMainTab === 'simulator' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
            >
              <PageLayoutSimulator
                rules={compiledRules}
                marginLeftMm={store.fileDetails?.detectedMarginsMm?.left ?? 30.0}
                marginRightMm={store.fileDetails?.detectedMarginsMm?.right ?? 25.0}
                marginTopMm={store.fileDetails?.detectedMarginsMm?.top ?? 30.0}
                marginBottomMm={store.fileDetails?.detectedMarginsMm?.bottom ?? 25.0}
                fontFamily={store.fileDetails?.detectedFontFamily ?? 'Times New Roman'}
                fontSizePt={store.fileDetails?.detectedFontSizePt ?? 12.0}
                lineSpacing={store.fileDetails?.detectedLineSpacing ?? 1.5}
                issues={auditReport.issues}
                hasFile={hasFile}
              />
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
};
