import React, { useRef } from 'react';
import { Upload, Loader2, AlertCircle, X } from 'lucide-react';
import type { UploadPhase } from '../../../store/useDocumentStore';
import { pickLang, useLanguage } from '../../../i18n';

export interface DocumentUploadAreaProps {
  isUploading: boolean;
  uploadPhase?: UploadPhase;
  onFileUpload: (file: File) => void;
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
  errorMessage?: string | null;
  onClearError?: () => void;
}

export const DocumentUploadArea: React.FC<DocumentUploadAreaProps> = ({
  isUploading,
  uploadPhase = 'idle',
  onFileUpload,
  onOpenLegal,
  errorMessage,
  onClearError,
}) => {
  const { resolvedLanguage: lang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = React.useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isUploading) return;
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file);
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (isUploading) return;
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDropzoneClick = () => {
    if (isUploading) return;
    fileInputRef.current?.click();
  };

  const statusTitle = isUploading
    ? uploadPhase === 'analyzing'
      ? pickLang(lang, 'Belge işleniyor...', 'Analyzing document...')
      : pickLang(lang, 'Belge yükleniyor...', 'Uploading document...')
    : isDragOver
    ? pickLang(lang, 'Dosyayı bırakın', 'Drop file here')
    : pickLang(lang, 'Belge seçmek için dokunun', 'Click or drop a document');

  const statusSubtext = isUploading
    ? uploadPhase === 'analyzing'
      ? pickLang(
          lang,
          'Sayfa düzeni, yazı tipleri ve kurallar inceleniyor',
          'Inspecting page layout, typography, and formatting rules'
        )
      : pickLang(lang, 'Dosya yerel belleğe aktarılıyor', 'Loading file into local browser memory')
    : 'Microsoft Word (.docx)';

  return (
    <div className="max-w-xl mx-auto w-full pt-4 sm:pt-12 space-y-4">
      <div className="space-y-1.5 text-center px-2">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {pickLang(lang, 'Word belgesi yükleyin', 'Upload a Word document')}
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {pickLang(
            lang,
            'Kurallar panelinden belirlediğiniz ölçütlere göre `.docx` belgenizi denetleyin ve otomatik düzeltin.',
            'Audit and automatically fix your .docx document against the rules configured in the Rules panel.'
          )}
        </p>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 px-3.5 py-3 flex items-start gap-2.5 text-left"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="text-[13px] text-rose-800 dark:text-rose-200 leading-relaxed flex-1">
            {errorMessage}
          </p>
          {onClearError && (
            <button
              type="button"
              onClick={onClearError}
              aria-label={t.common.closeAlertAria}
              className="w-6 h-6 -mr-1 -mt-0.5 rounded inline-flex items-center justify-center text-rose-500 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-200 hover:bg-rose-100/80 dark:hover:bg-rose-900/40 cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Dropzone */}
      <div
        onClick={handleDropzoneClick}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        aria-busy={isUploading}
        aria-disabled={isUploading}
        className={`rounded-lg border border-dashed px-5 py-10 sm:p-12 text-center transition-colors select-none ${
          isUploading
            ? 'border-[#1E3A5F]/40 bg-[#F3F5F8]/70 dark:border-[#3A6396]/60 dark:bg-[#161D2B] cursor-wait'
            : isDragOver
            ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04] dark:border-[#7BA3D6] dark:bg-[#284B7A]/15 cursor-pointer'
            : 'border-slate-300 dark:border-[#232D3F] bg-white dark:bg-[#111620] hover:border-[#1E3A5F]/50 dark:hover:border-[#3A6396]/70 hover:bg-[#F3F5F8]/70 dark:hover:bg-[#161D2B] cursor-pointer'
        }`}
      >
        <input
          id="document-file-input"
          ref={fileInputRef}
          type="file"
          disabled={isUploading}
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleInputChange}
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="w-12 h-12 rounded-lg border bg-[#1E3A5F]/[0.07] text-[#1E3A5F] border-[#1E3A5F]/15 dark:bg-[#284B7A]/20 dark:text-[#9FC0E6] dark:border-[#3A6396]/40 flex items-center justify-center">
            {isUploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {statusTitle}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {statusSubtext}
            </p>
          </div>
        </div>
      </div>

      {/* Subtle Local Processing Line */}
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-400 dark:text-slate-500">
        <span>
          {pickLang(
            lang,
            'Tüm işlemler cihazınızda yerel yapılır',
            'All processing runs locally on your device'
          )}
        </span>
        {onOpenLegal && (
          <>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('kvkk')}
              className="py-1 hover:text-slate-700 dark:hover:text-slate-300 underline underline-offset-2 cursor-pointer transition-colors"
            >
              {pickLang(lang, 'KVKK & Gizlilik', 'Privacy & Data Protection')}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
