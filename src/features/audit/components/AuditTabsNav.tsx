import React, { useRef, useState, useLayoutEffect } from 'react';
import { motion } from 'motion/react';
import { FileCheck2, BarChart3, FileText, Sliders } from 'lucide-react';
import { DocumentRules, AuditReportResult } from '../../../types/document';

export type MainWorkspaceTab = 'report' | 'metrics' | 'preview' | 'simulator';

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
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [tabPill, setTabPill] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  useLayoutEffect(() => {
    const el = tabButtonRefs.current[activeTab];
    if (el) {
      setTabPill({
        left: el.offsetLeft,
        top: el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight,
      });
    }
  }, [activeTab]);

  const tabs = [
    {
      id: 'report' as const,
      label: 'Denetim Raporu',
      shortLabel: 'Rapor',
      icon: FileCheck2,
    },
    {
      id: 'metrics' as const,
      label: 'Değerler & Ölçümler',
      shortLabel: 'Değerler',
      icon: BarChart3,
    },
    {
      id: 'preview' as const,
      label: 'Canlı Word (.docx)',
      shortLabel: 'Word (.docx)',
      icon: FileText,
    },
    {
      id: 'simulator' as const,
      label: 'Sayfa Simülatörü',
      shortLabel: 'Simülatör',
      icon: Sliders,
    },
  ];

  return (
    <div className="relative bg-slate-100/90 dark:bg-[#0F172A]/90 border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-1 sm:p-1.5 shadow-xs grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-1.5 w-full">
      {tabPill && (
        <motion.div
          className="absolute bg-indigo-600 dark:bg-indigo-500 rounded-xl shadow-xs shadow-indigo-500/20 pointer-events-none"
          initial={false}
          animate={{
            left: tabPill.left,
            top: tabPill.top,
            width: tabPill.width,
            height: tabPill.height,
          }}
          transition={{ type: 'spring', stiffness: 500, damping: 35, mass: 0.7 }}
          style={{ willChange: 'left, top, width, height', transform: 'translateZ(0)' }}
        />
      )}
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabButtonRefs.current[tab.id] = el;
            }}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className="relative z-10 py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1 sm:space-x-1.5 cursor-pointer select-none min-w-0 transition-colors"
          >
            <Icon
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors duration-150 shrink-0 ${
                isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            />
            <span
              className={`transition-colors duration-150 whitespace-nowrap truncate text-center leading-tight ${
                isActive
                  ? 'text-white font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="inline sm:hidden">{tab.shortLabel}</span>
            </span>
            {tab.id === 'report' &&
              rules &&
              rules.activeRuleCount > 0 &&
              auditReport.summaryStats.critical > 0 && (
                <span
                  className={`text-[9px] sm:text-[10px] px-1 sm:px-1.5 py-0.2 rounded-full font-extrabold transition-colors duration-150 shrink-0 ${
                    isActive
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                  }`}
                >
                  {auditReport.summaryStats.critical}
                </span>
              )}
          </button>
        );
      })}
    </div>
  );
};
