import React, { Suspense, lazy, useState } from 'react';
import { PanelLeftOpen } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Navbar, Footer } from './components/layout';
import { RuleBuilderPanel } from './features/rules';
import { DocumentAuditView } from './features/audit';
import { useDocumentStore } from './store/useDocumentStore';
import { countActiveRules } from './core/rules/ruleCompiler';
import { useLanguage } from './i18n';

const LazyLegalModal = lazy(() =>
  import('./features/legal/LegalModal').then((module) => ({
    default: module.LegalModal,
  }))
);

export default function App() {
  const {
    ruleForm,
    isRulePanelOpen,
    isDesktopRulePanelCollapsed,
    setIsDesktopRulePanelCollapsed,
  } = useDocumentStore();
  const { t } = useLanguage();
  const [isLegalModalOpen, setIsLegalModalOpen] = useState<boolean>(false);
  const [activeLegalDocId, setActiveLegalDocId] = useState<'kvkk' | 'privacy' | 'terms' | 'disclaimer'>('kvkk');

  const activeCount = countActiveRules(ruleForm);

  const openLegalModal = (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer' = 'kvkk') => {
    setActiveLegalDocId(docId);
    setIsLegalModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0C1017] text-[#141A23] dark:text-[#E6ECF5] font-sans flex flex-col">
      {/* 1. Üst Bar */}
      <Navbar />

      {/* 2. Studio Çalışma Alanı */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        {/* Masaüstü Sol Panel: Sabit iç genişlik + eşzamanlı akıcı genişlik animasyonu (0 layout reflow) */}
        <div
          aria-hidden={isDesktopRulePanelCollapsed}
          className={`hidden md:block flex-shrink-0 overflow-hidden h-[calc(100dvh-3.5rem)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] ${
            isDesktopRulePanelCollapsed ? 'w-0' : 'w-80 lg:w-[21.5rem]'
          }`}
        >
          <div
            className={`w-80 lg:w-[21.5rem] h-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              isDesktopRulePanelCollapsed
                ? '-translate-x-5 opacity-0 pointer-events-none'
                : 'translate-x-0 opacity-100'
            }`}
          >
            <RuleBuilderPanel />
          </div>
        </div>

        {/* Masaüstü Sol Panel Geri Açma Butonu */}
        <button
          type="button"
          onClick={() => setIsDesktopRulePanelCollapsed(false)}
          title={t.navbar.desktopRulesOpenTitle}
          aria-label={t.navbar.desktopRulesOpenTitle}
          tabIndex={isDesktopRulePanelCollapsed ? 0 : -1}
          className={`hidden md:inline-flex items-center gap-1.5 fixed left-3 top-[4.25rem] z-30 h-9 px-3 rounded-md bg-white/95 dark:bg-[#111620]/95 backdrop-blur-sm border border-slate-200/90 dark:border-[#232D3F] text-slate-700 dark:text-slate-200 hover:border-[#1E3A5F]/40 dark:hover:border-[#6B93C6]/50 hover:text-[#141A23] dark:hover:text-white shadow-sm text-xs font-medium cursor-pointer transition-[opacity,transform,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDesktopRulePanelCollapsed
              ? 'opacity-100 translate-x-0 delay-100'
              : 'opacity-0 -translate-x-3 pointer-events-none'
          }`}
        >
          <PanelLeftOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span>{t.navbar.desktopRulesButton}</span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-[#1E3A5F] text-white dark:bg-[#284B7A] dark:text-white text-[10px] font-semibold tabular-nums">
              {activeCount}
            </span>
          )}
        </button>

        {/* Mobil Tam Ekran Kural Görünümü */}
        <AnimatePresence>
          {isRulePanelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden fixed inset-x-0 bottom-0 top-14 z-30 bg-white dark:bg-[#111620] flex flex-col"
            >
              <RuleBuilderPanel />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sağ Çalışma Alanı */}
        <main className="flex-1 flex flex-col min-w-0 h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-y-contain">
          <div className="min-h-[calc(100dvh-3.5rem)] flex-none flex flex-col">
            <DocumentAuditView onOpenLegal={openLegalModal} />
          </div>
          <Footer onOpenLegal={openLegalModal} />
        </main>
      </div>

      {/* 3. Gizlilik & Yasal Bilgilendirme Modalı (Lazy-loaded on open) */}
      {isLegalModalOpen && (
        <Suspense fallback={null}>
          <LazyLegalModal
            isOpen={isLegalModalOpen}
            onClose={() => setIsLegalModalOpen(false)}
            activeDocId={activeLegalDocId}
            onSelectDocId={setActiveLegalDocId}
          />
        </Suspense>
      )}
    </div>
  );
}
