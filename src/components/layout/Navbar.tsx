import React from 'react';
import { FileCheck2, SlidersHorizontal } from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { countActiveRules } from '../../core/rules/ruleCompiler';
import { useLanguage } from '../../i18n';
import { LanguageToggle } from '../LanguageToggle';
import { ThemeToggle } from '../ThemeToggle';

export const Navbar: React.FC = () => {
  const { ruleForm, toggleRulePanel, isRulePanelOpen } = useDocumentStore();
  const { t } = useLanguage();
  const activeCount = countActiveRules(ruleForm);
  const rulesLabel = isRulePanelOpen ? t.navbar.rulesCloseLabel : t.navbar.rulesOpenLabel;

  return (
    <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-[#111620]/95 backdrop-blur-sm border-b border-slate-200/90 dark:border-[#232D3F] text-[#141A23] dark:text-[#E6ECF5] flex-shrink-0">
      <div className="px-3.5 sm:px-5 w-full h-full flex items-center justify-between gap-2.5">
        {/* Left: Brand + Mobile Rules Button */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2.5 select-none min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#1E3A5F] dark:bg-[#264A78] text-white ring-1 ring-inset ring-white/15 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-[#141A23] dark:text-[#E6ECF5] truncate">
              Formatiq
            </span>
          </div>

          <button
            type="button"
            onClick={toggleRulePanel}
            aria-label={rulesLabel}
            aria-expanded={isRulePanelOpen}
            title={rulesLabel}
            className={`md:hidden relative w-10 h-10 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer shrink-0 ${
              isRulePanelOpen
                ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white border-[#1E3A5F] dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:border-[#284B7A]'
                : 'bg-white dark:bg-[#161D2B] text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-[#232D3F] hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] hover:text-[#141A23] dark:hover:text-[#E6ECF5]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {activeCount > 0 && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-[#111620] ${
                  isRulePanelOpen
                    ? 'bg-emerald-500 text-white'
                    : 'bg-[#1E3A5F] text-white dark:bg-[#35639B] dark:text-white'
                }`}
              >
                {activeCount}
              </span>
            )}
          </button>
        </div>

        {/* Right: Language Toggle + Theme Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
