import React from 'react';
import { LEGAL_DOCUMENTS, LegalDocument } from '../../../data/legalDocuments';

export interface LegalTabsNavProps {
  activeTab: string;
  onTabChange: (id: string) => void;
}

const TAB_SHORT_TITLES: Record<string, string> = {
  kvkk: 'KVKK Metni',
  privacy: 'Gizlilik Politikası',
  terms: 'Kullanım Şartları',
  disclaimer: 'Sorumluluk Reddi',
};

export const LegalTabsNav: React.FC<LegalTabsNavProps> = ({ activeTab, onTabChange }) => {
  return (
    <div className="px-4 py-2 border-b border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/70 dark:bg-[#161D2B]/60 shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
      {Object.values(LEGAL_DOCUMENTS).map((doc: LegalDocument) => {
        const isActive = activeTab === doc.id;
        const label = TAB_SHORT_TITLES[doc.id] || doc.title;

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
