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
    <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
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
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};
