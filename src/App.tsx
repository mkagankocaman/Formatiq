import React, { useState } from 'react';
import { Navbar, Footer } from './components/layout';
import { RuleBuilderPanel } from './features/rules';
import { DocumentAuditView } from './features/audit';
import { LegalModal } from './features/legal';
import { useDocumentStore } from './store/useDocumentStore';

export default function App() {
  const { isRulePanelOpen, setIsRulePanelOpen } = useDocumentStore();
  const [isLegalModalOpen, setIsLegalModalOpen] = useState<boolean>(false);
  const [activeLegalDocId, setActiveLegalDocId] = useState<'kvkk' | 'privacy' | 'terms' | 'disclaimer'>('kvkk');

  const openLegalModal = (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer' = 'kvkk') => {
    setActiveLegalDocId(docId);
    setIsLegalModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] font-sans selection:bg-indigo-600 dark:selection:bg-indigo-500 selection:text-white flex flex-col transition-colors duration-200">
      {/* 1. Üst Navbar */}
      <Navbar onOpenLegal={openLegalModal} />

      {/* 2. Studio Çift Sütunlu Çalışma Alanı (Live Studio Layout) */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        {/* Sol Panel: Kural Tanımlayıcı (Masaüstü Sabit Sütun) */}
        <div className="hidden md:flex w-80 lg:w-96 flex-shrink-0 h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)]">
          <RuleBuilderPanel />
        </div>

        {/* Mobil Kural Çekmecesi (Drawer Overlay) */}
        {isRulePanelOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            {/* Karartma Arka Planı */}
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
              onClick={() => setIsRulePanelOpen(false)}
            />
            {/* Çekmece Gövdesi */}
            <div className="relative w-5/6 max-w-sm h-full bg-white dark:bg-slate-900 shadow-2xl z-10 flex flex-col">
              <RuleBuilderPanel />
            </div>
          </div>
        )}

        {/* Sağ Panel: Belge Yükleme, Önizleme ve Denetim Raporu */}
        <main className="flex-1 flex flex-col min-w-0 h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)] overflow-y-auto">
          <DocumentAuditView onOpenLegal={openLegalModal} />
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
