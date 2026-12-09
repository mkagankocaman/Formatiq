import React from 'react';
import { FileCheck2, BarChart3, Eye } from 'lucide-react';
import { DocumentRules, AuditReportResult } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';

export type MainWorkspaceTab = 'report' | 'metrics' | 'preview';

export interface AuditTabsNavProps {
  activeTab: MainWorkspaceTab;
  onTabChange: (tab: MainWorkspaceTab) => void;
  rules: DocumentRules | null;
  auditReport: AuditReportResult;
}

export const AuditTabsNav: React.FC<AuditTabsNavProps> = ({
  activeTab,
  onTabChange,
  rules,
  auditReport,
}) => {
  const { resolvedLanguage: lang } = useLanguage();

  const tabs = [
    {
      id: 'report' as const,
      label: pickLang(lang, 'Denetim Raporu', 'Audit Report'),
      shortLabel: pickLang(lang, 'Rapor', 'Report'),
      icon: FileCheck2,
    },
    {
      id: 'metrics' as const,
      label: pickLang(lang, 'Değerler & Ölçümler', 'Values & Metrics'),
      shortLabel: pickLang(lang, 'Ölçümler', 'Metrics'),
      icon: BarChart3,
    },
    {
      id: 'preview' as const,
      label: pickLang(lang, 'Belge Önizleme', 'Document Preview'),
      shortLabel: pickLang(lang, 'Önizleme', 'Preview'),
      icon: Eye,
    },
  ];

  const issueBadgeCount =
    rules && rules.activeRuleCount && rules.activeRuleCount > 0
      ? auditReport.summaryStats.critical + auditReport.summaryStats.warning
      : 0;

  return (
    <nav
      aria-label={pickLang(lang, 'Çalışma Alanı Sekmeleri', 'Workspace Tabs')}
      className="grid grid-cols-3 border-b border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] rounded-t-lg sm:bg-transparent sm:dark:bg-transparent"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`relative -mb-px h-11 px-2 sm:px-4 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'border-[#1E3A5F] dark:border-[#7BA3D6] text-[#1E3A5F] dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-[#334155]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{tab.label}</span>
            <span className="inline sm:hidden">{tab.shortLabel}</span>
            {tab.id === 'report' && issueBadgeCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded text-[11px] font-semibold tabular-nums ${
                  auditReport.summaryStats.critical > 0
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {issueBadgeCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
