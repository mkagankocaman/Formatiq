import React from 'react';
import { getLegalDocuments, LegalDocument } from '../../../data/legalDocuments';
import { useLanguage } from '../../../i18n';

export interface LegalTabsNavProps {
  activeTab: string;
  onTabChange: (id: string) => void;
}

export const LegalTabsNav: React.FC<LegalTabsNavProps> = ({ activeTab, onTabChange }) => {
  const { resolvedLanguage, t } = useLanguage();
  const legalDocs = getLegalDocuments(resolvedLanguage);

  return (
    <div className="px-4 py-2 border-b border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/70 dark:bg-[#161D2B]/60 shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
      {Object.values(legalDocs).map((doc: LegalDocument) => {
        const isActive = activeTab === doc.id;
        const label = t.legal.tabTitles[doc.id] || doc.title;

        return (
          <button
            key={doc.id}
            type="button"
            onClick={() => onTabChange(doc.id)}
            className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
              isActive
                ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#1E283A] hover:text-[#141A23] dark:hover:text-[#E6ECF5]'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};
