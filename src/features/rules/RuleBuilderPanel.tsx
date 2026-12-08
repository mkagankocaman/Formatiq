import React, { Suspense, lazy, useMemo, useState } from 'react';
import { BookMarked, PanelLeftClose, X, Check, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { countActiveRules } from '../../core/rules/ruleCompiler';
import { AccordionCategory } from './components/CollapsibleSection';
import { detectMatchingAcademicPreset } from './presets/academicPresets';
import { PageSetupRules } from './components/PageSetupRules';
import { TypographyRules } from './components/TypographyRules';
import { HeadingRules } from './components/HeadingRules';
import { NumberingRules } from './components/NumberingRules';
import { VisualsRules } from './components/VisualsRules';
import { WordLimitRules } from './components/WordLimitRules';

// Lazy-load the collapsed presets panel and BYOK AI importer so initial load stays well under Vite's 500 kB chunk limit.
const LazyAcademicPresetsPanel = lazy(() =>
  import('./components/AcademicPresetsPanel').then((module) => ({
    default: module.AcademicPresetsPanel,
  }))
);

const LazyAiGuideRuleImporter = lazy(() =>
  import('./components/AiGuideRuleImporter').then((module) => ({
    default: module.AiGuideRuleImporter,
  }))
);

export const RuleBuilderPanel: React.FC = () => {
  const {
    ruleForm,
    setRuleForm,
    resetRuleForm,
    setIsRulePanelOpen,
    setIsDesktopRulePanelCollapsed,
  } = useDocumentStore();
  const activeCount = countActiveRules(ruleForm);

  // All rule sections start collapsed by default; active indicator dots surface populated categories.
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    presets: false,
    aiGuide: false,
    pageSetup: false,
    typography: false,
    headings: false,
    numbering: false,
    visuals: false,
    wordLimits: false,
  });

  const matchedPreset = useMemo(
    () => detectMatchingAcademicPreset(ruleForm),
    [ruleForm]
  );

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hasPageSetupRule =
    ruleForm.paperSize !== '' ||
    ruleForm.orientation !== '' ||
    ruleForm.marginTopMm !== '' ||
    ruleForm.marginBottomMm !== '' ||
    ruleForm.marginLeftMm !== '' ||
    ruleForm.marginRightMm !== '' ||
    ruleForm.marginHeaderMm !== '' ||
    ruleForm.marginFooterMm !== '' ||
    ruleForm.marginGutterMm !== '';

  const hasTypographyRule =
    (Array.isArray(ruleForm.fontSizePairs) &&
      ruleForm.fontSizePairs.some(
        (pair) => pair.fontFamily.trim() !== '' || pair.sizePt !== ''
      )) ||
    ruleForm.allowedFonts.length > 0 ||
    ruleForm.fontSizePt !== '' ||
    ruleForm.lineSpacing !== '' ||
    ruleForm.spaceBeforePt !== '' ||
    ruleForm.spaceAfterPt !== '' ||
    ruleForm.firstLineIndentCm !== '' ||
    ruleForm.alignment !== '' ||
    ruleForm.footnoteFontSizePt !== '' ||
    ruleForm.footnoteLineSpacing !== '';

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
        {/* Hazır Akademik Şablonlar */}
        <AccordionCategory
          id="presets"
          isOpen={Boolean(openSections.presets)}
          onToggle={() => toggleSection('presets')}
          badge={<BookMarked className="w-3.5 h-3.5 text-[#1E3A5F] dark:text-[#7BA3D6]" />}
          title="Hazır Akademik Şablonlar"
          hasActiveIndicator={Boolean(matchedPreset)}
        >
          <Suspense
            fallback={
              <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/70 dark:bg-[#161D2B]/55 p-3 text-xs text-slate-500 dark:text-slate-400">
                Akademik şablonlar yükleniyor...
              </div>
            }
          >
            <LazyAcademicPresetsPanel
              currentForm={ruleForm}
              onApplyPreset={(presetForm) => setRuleForm(() => presetForm)}
            />
          </Suspense>
        </AccordionCategory>

        {/* AI Yazım Kılavuzu Okuyucu */}
        <AccordionCategory
          id="aiGuide"
          isOpen={Boolean(openSections.aiGuide)}
          onToggle={() => toggleSection('aiGuide')}
          badge={<Sparkles className="w-3.5 h-3.5 text-[#1E3A5F] dark:text-[#7BA3D6]" />}
          title="Kılavuzdan Otomatik Doldur (AI)"
        >
          <Suspense
            fallback={
              <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/70 dark:bg-[#161D2B]/55 p-3 text-xs text-slate-500 dark:text-slate-400">
                AI kılavuz okuyucu yükleniyor...
              </div>
            }
          >
            <LazyAiGuideRuleImporter onApplyRuleForm={setRuleForm} />
          </Suspense>
        </AccordionCategory>

        {/* 1. Sayfa Yapısı */}
        <AccordionCategory
          id="pageSetup"
          isOpen={Boolean(openSections.pageSetup)}
          onToggle={() => toggleSection('pageSetup')}
          badge={<span className="text-xs font-mono text-slate-400 dark:text-slate-500">01</span>}
          title="Sayfa Yapısı ve Boşluklar"
          hasActiveIndicator={hasPageSetupRule}
        >
          <PageSetupRules form={ruleForm} onChange={setRuleForm} />
        </AccordionCategory>

        {/* 2. Gövde Tipografisi */}
        <AccordionCategory
          id="typography"
          isOpen={Boolean(openSections.typography)}
          onToggle={() => toggleSection('typography')}
          badge={<span className="text-xs font-mono text-slate-400 dark:text-slate-500">02</span>}
          title="Gövde Tipografisi ve Dipnot"
          hasActiveIndicator={hasTypographyRule}
        >
          <TypographyRules form={ruleForm} onChange={setRuleForm} />
        </AccordionCategory>

        {/* 3. Başlıklar */}
        <AccordionCategory
          id="headings"
          isOpen={Boolean(openSections.headings)}
          onToggle={() => toggleSection('headings')}
          badge={<span className="text-xs font-mono text-slate-400 dark:text-slate-500">03</span>}
          title="Başlık Formatları (H1–H4)"
          hasActiveIndicator={ruleForm.headingsEnabled}
        >
          <HeadingRules form={ruleForm} onChange={setRuleForm} />
        </AccordionCategory>

        {/* 4. Sayfa Numaralandırma */}
        <AccordionCategory
          id="numbering"
          isOpen={Boolean(openSections.numbering)}
          onToggle={() => toggleSection('numbering')}
          badge={<span className="text-xs font-mono text-slate-400 dark:text-slate-500">04</span>}
          title="Sayfa Numaralandırma"
          hasActiveIndicator={ruleForm.pageNumberingEnabled}
        >
          <NumberingRules form={ruleForm} onChange={setRuleForm} />
        </AccordionCategory>

        {/* 5. Tablo, Şekil & Alıntı */}
        <AccordionCategory
          id="visuals"
          isOpen={Boolean(openSections.visuals)}
          onToggle={() => toggleSection('visuals')}
          badge={<span className="text-xs font-mono text-slate-400 dark:text-slate-500">05</span>}
          title="Tablo, Şekil ve Blok Alıntı"
          hasActiveIndicator={ruleForm.visualsEnabled}
        >
          <VisualsRules form={ruleForm} onChange={setRuleForm} />
        </AccordionCategory>

        {/* 6. Kelime Sınırı */}
        <AccordionCategory
          id="wordLimits"
          isOpen={Boolean(openSections.wordLimits)}
          onToggle={() => toggleSection('wordLimits')}
          badge={<span className="text-xs font-mono text-slate-400 dark:text-slate-500">06</span>}
          title="Kelime Sınırı"
          hasActiveIndicator={ruleForm.wordLimitEnabled}
        >
          <WordLimitRules form={ruleForm} onChange={setRuleForm} />
        </AccordionCategory>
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
