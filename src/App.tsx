import React, { useState, startTransition } from 'react';
import { motion } from 'motion/react';
import { Navbar, Footer } from './components/layout';
import { ThesisAuditView } from './features/audit';
import { InstituteGuideLibrary, InstituteSelectorModal } from './features/library';
import { SampleThesesView } from './features/samples';
import { LegalModal } from './features/legal';
import { InstituteRules, SampleDocument } from './types/thesis';
import { ALL_INSTITUTES } from './data/instituteRules';

export default function App() {
  const [activeTab, setActiveTab] = useState<'audit' | 'library' | 'samples'>('audit');
  const [selectedInstitute, setSelectedInstitute] = useState<InstituteRules | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | undefined>(undefined);
  const [isInstituteModalOpen, setIsInstituteModalOpen] = useState<boolean>(false);
  const [isLegalModalOpen, setIsLegalModalOpen] = useState<boolean>(false);
  const [activeLegalDocId, setActiveLegalDocId] = useState<'kvkk' | 'privacy' | 'terms' | 'disclaimer'>('kvkk');

  const openLegalModal = (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer' = 'kvkk') => {
    setActiveLegalDocId(docId);
    setIsLegalModalOpen(true);
  };

  const handleTabChange = (newTab: 'audit' | 'library' | 'samples') => {
    if (newTab !== activeTab) {
      startTransition(() => {
        setActiveTab(newTab);
      });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const handleSelectInstitute = (rules: InstituteRules) => {
    setSelectedInstitute(rules);
    handleTabChange('audit');
  };

  const handleViewInstituteInLibrary = (rules: InstituteRules) => {
    setSelectedInstitute(rules);
    handleTabChange('library');
    setTimeout(() => {
      const el = document.getElementById('institute-guide-details');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleSelectSampleForAudit = (sample: SampleDocument) => {
    const matchedRules = ALL_INSTITUTES[sample.universityId];
    if (matchedRules) {
      setSelectedInstitute(matchedRules);
    }
    setActiveSampleId(sample.id);
    handleTabChange('audit');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] font-sans selection:bg-blue-600 dark:selection:bg-blue-500 selection:text-white flex flex-col overflow-x-clip transition-colors duration-200">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        selectedInstitute={selectedInstitute}
        onOpenInstituteModal={() => setIsInstituteModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
        <div className={`w-full ${activeTab === 'audit' ? 'block' : 'hidden'}`}>
          <motion.div
            animate={activeTab === 'audit' ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
            initial={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <ThesisAuditView
              selectedInstitute={selectedInstitute}
              onOpenInstituteModal={() => setIsInstituteModalOpen(true)}
              activeSampleId={activeSampleId}
              onOpenLegal={openLegalModal}
              onNavigateToAudit={() => handleTabChange('audit')}
              onSelectSample={handleSelectSampleForAudit}
            />
          </motion.div>
        </div>

        <div className={`w-full ${activeTab === 'library' ? 'block' : 'hidden'}`}>
          <motion.div
            animate={activeTab === 'library' ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
            initial={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <InstituteGuideLibrary
              onSelectInstitute={handleSelectInstitute}
              selectedInstituteId={selectedInstitute?.institute_metadata.id}
              onOpenLegal={openLegalModal}
            />
          </motion.div>
        </div>

        <div className={`w-full ${activeTab === 'samples' ? 'block' : 'hidden'}`}>
          <motion.div
            animate={activeTab === 'samples' ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
            initial={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <SampleThesesView
              onSelectSample={handleSelectSampleForAudit}
              onOpenLegal={openLegalModal}
            />
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <Footer onOpenLegal={openLegalModal} />

      {/* Institute Selector Modal */}
      <InstituteSelectorModal
        isOpen={isInstituteModalOpen}
        onClose={() => setIsInstituteModalOpen(false)}
        selectedInstitute={selectedInstitute}
        onSelectInstitute={handleSelectInstitute}
        onViewDetailedGuide={handleViewInstituteInLibrary}
      />

      {/* Legal & KVKK Modal */}
      <LegalModal
        isOpen={isLegalModalOpen}
        onClose={() => setIsLegalModalOpen(false)}
        activeDocId={activeLegalDocId}
      />
    </div>
  );
}
