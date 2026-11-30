import React, { useRef } from 'react';
import { Upload, Loader2 } from 'lucide-react';

export interface DocumentUploadAreaProps {
  isUploading: boolean;
  onFileUpload: (file: File) => void;
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const DocumentUploadArea: React.FC<DocumentUploadAreaProps> = ({
  isUploading,
  onFileUpload,
  onOpenLegal,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = React.useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  return (
    <div className="max-w-xl mx-auto w-full pt-8 sm:pt-14 space-y-4">
      <div className="space-y-1 text-center">
        <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Word belgesi yükleyin
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Sol panelde tanımladığınız kurallara göre `.docx` belgenizi denetleyin ve otomatik düzeltin.
        </p>
      </div>

      {/* Dropzone */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`rounded-lg border border-dashed p-10 sm:p-12 text-center transition-colors cursor-pointer select-none ${
          isDragOver
            ? 'border-zinc-900 bg-zinc-100/80 dark:border-zinc-300 dark:bg-zinc-900'
            : 'border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 hover:border-zinc-400 dark:hover:border-zinc-700 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40'
        }`}
      >
        <input
          id="document-file-input"
          ref={fileInputRef}
          type="file"
          accept=".docx,.DOCX,.txt,.TXT,.md,.MD"
          onChange={handleInputChange}
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center gap-2.5 pointer-events-none">
          <div className="w-10 h-10 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 flex items-center justify-center">
            {isUploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-0.5">
            <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
              {isUploading
                ? 'Belge okunuyor...'
                : isDragOver
                ? 'Dosyayı bırakın'
                : 'Dosya seçmek için tıklayın veya buraya sürükleyin'}
            </p>
            <p className="text-xs text-zinc-400 dark:text-zinc-500">
              Yalnızca Microsoft Word (.docx)
            </p>
          </div>
        </div>
      </div>

      {/* Subtle Local Processing Line */}
      <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-400 dark:text-zinc-500">
        <span>Tüm işlemler tarayıcınızda yerel olarak yapılır</span>
        {onOpenLegal && (
          <>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('kvkk')}
              className="hover:text-zinc-700 dark:hover:text-zinc-300 underline underline-offset-2 cursor-pointer transition-colors"
            >
              KVKK & Gizlilik
            </button>
          </>
        )}
      </div>
    </div>
  );
};
