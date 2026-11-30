import React, { useState } from 'react';
import { PanelLeftClose, X, Check } from 'lucide-react';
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

  // Akordeon bölümlerinin açık/kapalı durumu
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
    <aside className="flex flex-col h-full bg-white dark:bg-slate-900 md:border-r border-slate-200 dark:border-slate-800 w-full overflow-hidden">
      {/* Panel Başlık Alanı */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">
              Kural Tanımlayıcı
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  activeCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeCount > 0 ? `${activeCount} kural aktif` : 'Kural girilmedi'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeCount > 0 && (
            <button
              type="button"
              onClick={resetRuleForm}
              title="Tüm kuralları temizle"
              className="px-2.5 py-1 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-md transition cursor-pointer dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              Temizle
            </button>
          )}

          {/* Masaüstünde sol paneli tamamen küçültme butonu */}
          <button
            type="button"
            onClick={() => setIsDesktopRulePanelCollapsed(true)}
            title="Kural panelini küçült"
            aria-label="Kural panelini küçült"
            className="hidden md:flex items-center justify-center p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer dark:hover:text-indigo-400 dark:hover:bg-slate-800"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>

          {/* Mobilde tam ekran kural sayfasını kapatma butonu */}
          <button
            type="button"
            onClick={() => setIsRulePanelOpen(false)}
            aria-label="Kural Sayfasını Kapat"
            className="md:hidden p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Akordeon Kural Bölümleri (Scrollable) */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 px-4 py-2 space-y-1">
        {/* 1. Sayfa Yapısı & Kenar Boşlukları */}
        <section className="pt-2 pb-3">
          <button
            type="button"
            onClick={() => toggleSection('pageSetup')}
            className="flex items-center justify-between w-full text-left py-1.5 group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-slate-500 text-[10px] font-bold dark:bg-slate-800 dark:text-slate-400">
                1
              </span>
              Sayfa Yapısı & Kenar Boşlukları
            </span>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                openSections.pageSetup ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {openSections.pageSetup && (
            <div className="mt-3">
              <PageSetupRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 2. Gövde Metni Tipografisi */}
        <section className="pt-3 pb-3">
          <button
            type="button"
            onClick={() => toggleSection('typography')}
            className="flex items-center justify-between w-full text-left py-1.5 group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-slate-500 text-[10px] font-bold dark:bg-slate-800 dark:text-slate-400">
                2
              </span>
              Gövde Metni Tipografisi
            </span>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                openSections.typography ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {openSections.typography && (
            <div className="mt-3">
              <TypographyRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 3. Başlık Formatları (H1 - H4) */}
        <section className="pt-3 pb-3">
          <button
            type="button"
            onClick={() => toggleSection('headings')}
            className="flex items-center justify-between w-full text-left py-1.5 group cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-slate-500 text-[10px] font-bold dark:bg-slate-800 dark:text-slate-400">
                3
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                Başlık Formatları (H1 - H4)
              </span>
              {ruleForm.headingsEnabled && (
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              )}
            </div>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                openSections.headings ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {openSections.headings && (
            <div className="mt-3">
              <HeadingRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 4. Sayfa Numaralandırma */}
        <section className="pt-3 pb-3">
          <button
            type="button"
            onClick={() => toggleSection('numbering')}
            className="flex items-center justify-between w-full text-left py-1.5 group cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-slate-500 text-[10px] font-bold dark:bg-slate-800 dark:text-slate-400">
                4
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                Sayfa Numaralandırma
              </span>
              {ruleForm.pageNumberingEnabled && (
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              )}
            </div>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                openSections.numbering ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {openSections.numbering && (
            <div className="mt-3">
              <NumberingRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 5. Görsel, Tablo & Blok Alıntı */}
        <section className="pt-3 pb-3">
          <button
            type="button"
            onClick={() => toggleSection('visuals')}
            className="flex items-center justify-between w-full text-left py-1.5 group cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-slate-500 text-[10px] font-bold dark:bg-slate-800 dark:text-slate-400">
                5
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                Tablo, Şekil & Alıntı Kuralları
              </span>
              {ruleForm.visualsEnabled && (
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              )}
            </div>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                openSections.visuals ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {openSections.visuals && (
            <div className="mt-3">
              <VisualsRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>

        {/* 6. Toplam Kelime Sınırı */}
        <section className="pt-3 pb-3">
          <button
            type="button"
            onClick={() => toggleSection('wordLimits')}
            className="flex items-center justify-between w-full text-left py-1.5 group cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-slate-500 text-[10px] font-bold dark:bg-slate-800 dark:text-slate-400">
                6
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                Toplam Kelime Sınırı
              </span>
              {ruleForm.wordLimitEnabled && (
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              )}
            </div>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                openSections.wordLimits ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {openSections.wordLimits && (
            <div className="mt-3">
              <WordLimitRules form={ruleForm} onChange={setRuleForm} />
            </div>
          )}
        </section>
      </div>

      {/* Alt Bilgi İpucu & Mobil Tam Ekran Geri Dönüş Butonu */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 flex-shrink-0 space-y-2.5">
        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <svg className="w-4 h-4 text-indigo-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Boş bırakılan alanlar belgede denetlenmez veya değiştirilmez.</span>
        </div>

        <button
          type="button"
          onClick={() => setIsRulePanelOpen(false)}
          className="md:hidden w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>Kuralları Uygula ve Belgeye Dön</span>
        </button>
      </div>
    </aside>
  );
};
