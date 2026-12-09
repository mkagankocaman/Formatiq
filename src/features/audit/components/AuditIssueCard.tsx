import React, { useState } from 'react';
import {
  XCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  ChevronRight,
  Wrench,
  RotateCcw,
  Loader2,
  Check,
} from 'lucide-react';
import { AuditIssue } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';
import { resolveDetectedItemStyle } from './MetricsComparison';

export const CATEGORY_LABELS: Record<string, string> = {
  margins: '01 · Sayfa Yapısı ve Boşluklar',
  typography: '02 · Gövde Tipografisi ve Dipnot',
  headings: '03 · Başlık Formatları (H1–H4)',
  page_numbering: '04 · Sayfa Numaralandırma',
  visuals: '05 · Tablo, Şekil ve Blok Alıntı',
  content: '06 · Kelime Sınırı',
};

export interface IssueCardFixAction {
  mode: 'fix' | 'undo';
  isPending: boolean;
  disabled: boolean;
  onTrigger: () => void;
}

export interface AuditIssueCardProps {
  issue: AuditIssue;
  fixAction?: IssueCardFixAction;
}

export const AuditIssueCard: React.FC<AuditIssueCardProps> = ({ issue, fixAction }) => {
  const { resolvedLanguage: lang, t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const canExpand = issue.severity !== 'success' && Boolean(issue.fixInstructions);
  const hasMultiActualItems = Boolean(issue.actualItems && issue.actualItems.length > 1);

  const categoryLabel =
    (t.categories as Record<string, string>)[issue.category] ||
    CATEGORY_LABELS[issue.category] ||
    issue.category;

  return (
    <div className="bg-white dark:bg-[#111620] transition-colors hover:bg-slate-50/70 dark:hover:bg-[#161D2B]/60">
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

        {/* Main Content + Responsive Per-Issue Fix/Undo Controls */}
        <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                <h4 className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                  {issue.title}
                </h4>
                <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  {categoryLabel}
                </span>
              </div>

              {/* Inline Expected vs Actual pill */}
              {issue.severity !== 'success' && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono tabular-nums shrink-0">
                  {hasMultiActualItems ? (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-zinc-800 break-words">
                      {pickLang(lang, 'Hedef:', 'Target:')} {issue.ruleExpected}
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
                {pickLang(lang, 'Konum:', 'Location:')} {issue.location}
              </p>
            )}
          </div>

          {fixAction && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-wrap items-center gap-1.5 shrink-0 sm:self-start sm:mt-0.5"
            >
              {fixAction.mode === 'fix' ? (
                <button
                  type="button"
                  disabled={fixAction.disabled || fixAction.isPending}
                  aria-busy={fixAction.isPending}
                  onClick={(e) => {
                    e.stopPropagation();
                    fixAction.onTrigger();
                  }}
                  className="h-8 sm:h-7 px-2.5 rounded-md bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {fixAction.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{pickLang(lang, 'Düzeltiliyor...', 'Fixing...')}</span>
                    </>
                  ) : (
                    <>
                      <Wrench className="w-3.5 h-3.5" />
                      <span>{pickLang(lang, 'Düzelt', 'Fix')}</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60 whitespace-nowrap">
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>{pickLang(lang, 'Düzeltildi', 'Fixed')}</span>
                  </span>
                  <button
                    type="button"
                    disabled={fixAction.disabled || fixAction.isPending}
                    aria-busy={fixAction.isPending}
                    onClick={(e) => {
                      e.stopPropagation();
                      fixAction.onTrigger();
                    }}
                    className="h-8 sm:h-7 px-2.5 rounded-md border border-slate-200/90 dark:border-[#2B374C] bg-white dark:bg-[#161D2B] text-slate-700 dark:text-slate-200 hover:bg-[#F3F5F8] dark:hover:bg-[#1E2738] hover:text-slate-900 dark:hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {fixAction.isPending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{pickLang(lang, 'Geri alınıyor...', 'Undoing...')}</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{pickLang(lang, 'Geri Al', 'Undo')}</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {canExpand && (
          <button
            type="button"
            aria-label={
              expanded
                ? pickLang(lang, 'Detayı gizle', 'Hide details')
                : pickLang(lang, 'Word çözümünü göster', 'Show manual Word fix')
            }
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
              {pickLang(lang, 'Word’de düzeltme:', 'How to fix in Word:')}
            </span>
            {issue.fixInstructions}
          </div>
        </div>
      )}
    </div>
  );
};
