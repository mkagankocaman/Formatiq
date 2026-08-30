import React from 'react';
import { FileText, ShieldCheck, PlusCircle, Search, CheckCircle2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface SampleThesesHeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filteredCount: number;
  onOpenContributeModal: () => void;
}

export const SampleThesesHeader: React.FC<SampleThesesHeaderProps> = ({
  searchQuery,
  onSearchChange,
  filteredCount,
  onOpenContributeModal
}) => {
  return (
    <>
      {/* Top Banner */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xs text-slate-800 dark:text-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800/80 flex items-center justify-center flex-shrink-0 text-blue-600 dark:text-blue-400 shadow-2xs">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2 text-blue-600 dark:text-blue-400 text-[11px] font-bold uppercase tracking-wider mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Onaylı & Resmi Şablon Kütüphanesi</span>
              </div>
              <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                Resmi Üniversite Tez Şablonları (.docx)
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl leading-relaxed">
                Yalnızca enstitülerin resmi web sitelerinden teyit edilmiş orijinal Microsoft Word (.docx) şablonları yer alır. Doğrudan indirebilir veya denetim motorunda test edebilirsiniz.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 flex-shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onOpenContributeModal}
              leftIcon={<PlusCircle className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
            >
              <span>Resmi Şablon Gönder / Öner</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Resmi şablon başlığı veya üniversite ara..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div className="flex items-center space-x-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg flex items-center space-x-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Tümü Resmi & Doğrulanmış Kaynak ({filteredCount})</span>
          </span>
        </div>
      </div>
    </>
  );
};
