import React from 'react';
import { XCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { AuditIssue } from '../../../types/thesis';

export const CATEGORY_LABELS: Record<string, string> = {
  margins: 'Sayfa Düzeni',
  typography: 'Tipografi',
  headings: 'Başlık Hiyerarşisi',
  page_numbering: 'Sayfa Numaralandırma',
  visuals: 'Görsel Öğeler (Tablo/Şekil)',
  content: 'İçerik Kısıtları',
  bibliography: 'Kaynakça',
  ai_check: 'Akademik Değerlendirme'
};

export interface AuditIssueCardProps {
  issue: AuditIssue;
}

export const AuditIssueCard: React.FC<AuditIssueCardProps> = ({ issue }) => {
  const cardColors =
    issue.severity === 'critical'
      ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/90 dark:border-rose-900/60'
      : issue.severity === 'warning'
      ? 'bg-orange-50/70 dark:bg-orange-950/30 border-orange-200/90 dark:border-orange-900/60'
      : issue.severity === 'info'
      ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200/90 dark:border-sky-900/60'
      : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/90 dark:border-emerald-900/60';

  const actualValueColor =
    issue.severity === 'critical'
      ? 'text-rose-700 dark:text-rose-400'
      : issue.severity === 'warning'
      ? 'text-orange-700 dark:text-orange-400'
      : 'text-sky-700 dark:text-sky-400';

  return (
    <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${cardColors}`}>
      <div className="flex items-start space-x-3.5">
        {issue.severity === 'critical' && (
          <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 mt-0.5 flex-shrink-0" />
        )}
        {issue.severity === 'warning' && (
          <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
        )}
        {issue.severity === 'info' && (
          <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 mt-0.5 flex-shrink-0" />
        )}
        {issue.severity === 'success' && (
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">{issue.title}</h4>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/40 dark:border-slate-700">
              {CATEGORY_LABELS[issue.category] || issue.category}
            </span>
            {issue.severity === 'info' && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
                Manuel Kontrol / Bilgi
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
            {issue.description}
          </p>

          {/* Rule Expected vs Actual */}
          {issue.severity !== 'success' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-2.5 text-xs bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs font-mono">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans">
                  Kılavuz Kuralı:
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  {issue.ruleExpected}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans">
                  Belgenizde Tespit Edilen:
                </span>
                <span className={`${actualValueColor} font-bold`}>
                  {issue.actualValue}
                </span>
              </div>
            </div>
          )}

          {/* Step-by-Step Fix Guide for Microsoft Word */}
          {issue.severity !== 'success' && issue.fixInstructions && (
            <div className="mt-2.5 bg-blue-50/80 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 p-3 rounded-xl text-xs text-blue-950 dark:text-blue-200">
              <span className="font-bold block mb-1">📝 Microsoft Word'de Nasıl Düzeltilir?</span>
              <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-relaxed">
                {issue.fixInstructions}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
