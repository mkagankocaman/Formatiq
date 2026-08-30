import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, FileText, CheckCircle2, Play, Download } from 'lucide-react';
import { SampleDocument, InstituteRules } from '../../../types/thesis';
import { ALL_INSTITUTES } from '../../../data/instituteRules';
import { Button } from '../../../components/ui/Button';
import { DocxDocumentViewer } from '../../viewer';

export interface SampleDocxPreviewModalProps {
  sample: SampleDocument | null;
  docxSource: Blob | string | null;
  onClose: () => void;
  onSelectSample: (sample: SampleDocument) => void;
  onDownloadDocx: (sample: SampleDocument) => void;
  isDownloading: boolean;
}

export const SampleDocxPreviewModal: React.FC<SampleDocxPreviewModalProps> = ({
  sample,
  docxSource,
  onClose,
  onSelectSample,
  onDownloadDocx,
  isDownloading
}) => {
  if (typeof document === 'undefined') return null;

  const matchedRules: InstituteRules | undefined = sample ? ALL_INSTITUTES[sample.universityId] : undefined;

  return createPortal(
    <AnimatePresence>
      {sample && (
        <motion.div
          key="sample-docx-preview-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="sample-docx-preview-content"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="px-4 py-3 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1e293b] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm truncate">
                    {sample.title} (.docx Önizlemesi)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {matchedRules?.institute_metadata.university} &bull; Orijinal Şablon
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onDownloadDocx(sample)}
                  isLoading={isDownloading}
                  leftIcon={!isDownloading ? <Download className="w-3.5 h-3.5" /> : undefined}
                  className="hidden sm:inline-flex"
                >
                  <span>İndir (.docx)</span>
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  onClick={() => {
                    onSelectSample(sample);
                    onClose();
                  }}
                  leftIcon={<Play className="w-3 h-3 fill-current" />}
                >
                  <span>Denetime Aktar</span>
                </Button>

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
            </div>

            {/* Docx Viewer Area */}
            <div className="p-2 sm:p-4 overflow-hidden flex-1 flex flex-col bg-slate-100/60 dark:bg-slate-950/80 min-h-0">
              {docxSource ? (
                <DocxDocumentViewer
                  fileOrUrlOrBuffer={docxSource}
                  fileName={`${sample.title}.docx`}
                  className="w-full h-full shadow-sm flex-1"
                  isActive={true}
                  autoStart={true}
                />
              ) : (
                <div className="flex items-center justify-center py-16 text-slate-400 text-xs">
                  Şablon yükleniyor...
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
