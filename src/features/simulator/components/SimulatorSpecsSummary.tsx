import React from 'react';
import { InstituteRules } from '../../../types/thesis';

export interface SimulatorSpecsSummaryProps {
  rules?: InstituteRules | null;
  marginLeftMm: number;
  marginRightMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  fontFamily: string;
  fontSizePt: number | '';
  lineSpacing: number | '';
}

export const SimulatorSpecsSummary: React.FC<SimulatorSpecsSummaryProps> = ({
  rules,
  marginLeftMm,
  marginRightMm,
  marginTopMm,
  marginBottomMm,
  fontFamily,
  fontSizePt,
  lineSpacing
}) => {
  const reqMargins = rules?.page_setup.margins_mm;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Sol Marj (Cilt)</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
          {marginLeftMm} mm
        </span>
        <span className="text-[10px] text-slate-400 block">
          Hedef: {reqMargins?.left.exact ?? 30} mm
        </span>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Sağ Marj</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
          {marginRightMm} mm
        </span>
        <span className="text-[10px] text-slate-400 block">
          Hedef: {reqMargins?.right.exact ?? 25} mm
        </span>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Üst / Alt Marj</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
          {marginTopMm} / {marginBottomMm} mm
        </span>
        <span className="text-[10px] text-slate-400 block">
          Hedef: {reqMargins?.top.exact ?? 30} / {reqMargins?.bottom.exact ?? 25} mm
        </span>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Tipografi</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate block">
          {fontFamily}
        </span>
        <span className="text-[10px] text-slate-400 block">
          {fontSizePt} pt &bull; {lineSpacing} Satır
        </span>
      </div>
    </div>
  );
};
