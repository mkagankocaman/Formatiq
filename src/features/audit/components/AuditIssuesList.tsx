import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  XCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Building2
} from 'lucide-react';
import { InstituteRules, AuditReportResult, AuditIssue, AiAcademicFeedback } from '../../../types/thesis';
import { AuditIssueCard } from './AuditIssueCard';
import { AiFeedbackSection } from './AiFeedbackSection';

export type IssueFilterType = 'all' | 'critical' | 'warning' | 'info' | 'success' | 'ai';

export interface AuditIssuesListProps {
  institute: InstituteRules | null;
  auditReport: AuditReportResult;
  aiResult: AiAcademicFeedback | null;
  activeFilter: IssueFilterType;
  onFilterChange: (filter: IssueFilterType) => void;
  onOpenInstituteModal: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
}

export const AuditIssuesList: React.FC<AuditIssuesListProps> = ({
  institute,
  auditReport,
  aiResult,
  activeFilter,
  onFilterChange,
  onOpenInstituteModal,
  onExportPdf,
  onExportMarkdown
}) => {
  const filterScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollFiltersLeft, setCanScrollFiltersLeft] = useState(false);
  const [canScrollFiltersRight, setCanScrollFiltersRight] = useState(false);

  const checkFilterScroll = useCallback(() => {
    const el = filterScrollRef.current;
    if (el) {
      const isLeft = el.scrollLeft > 4;
      const isRight = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
      setCanScrollFiltersLeft(isLeft);
      setCanScrollFiltersRight(isRight);
    }
  }, []);

  const handleScrollFilters = (direction: 'left' | 'right') => {
    const el = filterScrollRef.current;
    if (el) {
      const amount = direction === 'left' ? -180 : 180;
      el.scrollBy({ left: amount, behavior: 'smooth' });
      setTimeout(checkFilterScroll, 320);
    }
  };

  useEffect(() => {
    const timer = setTimeout(checkFilterScroll, 60);
    window.addEventListener('resize', checkFilterScroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', checkFilterScroll);
    };
  }, [checkFilterScroll, auditReport, aiResult]);

  const filteredIssues: AuditIssue[] =
    activeFilter === 'all'
      ? auditReport.issues
      : activeFilter === 'ai'
      ? []
      : auditReport.issues.filter((i) => i.severity === activeFilter);

  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
      {/* Filter Sub-Tabs with Dynamic Flush-Edge Navigation Arrows */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3 -mx-4 sm:-mx-6 px-3 sm:px-4 w-[calc(100%+2rem)] sm:w-[calc(100%+3rem)]">
        {(canScrollFiltersLeft || canScrollFiltersRight) && (
          <button
            type="button"
            onClick={() => handleScrollFilters('left')}
            disabled={!canScrollFiltersLeft}
            className={`w-5 h-7 sm:w-6 sm:h-8 rounded-lg border transition-all flex items-center justify-center shrink-0 ${
              canScrollFiltersLeft
                ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 active:scale-95 shadow-2xs cursor-pointer'
                : 'opacity-15 cursor-not-allowed border-transparent text-slate-400 dark:text-slate-600 pointer-events-none'
            }`}
            title="Sola Kaydır"
            aria-label="Sola Kaydır"
          >
            <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        )}

        {/* Filter Buttons Scroll Container */}
        <div
          ref={filterScrollRef}
          onScroll={checkFilterScroll}
          className="flex-1 flex overflow-x-auto no-scrollbar items-center gap-1.5 sm:gap-2 max-w-full touch-pan-x min-w-0 px-0.5"
        >
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              activeFilter === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Tüm Kontroller ({institute ? auditReport.issues.length : '—'})
          </button>

          <button
            type="button"
            onClick={() => onFilterChange('critical')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeFilter === 'critical'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/40'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Kritik ({institute ? auditReport.summaryStats.critical : '—'})</span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange('warning')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeFilter === 'warning'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-900/60 hover:bg-orange-100 dark:hover:bg-orange-900/40'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Uyarılar ({institute ? auditReport.summaryStats.warning : '—'})</span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange('info')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeFilter === 'info'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/60 hover:bg-sky-100 dark:hover:bg-sky-900/40'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>Manuel Kontrol ({institute ? auditReport.summaryStats.info : '—'})</span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange('success')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeFilter === 'success'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Uyumlu ({institute ? auditReport.summaryStats.success : '—'})</span>
          </button>

          {aiResult && (
            <button
              type="button"
              onClick={() => onFilterChange('ai')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                activeFilter === 'ai'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-900/60 hover:bg-violet-100 dark:hover:bg-violet-900/40'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Yapay Zeka Raporu</span>
            </button>
          )}
        </div>

        {(canScrollFiltersLeft || canScrollFiltersRight) && (
          <button
            type="button"
            onClick={() => handleScrollFilters('right')}
            disabled={!canScrollFiltersRight}
            className={`w-5 h-7 sm:w-6 sm:h-8 rounded-lg border transition-all flex items-center justify-center shrink-0 ${
              canScrollFiltersRight
                ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 active:scale-95 shadow-2xs cursor-pointer'
                : 'opacity-15 cursor-not-allowed border-transparent text-slate-400 dark:text-slate-600 pointer-events-none'
            }`}
            title="Sağa Kaydır"
            aria-label="Sağa Kaydır"
          >
            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        )}
      </div>

      {/* Reminder when no institute is selected */}
      {!institute ? (
        <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/60 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-amber-950 dark:text-amber-200 shadow-xs">
          <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
            <div className="p-3 bg-amber-500 text-white rounded-xl flex-shrink-0 shadow-xs">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-amber-950 dark:text-amber-100 flex items-center gap-2">
                <span>Belge Yüklendi — Lütfen Enstitünüzü Seçin</span>
                <span className="text-[10px] bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded-md font-semibold">
                  Gerekli Adım
                </span>
              </h4>
              <p className="text-xs text-amber-900 dark:text-amber-300 mt-1 leading-relaxed">
                Tez belgeniz başarıyla yüklendi. Ancak kenar boşlukları, punto, satır aralığı ve
                başlık hiyerarşisinin üniversitenizin resmi kılavuzuna göre kesin olarak
                denetlenip raporlanabilmesi için lütfen bağlı olduğunuz enstitüyü seçiniz.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInstituteModal}
            className="px-5 py-3 bg-amber-700 dark:bg-amber-600 hover:bg-amber-800 dark:hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center space-x-2 flex-shrink-0 cursor-pointer w-full sm:w-auto justify-center hover:scale-105"
          >
            <Building2 className="w-4 h-4" />
            <span>Enstitü Kılavuzu Seç</span>
          </button>
        </div>
      ) : (
        <>
          {activeFilter === 'ai' && aiResult && (
            <AiFeedbackSection
              aiResult={aiResult}
              onExportPdf={onExportPdf}
              onExportMarkdown={onExportMarkdown}
            />
          )}

          {activeFilter !== 'ai' && (
            <div className="space-y-3">
              {filteredIssues.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
                  Bu filtrede görüntülenecek denetim maddesi bulunmuyor.
                </div>
              ) : (
                filteredIssues.map((issue) => (
                  <AuditIssueCard key={issue.id} issue={issue} />
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
