import React, { useRef } from 'react';
import { Upload, Loader2, ShieldCheck } from 'lucide-react';

export interface DocumentUploadAreaProps {
  isUploading: boolean;
  onFileUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const DocumentUploadArea: React.FC<DocumentUploadAreaProps> = ({
  isUploading,
  onFileUpload,
  onOpenLegal
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
      <div className="text-center max-w-xl mx-auto space-y-1">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          Tez Dosyanızı Yükleyin
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Microsoft Word (.docx) dosyanızdaki sayfa marjları, yazı tipleri, puntolar, satır
          aralıkları ve başlıklar doğrudan okunarak denetlenir.
        </p>
      </div>

      {/* Upload Drag & Drop Box */}
      <div
        onClick={() => fileInputRef.current?.click()}
        className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-2xl p-8 sm:p-10 text-center bg-slate-50/60 dark:bg-slate-950/50 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-all cursor-pointer relative overflow-hidden group select-none"
      >
        <input
          id="thesis-file-input"
          ref={fileInputRef}
          type="file"
          accept=".docx,.txt,.md"
          onChange={onFileUpload}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
        />
        <div className="flex flex-col items-center justify-center space-y-3 pointer-events-none">
          <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
            {isUploading ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : (
              <Upload className="w-7 h-7" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {isUploading
                ? 'Tez Dosyası Ayrıştırılıyor...'
                : 'Word Dosyasını Buraya Sürükleyin veya Tıklayın'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              .docx veya .txt formatındaki tezinizi yükleyin
            </p>
          </div>
        </div>
      </div>

      {/* Privacy & Academic Safety Assurance Banner */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-950/80 rounded-xl border border-slate-200/90 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <span className="text-[11px] leading-tight">
            <strong>Gizlilik Güvencesi:</strong> Teziniz güvenli oturum belleğinde incelenir ve asla 3.
            şahıslarla paylaşılmaz.
          </span>
        </div>
        <div className="flex items-center space-x-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
          <button
            type="button"
            onClick={() => onOpenLegal?.('kvkk')}
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer underline"
          >
            KVKK Detayı
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onOpenLegal?.('privacy')}
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer underline"
          >
            Gizlilik Sözleşmesi
          </button>
        </div>
      </div>
    </div>
  );
};
