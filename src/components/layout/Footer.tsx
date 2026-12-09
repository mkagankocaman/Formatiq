import React from 'react';
import { useLanguage } from '../../i18n';

export interface FooterProps {
  onOpenLegal: (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-xs text-slate-500 dark:text-slate-400 flex-shrink-0">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 text-[13px]">
            <span className="font-semibold text-[#141A23] dark:text-[#E6ECF5]">Formatiq</span>
            <span>·</span>
            <span>{t.footer.tagline}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px]">
            <button
              type="button"
              onClick={() => onOpenLegal('kvkk')}
              className="py-1.5 hover:text-[#1E3A5F] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer"
            >
              {t.footer.kvkk}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="py-1.5 hover:text-[#1E3A5F] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer"
            >
              {t.footer.privacy}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="py-1.5 hover:text-[#1E3A5F] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer"
            >
              {t.footer.terms}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('disclaimer')}
              className="py-1.5 hover:text-[#1E3A5F] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer"
            >
              {t.footer.disclaimer}
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-[#1D2636] pt-2.5 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 dark:text-slate-500 gap-1 text-center sm:text-left">
          <p>{t.footer.localNotice}</p>
          <p className="tabular-nums">
            © {new Date().getFullYear()} Formatiq
          </p>
        </div>
      </div>
    </footer>
  );
};
