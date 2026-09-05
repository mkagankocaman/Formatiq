import React, { useRef } from 'react';
import { Upload, Loader2, ShieldCheck, Building2, Sparkles, ArrowRight } from 'lucide-react';

export interface DocumentUploadAreaProps {
  isUploading: boolean;
  onFileUpload: (file: File) => void;
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
  onSelectDemoSample?: () => void;
}

export const DocumentUploadArea: React.FC<DocumentUploadAreaProps> = ({
  isUploading,
  onFileUpload,
  onOpenLegal,
  onSelectDemoSample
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
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center transition-all cursor-pointer relative overflow-hidden group select-none ${
          isDragOver
            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 bg-slate-50/60 dark:bg-slate-950/50 hover:bg-blue-50/30 dark:hover:bg-blue-950/20'
        }`}
      >
        <input
          id="thesis-file-input"
          ref={fileInputRef}
          type="file"
          accept=".docx,.DOCX,.txt,.TXT,.md,.MD"
          onChange={handleInputChange}
          className="hidden"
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
                : isDragOver
                ? 'Dosyayı Buraya Bırakın'
                : 'Word Dosyasını Buraya Sürükleyin veya Tıklayın'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              .docx veya .txt formatındaki tezinizi yükleyin
            </p>
          </div>
        </div>
      </div>

      {/* 1-Click Demo Thesis CTA Banner */}
      {onSelectDemoSample && (
        <div className="bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-slate-50/80 dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-slate-900/40 border border-blue-200/80 dark:border-blue-800/60 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-2xs transition-all hover:border-blue-400 dark:hover:border-blue-700">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5 sm:mt-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  İstanbul Üniversitesi SBE Resmi Tez Şablonu
                </span>
                <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-700 dark:text-blue-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                  <Sparkles className="w-2.5 h-2.5 text-blue-600 dark:text-blue-300" />
                  Örnek Belge
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 leading-normal">
                Hazırda teziniz yoksa, resmi .docx şablonu ve enstitü kuralları ile denetim motorunu hemen test edin.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSelectDemoSample}
            disabled={isUploading}
            className="w-full sm:w-auto shrink-0 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-all duration-150 ease-out flex items-center justify-center gap-2 cursor-pointer hover:scale-102 active:scale-98 disabled:pointer-events-none group"
          >
            <span>Resmi Şablon ile Hemen Test Et</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
          </button>
        </div>
      )}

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
