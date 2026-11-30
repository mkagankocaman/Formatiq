import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { DocumentRules, AuditReportResult, AuditIssue } from '../../../types/document';
import { AuditIssueCard } from './AuditIssueCard';

export type IssueFilterType = 'all' | 'critical' | 'warning' | 'info' | 'success';

export interface AuditIssuesListProps {
  rules: DocumentRules | null;
  auditReport: AuditReportResult;
  activeFilter: IssueFilterType;
  onFilterChange: (filter: IssueFilterType) => void;
  onOpenRulePanel?: () => void;
}

export const AuditIssuesList: React.FC<AuditIssuesListProps> = ({
  rules,
  auditReport,
  activeFilter,
  onFilterChange,
  onOpenRulePanel,
}) => {
  const hasActiveRules = Boolean(rules && rules.activeRuleCount && rules.activeRuleCount > 0);

  const filteredIssues: AuditIssue[] =
    activeFilter === 'all'
      ? auditReport.issues
      : auditReport.issues.filter((i) => i.severity === activeFilter);

  const filters: Array<{ id: IssueFilterType; label: string; count?: number }> = [
    { id: 'all', label: 'Tümü', count: hasActiveRules ? auditReport.issues.length : undefined },
    { id: 'critical', label: 'Kritik', count: hasActiveRules ? auditReport.summaryStats.critical : undefined },
    { id: 'warning', label: 'Uyarı', count: hasActiveRules ? auditReport.summaryStats.warning : undefined },
    { id: 'info', label: 'Manuel', count: hasActiveRules ? auditReport.summaryStats.info : undefined },
    { id: 'success', label: 'Uyumlu', count: hasActiveRules ? auditReport.summaryStats.success : undefined },
  ];

  return (
    <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
      {/* Filter Bar */}
      <div className="px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {filters.map((f) => {
          const active = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                active
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span>{f.label}</span>
              {f.count !== undefined && (
                <span
                  className={`text-[10px] tabular-nums ${
                    active ? 'opacity-80' : 'text-zinc-400 dark:text-zinc-500'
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
        <div className="p-8 text-center space-y-3">
          <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
            Henüz denetim kuralı tanımlanmadı
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            Belgeniz ayrıştırıldı. Kenar boşlukları, yazı tipi, başlık veya sayfa numarası kurallarını sol panelden girdiğinizde sonuçlar burada listelenir.
          </p>
          {onOpenRulePanel && (
            <button
              type="button"
              onClick={onOpenRulePanel}
              className="md:hidden h-8 px-3 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Kuralları Aç</span>
            </button>
          )}
        </div>
      ) : filteredIssues.length === 0 ? (
        <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
          Bu filtrede gösterilecek madde bulunmuyor.
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
          {filteredIssues.map((issue) => (
            <AuditIssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      )}
    </div>
  );
};
