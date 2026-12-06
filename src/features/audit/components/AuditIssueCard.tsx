import React, { useState } from 'react';
import { XCircle, AlertTriangle, CheckCircle2, Info, ChevronRight } from 'lucide-react';
import { AuditIssue } from '../../../types/document';
import { resolveDetectedItemStyle } from './MetricsComparison';

export const CATEGORY_LABELS: Record<string, string> = {
  margins: '01 · Sayfa Yapısı ve Boşluklar',
  typography: '02 · Gövde Tipografisi ve Dipnot',
  headings: '03 · Başlık Formatları (H1–H4)',
  page_numbering: '04 · Sayfa Numaralandırma',
  visuals: '05 · Tablo, Şekil ve Blok Alıntı',
  content: '06 · Kelime Sınırı',
};

export interface AuditIssueCardProps {
  issue: AuditIssue;
}

export const AuditIssueCard: React.FC<AuditIssueCardProps> = ({ issue }) => {
  const [expanded, setExpanded] = useState(false);
  const canExpand = issue.severity !== 'success' && Boolean(issue.fixInstructions);
  const hasMultiActualItems = Boolean(issue.actualItems && issue.actualItems.length > 1);

  return (
    <div className="bg-white dark:bg-zinc-950 transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
      <div
        onClick={() => canExpand && setExpanded((prev) => !prev)}
        className={`px-3.5 py-3.5 sm:px-4 flex items-start gap-3 ${canExpand ? 'cursor-pointer' : ''}`}
      >
        {/* Status Icon */}
        <div className="mt-0.5 shrink-0">
          {issue.severity === 'critical' && (
            <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          )}
          {issue.severity === 'warning' && (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          )}
          {issue.severity === 'info' && (
            <Info className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          )}
          {issue.severity === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          )}
        </div>

        {/* Main Content */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
              <h4 className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                {issue.title}
              </h4>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                {CATEGORY_LABELS[issue.category] || issue.category}
              </span>
            </div>

            {/* Inline Expected vs Actual pill */}
            {issue.severity !== 'success' && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono tabular-nums shrink-0">
                {hasMultiActualItems ? (
                  <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-zinc-800 break-words">
                    Hedef: {issue.ruleExpected}
                  </span>
                ) : (
                  <>
                    <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-zinc-800 break-words">
                      {issue.ruleExpected}
                    </span>
                    <span className="text-zinc-400">→</span>
                    <span
                      className={`px-1.5 py-0.5 rounded border break-words ${
                        issue.severity === 'critical'
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-900/50'
                          : issue.severity === 'warning'
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-900/50'
                          : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800'
                      }`}
                    >
                      {issue.actualValue}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {issue.description}
          </p>

          {hasMultiActualItems && issue.actualItems && (
            <ul className="mt-1.5 space-y-1 rounded-md bg-zinc-50/80 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-2.5 py-2 font-mono text-xs tabular-nums">
              {issue.actualItems.map((entry, idx) => {
                const { dotClass, textClass } = resolveDetectedItemStyle(
                  entry.matchState,
                  issue.severity === 'critical'
                );
                return (
                  <li key={`${entry.text}-${idx}`} className="flex items-start gap-2 leading-relaxed">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${dotClass}`}
                      aria-hidden="true"
                    />
                    <span className={`break-words ${textClass}`}>{entry.text}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {issue.location && issue.severity !== 'success' && (
            <p className="text-xs text-zinc-400 dark:text-zinc-500 break-words">
              Konum: {issue.location}
            </p>
          )}
        </div>

        {canExpand && (
          <button
            type="button"
            aria-label={expanded ? 'Detayı gizle' : 'Word çözümünü göster'}
            className="mt-0.5 w-7 h-7 inline-flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0 cursor-pointer"
          >
            <ChevronRight
              className={`w-4 h-4 transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`}
            />
          </button>
        )}
      </div>

      {/* Collapsible Manual Fix Note */}
      {canExpand && expanded && (
        <div className="px-3.5 pb-3.5 sm:px-4 sm:pl-11">
          <div className="px-3 py-2.5 rounded-md bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-[13px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
            <span className="font-medium text-zinc-800 dark:text-zinc-200 mr-1.5">
              Word’de düzeltme:
            </span>
            {issue.fixInstructions}
          </div>
        </div>
      )}
    </div>
  );
};
