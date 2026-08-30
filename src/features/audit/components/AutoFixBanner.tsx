import React from 'react';
import { Wand2, Loader2, Eye, Download, CheckCircle2, Check } from 'lucide-react';
import { InstituteRules } from '../../../types/thesis';

export interface AutoFixBannerProps {
  institute: InstituteRules;
  fixedDocxBlob: Blob | null;
  isFixing: boolean;
  appliedFixes: string[];
  showAppliedFixesList: boolean;
  onToggleAppliedFixesList: () => void;
  onAutoFix: () => void;
  onInspectFix: () => void;
  onDownloadFixedDocx: () => void;
}

export const AutoFixBanner: React.FC<AutoFixBannerProps> = ({
  institute,
  fixedDocxBlob,
  isFixing,
  appliedFixes,
  showAppliedFixesList,
  onToggleAppliedFixesList,
  onAutoFix,
  onInspectFix,
  onDownloadFixedDocx
}) => {
  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200/90 dark:border-blue-800/60 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="flex items-start space-x-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
          <Wand2 className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-sm text-blue-950 dark:text-blue-100">
              Otomatik Kural Düzeltme & Biçimlendirme
            </h4>
            <span className="text-[10px] bg-blue-200/80 dark:bg-blue-900/80 text-blue-900 dark:text-blue-200 px-2 py-0.5 rounded-full font-bold">
              Sıfır Metin Kaybı
            </span>
          </div>
          <p className="text-xs text-blue-900/80 dark:text-blue-300/80 mt-1 leading-relaxed max-w-2xl">
            Kenar boşlukları, yazı tipi, puntolar, satır aralıkları, başlık formatları ve tablo
            çizgileri {institute.institute_metadata.university} kılavuzuna göre saniyeler içinde
            otomatik eşitlenir. Düzeltilmiş belgeyi canlı inceleyip onayladıktan sonra
            indirebilirsiniz.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
        {fixedDocxBlob ? (
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              onClick={onInspectFix}
              className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Düzeltmeyi İncele</span>
            </button>
            <button
              type="button"
              onClick={onDownloadFixedDocx}
              className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>İndir (.docx)</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAutoFix}
            disabled={isFixing}
            className="w-full md:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer hover:scale-102"
          >
            {isFixing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Kılavuza Göre Düzeltiliyor...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 text-amber-300" />
                <span>Belgeyi Düzelt ve Önizle</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
