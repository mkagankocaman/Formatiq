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
    <aside className="flex flex-col h-full bg-white dark:bg-zinc-950 md:border-r border-zinc-200 dark:border-zinc-800 w-full overflow-hidden">
      {/* Başlık */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <SlidersHorizontal className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-tight truncate">
              Kurallar
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  activeCount > 0 ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              />
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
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
              className="h-9 px-3 text-xs font-medium text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
            >
              Temizle
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsDesktopRulePanelCollapsed(true)}
            title="Kural panelini küçült"
            aria-label="Kural panelini küçült"
            className="hidden md:flex items-center justify-center w-8 h-8 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsRulePanelOpen(false)}
            aria-label="Kural Sayfasını Kapat"
            className="md:hidden w-10 h-10 flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-md dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Akordeon Bölümleri */}
      <div className="flex-1 overflow-y-auto overscroll-y-contain divide-y divide-zinc-100 dark:divide-zinc-900 px-4">
        {/* 1. Sayfa Yapısı */}
        <section className="py-1.5">
          <button
            type="button"
            onClick={() => toggleSection('pageSetup')}
            className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer"
          >
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500">01</span>
              Sayfa Yapısı ve Boşluklar
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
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
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500">02</span>
              Gövde Tipografisi ve Dipnot
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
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
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500">03</span>
              Başlık Formatları (H1–H4)
              {ruleForm.headingsEnabled && (
                <span className="h-2 w-2 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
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
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500">04</span>
              Sayfa Numaralandırma
              {ruleForm.pageNumberingEnabled && (
                <span className="h-2 w-2 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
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
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500">05</span>
              Tablo, Şekil ve Blok Alıntı
              {ruleForm.visualsEnabled && (
                <span className="h-2 w-2 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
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
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors flex items-center gap-2.5">
              <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500">06</span>
              Kelime Sınırı
              {ruleForm.wordLimitEnabled && (
                <span className="h-2 w-2 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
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
      <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/50 flex-shrink-0 space-y-2.5">
        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug">
          Boş bırakılan alanlar belgede denetlenmez ve değiştirilmez.
        </p>

        <button
          type="button"
          onClick={() => setIsRulePanelOpen(false)}
          className="md:hidden w-full h-11 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Check className="w-4 h-4" />
          <span>Belgeye Dön</span>
        </button>
      </div>
    </aside>
  );
};
