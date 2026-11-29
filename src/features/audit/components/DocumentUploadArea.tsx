import React, { useRef } from 'react';
import { Upload, Loader2, ShieldCheck } from 'lucide-react';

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
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
      <div className="text-center max-w-xl mx-auto space-y-1">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          Word Belgenizi Yükleyin
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Microsoft Word (.docx) belgenizdeki sayfa kenar boşlukları, yazı tipleri, puntolar,
          satır aralıkları ve başlıklar sol panelde belirlediğiniz kurallara göre anında denetlenir.
        </p>
      </div>

      {/* Upload Drag & Drop Box */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer relative overflow-hidden group select-none ${
          isDragOver
            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 bg-slate-50/60 dark:bg-slate-950/50 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20'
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
        <div className="flex flex-col items-center justify-center space-y-3 pointer-events-none">
          <div className="w-14 h-14 rounded-2xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
            {isUploading ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : (
              <Upload className="w-7 h-7" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {isUploading
                ? 'Belge Ayrıştırılıyor...'
                : isDragOver
                ? 'Dosyayı Buraya Bırakın'
                : 'Word Dosyasını (.docx) Buraya Sürükleyin veya Seçin'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Maksimum dosya boyutu sınırlaması yoktur • %100 Yerel İstemci Analizi
            </p>
          </div>
        </div>
      </div>

      {/* Privacy & Safety Assurance Banner */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-950/80 rounded-xl border border-slate-200/90 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <span className="text-[11px] leading-tight">
            <strong>%100 Yerel Güvence:</strong> Belgeniz hiçbir sunucuya yüklenmez, doğrudan tarayıcınızın Web Worker hafızasında işlenir.
          </span>
        </div>
        <div className="flex items-center space-x-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
          <button
            type="button"
            onClick={() => onOpenLegal?.('kvkk')}
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer underline"
          >
            KVKK Detayı
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onOpenLegal?.('privacy')}
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer underline"
          >
            Gizlilik Politikası
          </button>
        </div>
      </div>
    </div>
  );
};
