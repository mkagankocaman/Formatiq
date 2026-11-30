import React, { useState } from 'react';
import { PanelLeftOpen } from 'lucide-react';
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
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] font-sans selection:bg-indigo-600 dark:selection:bg-indigo-500 selection:text-white flex flex-col transition-colors duration-200">
      {/* 1. Üst Navbar */}
      <Navbar onOpenLegal={openLegalModal} />

      {/* 2. Studio Çalışma Alanı */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        {/* Masaüstü Sol Panel: Küçültülmemişse sabit sütun olarak göster */}
        {!isDesktopRulePanelCollapsed && (
          <div className="hidden md:flex w-80 lg:w-96 flex-shrink-0 h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)]">
            <RuleBuilderPanel />
          </div>
        )}

        {/* Masaüstünde Sol Panel Küçültüldüğünde Geri Açma Butonu */}
        {isDesktopRulePanelCollapsed && (
          <button
            type="button"
            onClick={() => setIsDesktopRulePanelCollapsed(false)}
            title="Kural Panelini Aç"
            aria-label="Kural Panelini Aç"
            className="hidden md:flex items-center gap-2 fixed left-3 top-[4.75rem] z-30 px-3 py-2 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 shadow-md transition-all cursor-pointer text-xs font-bold"
          >
            <PanelLeftOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Kurallar</span>
            {activeCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                {activeCount}
              </span>
            )}
          </button>
        )}

        {/* Mobil Tam Ekran Kural Tanımlama Sayfası (Sağ/Sol ayrımı olmadan ekranı %100 kaplar) */}
        {isRulePanelOpen && (
          <div className="md:hidden fixed inset-x-0 bottom-0 top-14 sm:top-16 z-30 bg-white dark:bg-slate-900 flex flex-col">
            <RuleBuilderPanel />
          </div>
        )}

        {/* Sağ Çalışma Alanı: Tek dikey kaydırma alanı; Footer yalnızca aşağı kaydırılınca altta görünür */}
        <main className="flex-1 flex flex-col min-w-0 h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)] overflow-y-auto">
          <div className="min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] flex-none flex flex-col">
            <DocumentAuditView onOpenLegal={openLegalModal} />
          </div>
          <Footer onOpenLegal={openLegalModal} />
        </main>
      </div>

      {/* 3. Hukuki ve KVKK Bilgilendirme Modalı */}
      <LegalModal
        isOpen={isLegalModalOpen}
        onClose={() => setIsLegalModalOpen(false)}
        defaultDocId={activeLegalDocId}
      />
    </div>
  );
}
