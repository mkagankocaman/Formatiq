import React from 'react';
import { Building2, ShieldCheck, Download, Eye, Play, Sparkles } from 'lucide-react';
import { SampleDocument, InstituteRules } from '../../../types/thesis';
import { ALL_INSTITUTES } from '../../../data/instituteRules';
import { Button } from '../../../components/ui/Button';

export interface SampleThesisCardProps {
  sample: SampleDocument;
  onSelectSample: (sample: SampleDocument) => void;
  onPreviewDocx: (sample: SampleDocument) => void;
  onDownloadDocx: (sample: SampleDocument) => void;
  downloadingId: string | null;
}

export const SampleThesisCard: React.FC<SampleThesisCardProps> = ({
  sample,
  onSelectSample,
  onPreviewDocx,
  onDownloadDocx,
  downloadingId
}) => {
  const matchedRules: InstituteRules | undefined = ALL_INSTITUTES[sample.universityId];
  const isDownloading = downloadingId === sample.id;

  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 shadow-xs flex flex-col justify-between hover:border-blue-300 dark:hover:border-blue-700/80 transition-all text-slate-800 dark:text-slate-200">
      <div className="space-y-3">
        {/* University & Degree Badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center space-x-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
            <Building2 className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">{matchedRules?.institute_metadata.university}</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center space-x-1 flex-shrink-0">
            <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>Resmi Şablon</span>
          </span>
        </div>

        {/* Title & Description */}
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base leading-snug">
            {sample.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3 leading-relaxed">
            {sample.description}
          </p>
        </div>

        {/* Key Metrics / Format Specs Preview */}
        <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-[11px]">
          <div>
            <span className="text-slate-500 dark:text-slate-400 text-[10px] block">Yazı Tipi</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
              {sample.simulatedStats.fontFamily} {sample.simulatedStats.fontSizePt}pt
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 text-[10px] block">Aralık</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {sample.simulatedStats.lineSpacing} Satır
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 text-[10px] block">Sol Kenar</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {sample.simulatedStats.marginLeftMm} mm
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          {/* Download Original .docx Button */}
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onDownloadDocx(sample)}
            isLoading={isDownloading}
            leftIcon={!isDownloading ? <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> : undefined}
            title="Orijinal .docx Şablonunu İndir"
          >
            <span>{isDownloading ? 'Hazırlanıyor...' : 'İndir (.docx)'}</span>
          </Button>

          {/* Quick Docx Viewer Button */}
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => onPreviewDocx(sample)}
            leftIcon={<Eye className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />}
            title="Word Görünümünü İncele"
          >
            <span>Önizle</span>
          </Button>
        </div>

        {/* Load into Audit Engine */}
        <Button
          type="button"
          variant="primary"
          size="xs"
          onClick={() => onSelectSample(sample)}
          leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
          className="shadow-2xs"
        >
          <span>Denetle &rarr;</span>
        </Button>
      </div>
    </div>
  );
};
