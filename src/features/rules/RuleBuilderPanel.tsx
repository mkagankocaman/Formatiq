import React, { useState } from 'react';
import { PanelLeftClose, X, Check, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { countActiveRules } from '../../core/rules/ruleCompiler';
import { PageSetupRules } from './components/PageSetupRules';
import { TypographyRules } from './components/TypographyRules';
import { HeadingRules } from './components/HeadingRules';
import { NumberingRules } from './components/NumberingRules';
import { VisualsRules } from './components/VisualsRules';
import { WordLimitRules } from './components/WordLimitRules';

export const RuleBuilderPanel: React.FC = () => {
  const {
    ruleForm,
    setRuleForm,
    resetRuleForm,
    setIsRulePanelOpen,
    setIsDesktopRulePanelCollapsed,
  } = useDocumentStore();
  const activeCount = countActiveRules(ruleForm);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    pageSetup: true,
    typography: true,
    headings: false,
    numbering: false,
    visuals: false,
    wordLimits: false,
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-[#111620] md:border-r border-slate-200/90 dark:border-[#232D3F] w-full overflow-hidden">
      {/* Başlık */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/90 dark:border-[#232D3F] flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <SlidersHorizontal className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#141A23] dark:text-[#E6ECF5] leading-tight truncate">
              Kurallar
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  activeCount > 0 ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-slate-300 dark:bg-[#2A364B]'
                }`}
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {activeCount > 0 ? `${activeCount} kural aktif` : 'Kural girilmedi'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeCount > 0 && (
            <button
              type="button"
              onClick={resetRuleForm}
              title="Tüm kuralları temizle"
              className="h-9 px-3 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
            >
              Temizle
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsDesktopRulePanelCollapsed(true)}
            title="Kural panelini küçült"
            aria-label="Kural panelini küçült"
            className="hidden md:flex items-center justify-center w-8 h-8 text-slate-400 hover:text-[#141A23] hover:bg-[#F3F5F8] rounded-md transition-colors cursor-pointer dark:hover:text-[#E6ECF5] dark:hover:bg-[#161D2B]"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsRulePanelOpen(false)}
            aria-label="Kural Sayfasını Kapat"
            className="md:hidden w-10 h-10 flex items-center justify-center text-slate-500 hover:text-[#141A23] hover:bg-[#F3F5F8] rounded-md dark:text-slate-400 dark:hover:text-[#E6ECF5] dark:hover:bg-[#161D2B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Akordeon Bölümleri */}
      <div className="flex-1 overflow-y-auto overscroll-y-contain divide-y divide-slate-100 dark:divide-[#1D2636] px-4">
        {/* 1. Sayfa Yapısı */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('pageSetup')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">01</span>
              Sayfa Yapısı ve Boşluklar
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
                openSections.pageSetup ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openSections.pageSetup && (
            <div className="mt-1 pb-3">
              <PageSetupRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 2. Gövde Tipografisi */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('typography')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">02</span>
              Gövde Tipografisi ve Dipnot
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
                openSections.typography ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openSections.typography && (
            <div className="mt-1 pb-3">
              <TypographyRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 3. Başlıklar */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('headings')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">03</span>
              Başlık Formatları (H1–H4)
              {ruleForm.headingsEnabled && (
                <span className="h-2 w-2 rounded-full bg-[#1E3A5F] dark:bg-[#7BA3D6]" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
                openSections.headings ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openSections.headings && (
            <div className="mt-1 pb-3">
              <HeadingRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 4. Sayfa Numaralandırma */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('numbering')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">04</span>
              Sayfa Numaralandırma
              {ruleForm.pageNumberingEnabled && (
                <span className="h-2 w-2 rounded-full bg-[#1E3A5F] dark:bg-[#7BA3D6]" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
                openSections.numbering ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openSections.numbering && (
            <div className="mt-1 pb-3">
              <NumberingRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 5. Tablo, Şekil & Alıntı */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('visuals')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">05</span>
              Tablo, Şekil ve Blok Alıntı
              {ruleForm.visualsEnabled && (
                <span className="h-2 w-2 rounded-full bg-[#1E3A5F] dark:bg-[#7BA3D6]" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
                openSections.visuals ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openSections.visuals && (
            <div className="mt-1 pb-3">
              <VisualsRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 6. Kelime Sınırı */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('wordLimits')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">06</span>
              Kelime Sınırı
              {ruleForm.wordLimitEnabled && (
                <span className="h-2 w-2 rounded-full bg-[#1E3A5F] dark:bg-[#7BA3D6]" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
                openSections.wordLimits ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openSections.wordLimits && (
            <div className="mt-1 pb-3">
              <WordLimitRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>
      </div>

      {/* Alt Bilgi & Mobil Geri Dönüş */}
      <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/80 dark:bg-[#161D2B]/70 flex-shrink-0 space-y-2.5">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
          Boş bırakılan alanlar belgede denetlenmez ve değiştirilmez.
        </p>

        <button
          type="button"
          onClick={() => setIsRulePanelOpen(false)}
          className="md:hidden w-full h-11 px-4 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-[#284B7A] dark:hover:bg-[#315A91] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Check className="w-4 h-4" />
          <span>Belgeye Dön</span>
        </button>
      </div>
    </aside>
  );
};
