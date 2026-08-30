import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Scale, Lock, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { LEGAL_DOCUMENTS, LegalDocument } from '../../../data/legalDocuments';
import { Button } from '../../../components/ui/Button';

export interface LegalTabsNavProps {
  activeTab: string;
  onTabChange: (id: string) => void;
}

const TAB_ICONS: Record<string, React.ReactNode> = {
  kvkk: <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />,
  terms: <Scale className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
  privacy: <Lock className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />,
  disclaimer: <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
};

const TAB_SHORT_TITLES: Record<string, string> = {
  kvkk: 'KVKK Metni',
  privacy: 'Gizlilik Politikası',
  terms: 'Kullanım Şartları',
  disclaimer: 'Sorumluluk Reddi'
};

export const LegalTabsNav: React.FC<LegalTabsNavProps> = ({ activeTab, onTabChange }) => {
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [checkScroll]);

  const scrollTabs = (direction: 'left' | 'right') => {
    const el = tabsScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === 'left' ? -120 : 120, behavior: 'smooth' });
    setTimeout(checkScroll, 200);
  };

  return (
    <div className="relative px-2 sm:px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 shrink-0 flex items-center">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollTabs('left')}
          className="absolute left-0.5 z-10 p-1 bg-white/90 dark:bg-slate-900/90 rounded-full shadow-xs border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      )}

      <div
        ref={tabsScrollRef}
        onScroll={checkScroll}
        className="flex space-x-1.5 overflow-x-auto no-scrollbar scroll-smooth w-full px-1"
      >
        {Object.values(LEGAL_DOCUMENTS).map((doc: LegalDocument) => {
          const isActive = activeTab === doc.id;
          const label = TAB_SHORT_TITLES[doc.id] || doc.title;

          return (
            <Button
              key={doc.id}
              variant={isActive ? 'secondary' : 'ghost'}
              size="xs"
              onClick={() => onTabChange(doc.id)}
              leftIcon={TAB_ICONS[doc.id]}
              className={`rounded-lg shrink-0 ${
                isActive
                  ? '!bg-white dark:!bg-slate-800 !text-slate-900 dark:!text-white font-bold !border-slate-300 dark:!border-slate-700 shadow-2xs'
                  : '!text-slate-600 dark:!text-slate-400 hover:!text-slate-900 dark:hover:!text-slate-200'
              }`}
            >
              <span>{label}</span>
            </Button>
          );
        })}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollTabs('right')}
          className="absolute right-0.5 z-10 p-1 bg-white/90 dark:bg-slate-900/90 rounded-full shadow-xs border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
