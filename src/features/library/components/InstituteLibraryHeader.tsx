import React from 'react';
import { BookOpen, Search, PlusCircle } from 'lucide-react';

export interface InstituteLibraryHeaderProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onOpenContributeModal: () => void;
}

export const InstituteLibraryHeader: React.FC<InstituteLibraryHeaderProps> = ({
  searchTerm,
  onSearchChange,
  onOpenContributeModal
}) => {
  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xs text-slate-800 dark:text-slate-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800/80 flex items-center justify-center flex-shrink-0 text-blue-600 dark:text-blue-400 shadow-2xs">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2 text-blue-600 dark:text-blue-400 text-[11px] font-bold uppercase tracking-wider mb-0.5">
              <span>Enstitü Kütüphanesi & Standart Kural Setleri</span>
            </div>
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
              Üniversite Enstitü Tez Yazım Kılavuzları
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Resmi enstitü yazım kılavuzlarındaki tüm sayfa düzeni, tipografi, başlık, tablo, kaynakça ve kelime sınırı kriterlerini inceleyin.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-shrink-0">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              placeholder="Üniversite veya Enstitü ara..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
          </div>

          <button
            type="button"
            onClick={onOpenContributeModal}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-200/80 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all shadow-xs flex items-center justify-center space-x-1.5 cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>Yeni Kılavuz Öner</span>
          </button>
        </div>
      </div>
    </div>
  );
};
