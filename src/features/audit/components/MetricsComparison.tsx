import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  MoveHorizontal,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Edit3
} from 'lucide-react';
import { ParameterOverrides, ParameterOverridesProps } from './ParameterOverrides';

export interface ComparisonMetricRow {
  label: string;
  detected: string;
  required: string;
  status: 'pass' | 'warning' | 'fail' | 'unknown';
  category: string;
}

export interface MetricsComparisonProps {
  metrics: ComparisonMetricRow[];
  showOverrideForm: boolean;
  onToggleOverrideForm: () => void;
  overrideProps: Omit<ParameterOverridesProps, 'show'>;
}

export const MetricsComparison: React.FC<MetricsComparisonProps> = ({
  metrics,
  showOverrideForm,
  onToggleOverrideForm,
  overrideProps
}) => {
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollTableLeft, setCanScrollTableLeft] = useState(false);
  const [canScrollTableRight, setCanScrollTableRight] = useState(false);

  const checkTableScroll = useCallback(() => {
    const el = tableScrollRef.current;
    if (el) {
      const isLeft = el.scrollLeft > 6;
      const isRight = el.scrollLeft < el.scrollWidth - el.clientWidth - 6;
      setCanScrollTableLeft(isLeft);
      setCanScrollTableRight(isRight);
    }
  }, []);

  const handleScrollTable = (direction: 'left' | 'right') => {
    const el = tableScrollRef.current;
    if (el) {
      const amount = direction === 'left' ? -220 : 220;
      el.scrollBy({ left: amount, behavior: 'smooth' });
      setTimeout(checkTableScroll, 320);
    }
  };

  useEffect(() => {
    const timer = setTimeout(checkTableScroll, 60);
    window.addEventListener('resize', checkTableScroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', checkTableScroll);
    };
  }, [checkTableScroll, metrics]);

  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
            Tespit Edilen Belge Değerleri ve Kılavuz Karşılaştırması
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Word belgenizden otomatik okunan tipografi, marj ve başlık değerleri enstitü kuralları ile
            yan yana listelenmiştir.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleOverrideForm}
          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold text-xs transition-colors flex items-center space-x-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>
            {showOverrideForm ? 'Düzenleme Panelini Kapat' : 'Değerleri Manuel Düzenle'}
          </span>
        </button>
      </div>

      {/* Optional Manual Overrides Drawer */}
      <ParameterOverrides show={showOverrideForm} {...overrideProps} />

      {/* Clean Comparison Table with Visual Scroll Indicators */}
      <div className="space-y-2.5">
        {/* Mobile / Responsive Scroll Control & Indicator Header */}
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center space-x-2 min-w-0">
            <span className="inline-flex items-center justify-center p-1 bg-blue-100/80 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
              <MoveHorizontal className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
              Karşılaştırma Tablosu
            </span>
            <span className="hidden sm:inline-block text-[10px] text-slate-400 dark:text-slate-500 font-mono">
              (Tüm cihazlarda sağa/sola kaydırılabilir)
            </span>
          </div>

          {/* Left & Right Interactive Scroll Buttons */}
          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleScrollTable('left')}
              disabled={!canScrollTableLeft}
              className={`p-1.5 rounded-lg border text-xs transition-all flex items-center justify-center cursor-pointer ${
                canScrollTableLeft
                  ? 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 shadow-2xs'
                  : 'opacity-30 cursor-not-allowed border-transparent text-slate-400'
              }`}
              title="Sola Kaydır"
              aria-label="Sola Kaydır"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <span className="text-[10px] font-mono font-bold px-1 text-slate-500 dark:text-slate-400 select-none">
              ⇄
            </span>

            <button
              type="button"
              onClick={() => handleScrollTable('right')}
              disabled={!canScrollTableRight}
              className={`p-1.5 rounded-lg border text-xs transition-all flex items-center justify-center cursor-pointer ${
                canScrollTableRight
                  ? 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 shadow-2xs'
                  : 'opacity-30 cursor-not-allowed border-transparent text-slate-400'
              }`}
              title="Sağa Kaydır"
              aria-label="Sağa Kaydır"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Viewport with Left/Right Dynamic Gradient Fades */}
        <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          {/* Left Scroll Indicator Shadow Fade */}
          {canScrollTableLeft && (
            <div
              className="absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-slate-900/15 dark:from-slate-950/40 to-transparent pointer-events-none z-10"
              aria-hidden="true"
            />
          )}

          {/* Right Scroll Indicator Shadow Fade */}
          {canScrollTableRight && (
            <div
              className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-slate-900/20 dark:from-slate-950/50 to-transparent pointer-events-none z-10 flex items-center justify-end pr-1"
              aria-hidden="true"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-pulse shadow-xs" />
            </div>
          )}

          <div
            ref={tableScrollRef}
            onScroll={checkTableScroll}
            className="overflow-x-auto no-scrollbar sm:overflow-x-auto touch-pan-x"
          >
            <table className="w-full min-w-[540px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3">Biçimsel Kural</th>
                  <th className="p-3">Belgenizde Tespit Edilen</th>
                  <th className="p-3">Enstitü Kılavuz Kuralı</th>
                  <th className="p-3 text-center">Uyum Durumu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {metrics.map((item, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-normal">
                        {item.category}
                      </span>
                      {item.label}
                    </td>
                    <td className="p-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {item.detected}
                    </td>
                    <td className="p-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {item.required}
                    </td>
                    <td className="p-3 text-center">
                      {item.status === 'pass' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Uyumlu
                        </span>
                      ) : item.status === 'warning' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800/80 px-2 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" /> Uyarı
                        </span>
                      ) : item.status === 'fail' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 px-2 py-0.5 rounded-full">
                          <XCircle className="w-3 h-3" /> Uyumsuz
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
