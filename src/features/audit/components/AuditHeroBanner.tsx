import React from 'react';
import {
  Building2,
  CheckCheck,
  RefreshCw,
  FileText,
  Wand2,
  Download,
  FileDown,
  Sparkles,
  Trash2,
  Loader2
} from 'lucide-react';
import { InstituteRules, AuditReportResult, ThesisAnalysisState } from '../../../types/thesis';

export interface AuditHeroBannerProps {
  institute: InstituteRules | null;
  fileInfo: ThesisAnalysisState['fileInfo'] | null;
  fileName: string;
  hasFile: boolean;
  thesisText: string;
  auditReport: AuditReportResult;
  isFixing: boolean;
  aiLoading: boolean;
  onOpenInstituteModal: () => void;
  onAutoFix: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  onRunAiAnalysis: () => void;
  onRemoveFile: () => void;
}

export const AuditHeroBanner: React.FC<AuditHeroBannerProps> = ({
  institute,
  fileInfo,
  fileName,
  hasFile,
  thesisText,
  auditReport,
  isFixing,
  aiLoading,
  onOpenInstituteModal,
  onAutoFix,
  onExportPdf,
  onExportMarkdown,
  onRunAiAnalysis,
  onRemoveFile
}) => {
  const meta = institute?.institute_metadata;

  return (
    <div className="space-y-4">
      {/* 1. TOP INSTITUTE STATUS BAR */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xs transition-all">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Institute Details or Prompt */}
          <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-2xs ${
                meta
                  ? 'bg-blue-600 dark:bg-blue-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <Building2 className="w-6 h-6" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {meta ? 'Aktif Enstitü Kılavuzu' : '1. Adım: Kılavuz Belirleyin'}
                </span>
                {meta && (
                  <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCheck className="w-3 h-3" /> Aktif
                  </span>
                )}
              </div>
              <h1 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-white truncate">
                {meta
                  ? `${meta.university} — ${meta.institute}`
                  : 'Henüz Enstitü Kılavuzu Seçilmedi'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                {meta
                  ? 'Lisansüstü tez yazım kuralları yürürlükteki resmi yönergeye göre yüklenmiştir.'
                  : 'Tezinizi kural kural denetlemek için üniversitenizin resmi enstitüsünü seçin.'}
              </p>
            </div>
          </div>

          {/* Institute Selection Action Button */}
          <button
            type="button"
            onClick={onOpenInstituteModal}
            className={`w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-2 flex-shrink-0 cursor-pointer shadow-xs ${
              meta
                ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600 text-white shadow-blue-500/20'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>{meta ? 'Enstitüyü Değiştir' : 'Enstitü Kılavuzu Seç'}</span>
          </button>
        </div>
      </div>

      {/* 2. LOADED FILE BAR & ACTIONS (When File is Present) */}
      {hasFile && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* File Info */}
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0 shadow-2xs">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                  <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                    {fileName.endsWith('.docx') ? 'Word Belgesi' : 'Tez Belgesi'}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {(
                      fileInfo?.totalWordCount ||
                      thesisText.split(/\s+/).filter(Boolean).length
                    ).toLocaleString('tr-TR')}{' '}
                    kelime
                  </span>
                  {fileInfo?.detectedHeadingsCount ? (
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      • {fileInfo.detectedHeadingsCount} başlık
                    </span>
                  ) : null}
                  {fileInfo?.tables?.count ? (
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      • {fileInfo.tables.count} tablo
                    </span>
                  ) : null}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {fileName || 'Tez Belgesi'}
                </h3>
              </div>
            </div>

            {/* Compliance Score & Action Buttons */}
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap justify-between lg:justify-end w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
              {institute ? (
                <div className="flex items-center space-x-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 px-3 py-1.5 rounded-xl shrink-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs border ${
                      auditReport.score >= 85
                        ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : auditReport.score >= 60
                        ? 'border-orange-400 bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300'
                        : 'border-rose-400 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    %{auditReport.score}
                  </div>
                  <div className="leading-tight">
                    <span className="text-[10px] text-slate-400 dark:text-slate-400 block font-medium">
                      Uyum
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {auditReport.score >= 85
                        ? 'Yüksek'
                        : auditReport.score >= 60
                        ? 'Kısmi'
                        : 'Düşük'}
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Automatic Correction Action Button */}
              {institute && (
                <button
                  type="button"
                  onClick={onAutoFix}
                  disabled={isFixing}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shadow-blue-500/20 active:scale-98 shrink-0"
                  title="Kılavuz kurallarına göre sayfa düzeni, yazı tipi, punto ve başlıkları otomatik düzelt"
                >
                  {isFixing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Düzeltiliyor...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5 text-blue-100" />
                      <span>Otomatik Düzelt</span>
                    </>
                  )}
                </button>
              )}

              {/* Export PDF Button */}
              <button
                type="button"
                onClick={onExportPdf}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98 shrink-0"
                title="Denetim raporunu PDF olarak indir"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF İndir</span>
              </button>

              {/* Export Markdown Button */}
              <button
                type="button"
                onClick={onExportMarkdown}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-98 shrink-0"
                title="Denetim raporunu Markdown (.md) olarak indir"
              >
                <FileDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span className="hidden sm:inline">Markdown</span>
                <span className="sm:hidden">MD</span>
              </button>

              {/* AI Academic Analysis Button */}
              <button
                type="button"
                onClick={onRunAiAnalysis}
                disabled={aiLoading}
                className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 active:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shadow-violet-500/20 active:scale-98 shrink-0"
                title="Yapay zekâ ile akademik dil, yapı ve kaynakça incelemesi yap"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>İnceleniyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-violet-200" />
                    <span>Yapay Zekâ Analizi</span>
                  </>
                )}
              </button>

              {/* Remove File Button */}
              <button
                type="button"
                onClick={onRemoveFile}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                title="Dosyayı Kaldır"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
