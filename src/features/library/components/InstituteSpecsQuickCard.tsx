import React from 'react';
import { ShieldCheck, Maximize, Type, AlignLeft, FileText, BookOpen } from 'lucide-react';
import { InstituteRules } from '../../../types/thesis';
import { Button } from '../../../components/ui/Button';

export interface InstituteSpecsQuickCardProps {
  rules: InstituteRules;
  onViewDetailedGuide?: (rules: InstituteRules) => void;
}

export const InstituteSpecsQuickCard: React.FC<InstituteSpecsQuickCardProps> = ({
  rules,
  onViewDetailedGuide
}) => {
  const meta = rules.institute_metadata;
  const margins = rules.page_setup.margins_mm;

  return (
    <div className="border-t border-slate-200/80 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/90 p-2.5 text-[11px] space-y-2 rounded-b-lg">
      <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 dark:text-slate-300 border-b border-slate-200/70 dark:border-slate-800 pb-1.5">
        <div className="flex items-center space-x-1.5 text-blue-900 dark:text-blue-300">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>Resmi Yazım Kuralları Özeti</span>
        </div>
        <span className="text-slate-400 dark:text-slate-500 font-normal">{meta.id}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
        {/* Margins */}
        <div className="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
          <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 font-semibold text-[9px] mb-0.5">
            <Maximize className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
            <span>Kenar Boşlukları</span>
          </div>
          <div className="font-bold text-slate-800 dark:text-slate-200">Sol: {margins.left.exact}mm</div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400">
            Sağ: {margins.right.exact} | Üst/Alt: {margins.top.exact}mm
          </div>
        </div>

        {/* Typography */}
        <div className="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
          <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 font-semibold text-[9px] mb-0.5">
            <Type className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
            <span>Yazı Tipi & Punto</span>
          </div>
          <div
            className="font-bold text-slate-800 dark:text-slate-200 text-[10px] leading-tight truncate"
            title={rules.typography.allowed_font_families?.join(', ')}
          >
            {rules.typography.allowed_font_families?.join(', ')}
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400">
            Gövde: {rules.typography.body_text.size_pt.exact || rules.typography.body_text.size_pt.min} pt
          </div>
        </div>

        {/* Line Spacing */}
        <div className="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
          <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 font-semibold text-[9px] mb-0.5">
            <AlignLeft className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
            <span>Satır Aralığı</span>
          </div>
          <div className="font-bold text-slate-800 dark:text-slate-200">
            {rules.typography.body_text.line_spacing_value.exact} Satır
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400">İki Yana Yaslı</div>
        </div>

        {/* Content Limits */}
        <div className="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
          <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 font-semibold text-[9px] mb-0.5">
            <FileText className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
            <span>Özet Sınırı</span>
          </div>
          <div className="font-bold text-slate-800 dark:text-slate-200">
            {rules.content_constraints.abstract_words.max
              ? `Max ${rules.content_constraints.abstract_words.max} kelime`
              : 'Standart'}
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400">Atıf: Standart</div>
        </div>
      </div>

      {/* Detailed Guide Button */}
      <div className="pt-1 flex items-center justify-end border-t border-slate-200/60 dark:border-slate-800">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => onViewDetailedGuide?.(rules)}
          leftIcon={
            <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 group-hover:text-white" />
          }
          className="!bg-blue-50/80 dark:!bg-blue-950/60 hover:!bg-blue-600 dark:hover:!bg-blue-600 !text-blue-700 dark:!text-blue-300 hover:!text-white dark:hover:!text-white !border-blue-200 dark:!border-blue-800/80 hover:!border-blue-600 dark:hover:!border-blue-600 font-bold transition-all group"
        >
          <span>Kılavuzu Ayrıntılı Olarak İncele &rarr;</span>
        </Button>
      </div>
    </div>
  );
};
