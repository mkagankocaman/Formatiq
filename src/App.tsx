import React, { useState } from 'react';
import { PanelLeftOpen } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Navbar, Footer } from './components/layout';
import { RuleBuilderPanel } from './features/rules';
import { DocumentAuditView } from './features/audit';
import { LegalModal } from './features/legal';
import { useDocumentStore } from './store/useDocumentStore';
import { countActiveRules } from './core/rules/ruleCompiler';

export default function App() {
  const {
    ruleForm,
    isRulePanelOpen,
    isDesktopRulePanelCollapsed,
    setIsDesktopRulePanelCollapsed,
  } = useDocumentStore();
  const [isLegalModalOpen, setIsLegalModalOpen] = useState<boolean>(false);
  const [activeLegalDocId, setActiveLegalDocId] = useState<'kvkk' | 'privacy' | 'terms' | 'disclaimer'>('kvkk');

  const activeCount = countActiveRules(ruleForm);

  const openLegalModal = (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer' = 'kvkk') => {
    setActiveLegalDocId(docId);
    setIsLegalModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 font-sans flex flex-col">
      {/* 1. Üst Bar */}
      <Navbar onOpenLegal={openLegalModal} />

      {/* 2. Studio Çalışma Alanı */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        {/* Masaüstü Sol Panel: Sabit iç genişlik + eşzamanlı akıcı genişlik animasyonu (0 layout reflow) */}
        <div
          aria-hidden={isDesktopRulePanelCollapsed}
          className={`hidden md:block flex-shrink-0 overflow-hidden h-[calc(100dvh-3rem)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] ${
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
          title="Kural Panelini Aç"
          aria-label="Kural Panelini Aç"
          tabIndex={isDesktopRulePanelCollapsed ? 0 : -1}
          className={`hidden md:inline-flex items-center gap-1.5 fixed left-3 top-[3.75rem] z-30 h-8 px-2.5 rounded-md bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 hover:text-zinc-900 dark:hover:text-white shadow-sm text-xs font-medium cursor-pointer transition-[opacity,transform,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDesktopRulePanelCollapsed
              ? 'opacity-100 translate-x-0 delay-100'
              : 'opacity-0 -translate-x-3 pointer-events-none'
          }`}
        >
          <PanelLeftOpen className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
          <span>Kurallar</span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-[10px] font-semibold tabular-nums">
              {activeCount}
            </span>
          )}
        </button>

        {/* Mobil Tam Ekran Kural Görünümü */}
        <AnimatePresence>
          {isRulePanelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden fixed inset-x-0 bottom-0 top-12 z-30 bg-white dark:bg-zinc-950 flex flex-col"
            >
              <RuleBuilderPanel />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sağ Çalışma Alanı: Sol panel küçülüp büyüdükçe akıcı şekilde eşzamanlı genişler/daralır */}
        <main className="flex-1 flex flex-col min-w-0 h-[calc(100dvh-3rem)] overflow-y-auto">
          <div className="min-h-[calc(100dvh-3rem)] flex-none flex flex-col">
            <DocumentAuditView onOpenLegal={openLegalModal} />
          </div>
          <Footer onOpenLegal={openLegalModal} />
        </main>
      </div>

      {/* 3. Gizlilik & Yasal Bilgilendirme Modalı */}
      <LegalModal
        isOpen={isLegalModalOpen}
        onClose={() => setIsLegalModalOpen(false)}
        defaultDocId={activeLegalDocId}
      />
    </div>
  );
}
