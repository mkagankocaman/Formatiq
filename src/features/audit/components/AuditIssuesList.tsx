import React from 'react';
import {
  DocumentRules,
  AuditReportResult,
  AuditIssue,
  IssueSeverity,
} from '../../../types/document';
import { AuditIssueCard, IssueCardFixAction } from './AuditIssueCard';

export type IssueFilterType = 'all' | 'critical' | 'warning' | 'info' | 'success';

export interface AuditIssuesListProps {
  rules: DocumentRules | null;
  auditReport: AuditReportResult;
  activeFilter: IssueFilterType;
  onFilterChange: (filter: IssueFilterType) => void;
  issueActions?: Record<string, IssueCardFixAction>;
  pinnedOriginalSeverities?: Record<string, IssueSeverity>;
}

export const AuditIssuesList: React.FC<AuditIssuesListProps> = ({
  rules,
  auditReport,
  activeFilter,
  onFilterChange,
  issueActions,
  pinnedOriginalSeverities,
}) => {
  const hasActiveRules = Boolean(rules && rules.activeRuleCount && rules.activeRuleCount > 0);

  // Retain user-fixed cards in place under their original severity tab (critical/warning/info) so they don't vanish on click
  const filteredIssues: AuditIssue[] =
    activeFilter === 'all'
      ? auditReport.issues
      : activeFilter === 'success'
      ? auditReport.issues.filter((i) => i.severity === 'success')
      : auditReport.issues.filter(
          (i) =>
            i.severity === activeFilter ||
            (issueActions?.[i.id]?.mode === 'undo' &&
              pinnedOriginalSeverities?.[i.id] === activeFilter)
        );

  const filters: Array<{ id: IssueFilterType; label: string; count?: number }> = [
    { id: 'all', label: 'Tümü', count: hasActiveRules ? auditReport.issues.length : undefined },
    { id: 'critical', label: 'Kritik', count: hasActiveRules ? auditReport.summaryStats.critical : undefined },
    { id: 'warning', label: 'Uyarı', count: hasActiveRules ? auditReport.summaryStats.warning : undefined },
    { id: 'info', label: 'Manuel', count: hasActiveRules ? auditReport.summaryStats.info : undefined },
    { id: 'success', label: 'Uyumlu', count: hasActiveRules ? auditReport.summaryStats.success : undefined },
  ];

  return (
    <div className="bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] rounded-lg overflow-hidden">
      {/* Filter Bar */}
      <div className="px-3 py-2.5 border-b border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8] dark:bg-[#161D2B] flex items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar">
        {filters.map((f) => {
          const active = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`h-9 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                active
                  ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1E2738] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>{f.label}</span>
              {f.count !== undefined && (
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {f.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Body */}
      {!hasActiveRules ? (
        <div className="px-5 py-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Henüz denetim kuralı tanımlanmadı
          </p>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Belgeniz ayrıştırıldı. Sağ üstteki Kurallar düğmesinden kenar boşluğu, yazı tipi veya başlık kuralları girdiğinizde denetim sonuçları burada listelenir.
          </p>
        </div>
      ) : filteredIssues.length === 0 ? (
        <div className="py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
          Bu filtrede gösterilecek madde bulunmuyor.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-[#1D2636]">
          {filteredIssues.map((issue) => (
            <AuditIssueCard
              key={issue.id}
              issue={issue}
              fixAction={issueActions?.[issue.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
};
