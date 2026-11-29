import React from 'react';
import { Wand2, Loader2, Eye, Download, RefreshCw, AlertCircle } from 'lucide-react';
import { DocumentRules } from '../../../types/document';

export interface AutoFixBannerProps {
  rules: DocumentRules | null;
  fixedDocxBlob: Blob | null;
  isFixing: boolean;
  isFixStale?: boolean;
  appliedFixes: string[];
  showAppliedFixesList: boolean;
  onToggleAppliedFixesList: () => void;
  onAutoFix: () => void;
  onInspectFix: () => void;
  onDownloadFixedDocx: () => void;
}

export const AutoFixBanner: React.FC<AutoFixBannerProps> = ({
  rules,
  fixedDocxBlob,
  isFixing,
  isFixStale = false,
  appliedFixes,
  showAppliedFixesList,
  onToggleAppliedFixesList,
  onAutoFix,
  onInspectFix,
  onDownloadFixedDocx,
}) => {
  return (
    <div className="bg-gradient-to-r from-indigo-50 via-blue-50/70 to-slate-50/60 dark:from-indigo-950/40 dark:via-blue-950/30 dark:to-slate-900/40 border border-indigo-200/90 dark:border-indigo-800/60 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="flex items-start space-x-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
          <Wand2 className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-bold text-sm text-indigo-950 dark:text-indigo-100">
              Otomatik Kural Düzeltme & Biçimlendirme
            </h4>
            <span className="text-[10px] bg-indigo-200/80 dark:bg-indigo-900/80 text-indigo-900 dark:text-indigo-200 px-2 py-0.5 rounded-full font-bold">
              Sıfır Metin Kaybı
            </span>
            {isFixStale && (
              <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2 py-0.5 rounded-full font-bold">
                <AlertCircle className="w-3 h-3" />
                Kurallar Değişti
              </span>
            )}
          </div>
          <p className="text-xs text-indigo-900/80 dark:text-indigo-300/80 mt-1 leading-relaxed max-w-2xl">
            Kenar boşlukları, yazı tipi, puntolar, satır aralıkları, başlık formatları ve tablolar belirlediğiniz kurallara göre saniyeler içinde otomatik eşitlenir. Düzeltilmiş belgeyi canlı inceleyip indirebilirsiniz.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
        {fixedDocxBlob ? (
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
            {isFixStale && (
              <button
                type="button"
                onClick={onAutoFix}
                disabled={isFixing}
                className="w-full sm:w-auto px-3.5 py-2.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                title="Yeni kurallara göre tekrar düzelt"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFixing ? 'animate-spin' : ''}`} />
                <span>Yeniden Düzelt</span>
              </button>
            )}
            <button
              type="button"
              onClick={onInspectFix}
              className="w-full sm:w-auto px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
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
            disabled={isFixing || !rules || (rules.activeRuleCount ?? 0) === 0}
            className={`w-full md:w-auto px-5 py-2.5 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer hover:scale-102 ${
              !rules || (rules.activeRuleCount ?? 0) === 0
                ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white'
            }`}
          >
            {isFixing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Kurallara Göre Düzeltiliyor...</span>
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
