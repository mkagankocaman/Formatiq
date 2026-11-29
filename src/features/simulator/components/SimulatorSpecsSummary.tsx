import React from 'react';
import { DocumentRules } from '../../../types/document';

export interface SimulatorSpecsSummaryProps {
  rules?: DocumentRules | null;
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
  lineSpacing,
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
          Hedef: {reqMargins?.left.exact !== null && reqMargins?.left.exact !== undefined ? `${reqMargins.left.exact} mm` : '—'}
        </span>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Sağ Marj</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
          {marginRightMm} mm
        </span>
        <span className="text-[10px] text-slate-400 block">
          Hedef: {reqMargins?.right.exact !== null && reqMargins?.right.exact !== undefined ? `${reqMargins.right.exact} mm` : '—'}
        </span>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Üst / Alt Marj</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
          {marginTopMm} / {marginBottomMm} mm
        </span>
        <span className="text-[10px] text-slate-400 block">
          Hedef: {reqMargins?.top.exact ?? '—'} / {reqMargins?.bottom.exact ?? '—'} mm
        </span>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Tipografi</span>
        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate block">
          {fontFamily || '—'}
        </span>
        <span className="text-[10px] text-slate-400 block">
          {fontSizePt ? `${fontSizePt} pt` : '—'} &bull; {lineSpacing ? `${lineSpacing} Satır` : '—'}
        </span>
      </div>
    </div>
  );
};
