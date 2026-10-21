import React from 'react';
import { Sparkles, Download, FileDown, Info } from 'lucide-react';
import { AiAcademicFeedback } from '../../../types/thesis';

export interface AiFeedbackSectionProps {
  aiResult: AiAcademicFeedback;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
}

export const AiFeedbackSection: React.FC<AiFeedbackSectionProps> = ({
  aiResult,
  onExportPdf,
  onExportMarkdown
}) => {
  return (
    <div
      id="ai-analysis-result-section"
      className="bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 rounded-2xl p-5 space-y-4 scroll-mt-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-violet-950 dark:text-violet-200 font-bold text-sm">
          <Sparkles className="w-5 h-5 text-violet-600 dark:text-violet-400 flex-shrink-0" />
          <span>Yapay Zeka Akademik Tez Yapı Raporu</span>
          {aiResult.isFallback && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800"
              title="Bulut modeli yanıt vermediği veya API anahtarı tanımlı olmadığı için yerel deterministik akademik analiz motoru kullanıldı."
            >
              <Info className="w-3 h-3" />
              <span>Kural Tabanlı Yedek Analiz</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportPdf}
            className="px-2.5 py-1 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
            title="Tüm raporu AI analiziyle birlikte PDF olarak kaydet"
          >
            <Download className="w-3 h-3" />
            <span>PDF Olarak Aktar</span>
          </button>
          <button
            type="button"
            onClick={onExportMarkdown}
            className="px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-violet-950 dark:text-violet-200 border border-violet-200 dark:border-violet-700 rounded-lg font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
            title="Tüm raporu Markdown (.md) olarak kaydet"
          >
            <FileDown className="w-3 h-3" />
            <span>Markdown</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-800 dark:text-slate-200">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-violet-200/80 dark:border-violet-800/50 shadow-2xs">
          <h5 className="font-bold text-violet-950 dark:text-violet-300 mb-1">
            📋 Genel Akademik Değerlendirme
          </h5>
          <p className="leading-relaxed text-slate-700 dark:text-slate-300">
            {aiResult.overallSummary}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-violet-200/80 dark:border-violet-800/50 shadow-2xs">
          <h5 className="font-bold text-violet-950 dark:text-violet-300 mb-1">
            🏗️ Yapısal Organizasyon ve Bölümler
          </h5>
          <p className="leading-relaxed text-slate-700 dark:text-slate-300">
            {aiResult.structureEvaluation}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-violet-200/80 dark:border-violet-800/50 shadow-2xs">
          <h5 className="font-bold text-violet-950 dark:text-violet-300 mb-1">
            ✍️ Akademik Dil ve Üslup
          </h5>
          <p className="leading-relaxed text-slate-700 dark:text-slate-300">
            {aiResult.academicToneEvaluation}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-violet-200/80 dark:border-violet-800/50 shadow-2xs">
          <h5 className="font-bold text-violet-950 dark:text-violet-300 mb-1">
            📚 Kaynakça ve Atıf Uyumu
          </h5>
          <p className="leading-relaxed text-slate-700 dark:text-slate-300">
            {aiResult.bibliographyFeedback}
          </p>
        </div>
      </div>

      {aiResult.suggestedImprovements && (
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-violet-200 dark:border-violet-800/60 shadow-2xs">
          <h5 className="font-bold text-violet-950 dark:text-violet-300 mb-2">
            💡 Tezi Kabul Aşamasına Getirecek İyileştirme Adımları
          </h5>
          <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            {aiResult.suggestedImprovements.map((imp: string, idx: number) => (
              <li key={idx} className="leading-relaxed">
                {imp}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
