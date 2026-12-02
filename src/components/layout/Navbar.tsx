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
    <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-[#111620]/95 backdrop-blur-sm border-b border-slate-200/90 dark:border-[#232D3F] text-[#141A23] dark:text-[#E6ECF5] flex-shrink-0">
      <div className="px-3.5 sm:px-5 w-full h-full flex items-center justify-between gap-2.5">
        {/* Sol: Yalın Marka */}
        <div className="flex items-center gap-2.5 select-none min-w-0">
          <div className="w-8 h-8 rounded-md bg-[#1E3A5F] dark:bg-[#264A78] text-white ring-1 ring-inset ring-white/15 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <span className="font-semibold text-[15px] tracking-tight text-[#141A23] dark:text-[#E6ECF5] truncate">
            Formatiq
          </span>
        </div>

        {/* Sağ: Tekil Mobil Kurallar Butonu + İkon Gizlilik + Yazısız Tema Seçici */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleRulePanel}
            className={`md:hidden h-10 inline-flex items-center gap-1.5 px-3 rounded-md text-[13px] font-medium border transition-colors cursor-pointer ${
              isRulePanelOpen
                ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white border-[#1E3A5F] dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white dark:border-[#284B7A]'
                : 'bg-white dark:bg-[#161D2B] text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-[#232D3F] hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A]'
            }`}
            title={isRulePanelOpen ? 'Belge Görünümüne Dön' : 'Kuralları Yapılandır'}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{isRulePanelOpen ? 'Belgeye Dön' : 'Kurallar'}</span>
            {activeCount > 0 && (
              <span
                className={`h-5 min-w-[1.25rem] px-1 rounded text-[11px] flex items-center justify-center font-semibold tabular-nums ${
                  isRulePanelOpen
                    ? 'bg-white/20 text-white'
                    : 'bg-[#1E3A5F] text-white dark:bg-[#284B7A] dark:text-white'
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
              className="w-10 h-10 inline-flex items-center justify-center rounded-md bg-white dark:bg-[#161D2B] border border-slate-200/90 dark:border-[#232D3F] text-slate-500 hover:text-[#141A23] dark:text-slate-400 dark:hover:text-[#E6ECF5] hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] transition-colors cursor-pointer"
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
