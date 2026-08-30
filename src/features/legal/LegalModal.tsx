import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShieldCheck } from 'lucide-react';
import { LEGAL_DOCUMENTS, LegalDocument } from '../../data/legalDocuments';
import { Button } from '../../components/ui/Button';
import { LegalTabsNav, LegalDocViewer } from './components';

export interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer';
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'kvkk'
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const activeDoc: LegalDocument = LEGAL_DOCUMENTS[activeTab] || LEGAL_DOCUMENTS.kvkk;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="legal-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="legal-modal-content"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-slate-800 dark:text-slate-100"
          >
            {/* Modal Header */}
            <div className="px-4 py-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 shadow-2xs">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate leading-tight">
                    Yasal Bilgilendirme & Gizlilik Merkezi
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                    KVKK, Gizlilik Politikası, Kullanım Şartları ve Sorumluluk Reddi
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon-xs"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                title="Kapat (ESC)"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Scrollable Tabs Nav */}
            <LegalTabsNav activeTab={activeTab} onTabChange={setActiveTab} />

            {/* Modal Content */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 bg-white dark:bg-slate-900">
              <LegalDocViewer document={activeDoc} />
            </div>

            {/* Modal Footer */}
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between shrink-0">
              <span className="text-[10px] text-slate-400 dark:text-slate-500">
                Formatiq Akademik Tez Format Denetim Platformu
              </span>
              <Button type="button" variant="secondary" size="xs" onClick={onClose}>
                <span>Kapat</span>
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
