import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Shield } from 'lucide-react';
import { getLegalDocuments, LegalDocId, LegalDocument } from '../../data/legalDocuments';
import { Button } from '../../components/ui/Button';
import { useLanguage } from '../../i18n';
import { LegalTabsNav, LegalDocViewer } from './components';

export type { LegalDocId };

export interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDocId?: LegalDocId;
  onSelectDocId?: (docId: LegalDocId) => void;
  defaultDocId?: LegalDocId;
  initialTab?: LegalDocId;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  onClose,
  activeDocId,
  onSelectDocId,
  defaultDocId,
  initialTab,
}) => {
  const { resolvedLanguage, t } = useLanguage();
  const titleId = useId();
  const [uncontrolledTab, setUncontrolledTab] = useState<LegalDocId>(
    defaultDocId || initialTab || 'kvkk'
  );
  const activeTab: LegalDocId = activeDocId ?? uncontrolledTab;

  const handleTabChange = (nextId: string) => {
    const docId = nextId as LegalDocId;
    onSelectDocId?.(docId);
    if (activeDocId === undefined) {
      setUncontrolledTab(docId);
    }
  };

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

  const legalDocs = getLegalDocuments(resolvedLanguage);
  const activeDoc: LegalDocument = legalDocs[activeTab] || legalDocs.kvkk;

  if (typeof document === 'undefined' || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-white dark:bg-zinc-950 border-t sm:border border-zinc-200 dark:border-zinc-800 rounded-t-xl sm:rounded-lg w-full max-w-2xl shadow-xl overflow-hidden flex flex-col max-h-[90dvh] sm:max-h-[86vh] text-zinc-900 dark:text-zinc-100"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0" />
            <div className="min-w-0">
              <h3
                id={titleId}
                className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate"
              >
                {t.legal.modalTitle}
              </h3>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon-md"
            onClick={onClose}
            title={t.legal.closeTitle}
            aria-label={t.legal.closeAria}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Tabs */}
        <LegalTabsNav activeTab={activeTab} onTabChange={handleTabChange} />

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-y-contain flex-1">
          <LegalDocViewer document={activeDoc} />
        </div>

        {/* Footer */}
        <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 flex items-center justify-between shrink-0">
          <span className="text-xs text-zinc-400 dark:text-zinc-500">
            {t.legal.footerBrand}
          </span>
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            {t.legal.closeButton}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};
