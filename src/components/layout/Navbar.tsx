import React from 'react';
import { FileCheck2, SlidersHorizontal, Shield } from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { countActiveRules } from '../../core/rules/ruleCompiler';
import { ThemeToggle } from '../ThemeToggle';

export interface NavbarProps {
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenLegal }) => {
  const { ruleForm, toggleRulePanel, isRulePanelOpen } = useDocumentStore();
  const activeCount = countActiveRules(ruleForm);

  return (
    <header className="sticky top-0 z-40 h-12 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 flex-shrink-0">
      <div className="px-4 sm:px-5 w-full h-full flex items-center justify-between gap-3">
        {/* Sol: Yalın Marka */}
        <div className="flex items-center gap-2.5 select-none min-w-0">
          <div className="w-7 h-7 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-semibold text-sm tracking-tight text-zinc-900 dark:text-zinc-100">
              Formatiq
            </span>
            <span className="text-xs text-zinc-400 dark:text-zinc-500 hidden sm:inline truncate">
              Word (.docx) Biçim Denetimi
            </span>
          </div>
        </div>

        {/* Sağ: Mobil Kurallar + İkon Gizlilik + Yazısız Tema Seçici */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleRulePanel}
            className={`md:hidden h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
              isRulePanelOpen
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
            title={isRulePanelOpen ? 'Belge Görünümüne Dön' : 'Kuralları Yapılandır'}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isRulePanelOpen ? 'Belgeye Dön' : 'Kurallar'}</span>
            {activeCount > 0 && (
              <span
                className={`h-4 min-w-[1rem] px-1 rounded text-[10px] flex items-center justify-center font-semibold tabular-nums ${
                  isRulePanelOpen
                    ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900'
                    : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                }`}
              >
                {activeCount}
              </span>
            )}
          </button>

          {onOpenLegal && (
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              title="Gizlilik ve KVKK"
              aria-label="Gizlilik ve KVKK"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4" />
            </button>
          )}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
