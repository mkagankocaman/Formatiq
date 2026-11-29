import React from 'react';
import { DocumentRules, AuditIssue } from '../../../types/document';

export interface SimulatedPaperProps {
  rules?: DocumentRules | null;
  marginLeftMm: number;
  marginRightMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  fontFamily: string;
  fontSizePt: number | '';
  lineSpacing: number | '';
  issues?: AuditIssue[];
  hasFile?: boolean;
  scale: number;
}

export const SimulatedPaper: React.FC<SimulatedPaperProps> = ({
  rules,
  marginLeftMm,
  marginRightMm,
  marginTopMm,
  marginBottomMm,
  fontFamily,
  fontSizePt,
  lineSpacing,
  issues = [],
  hasFile = false,
  scale,
}) => {
  // A4 proportions in mm: 210 x 297
  const baseWidth = 420;
  const baseHeight = 594;

  const leftPercent = (marginLeftMm / 210) * 100;
  const rightPercent = (marginRightMm / 210) * 100;
  const topPercent = (marginTopMm / 297) * 100;
  const bottomPercent = (marginBottomMm / 297) * 100;

  const requiredMargins = rules?.page_setup.margins_mm;
  const reqLeft = requiredMargins?.left.exact ?? 30;
  const reqRight = requiredMargins?.right.exact ?? 25;
  const reqTop = requiredMargins?.top.exact ?? 30;
  const reqBottom = requiredMargins?.bottom.exact ?? 25;

  const isLeftValid = Math.abs(marginLeftMm - reqLeft) <= 1.0;
  const isRightValid = Math.abs(marginRightMm - reqRight) <= 1.0;
  const isTopValid = Math.abs(marginTopMm - reqTop) <= 1.0;
  const isBottomValid = Math.abs(marginBottomMm - reqBottom) <= 1.0;

  const pageNumPosition = rules?.page_numbering?.position?.allowed?.[0] || 'bottom_center';

  return (
    <div
      className="relative mx-auto bg-white dark:bg-[#1E293B] shadow-2xl border border-slate-300 dark:border-slate-700 rounded-sm overflow-hidden select-none transition-transform duration-100 ease-out origin-top"
      style={{
        width: `${baseWidth}px`,
        height: `${baseHeight}px`,
        transform: `scale(${scale})`,
        transformOrigin: 'top center',
      }}
    >
      {/* Top Margin Boundary */}
      <div
        className="absolute left-0 right-0 top-0 border-b border-dashed border-indigo-400/60 dark:border-indigo-500/60 bg-indigo-50/20 dark:bg-indigo-950/20 pointer-events-none flex items-center justify-center"
        style={{ height: `${topPercent}%` }}
      >
        <span
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
            isTopValid
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
          }`}
        >
          Üst: {marginTopMm} mm
        </span>
      </div>

      {/* Bottom Margin Boundary */}
      <div
        className="absolute left-0 right-0 bottom-0 border-t border-dashed border-indigo-400/60 dark:border-indigo-500/60 bg-indigo-50/20 dark:bg-indigo-950/20 pointer-events-none flex items-center justify-center"
        style={{ height: `${bottomPercent}%` }}
      >
        <span
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
            isBottomValid
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
          }`}
        >
          Alt: {marginBottomMm} mm
        </span>
      </div>

      {/* Left Margin Boundary */}
      <div
        className="absolute left-0 top-0 bottom-0 border-r border-dashed border-indigo-400/60 dark:border-indigo-500/60 bg-indigo-50/20 dark:bg-indigo-950/20 pointer-events-none flex items-center justify-center"
        style={{ width: `${leftPercent}%` }}
      >
        <span
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded -rotate-90 whitespace-nowrap ${
            isLeftValid
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
          }`}
        >
          Sol: {marginLeftMm} mm
        </span>
      </div>

      {/* Right Margin Boundary */}
      <div
        className="absolute right-0 top-0 bottom-0 border-l border-dashed border-indigo-400/60 dark:border-indigo-500/60 bg-indigo-50/20 dark:bg-indigo-950/20 pointer-events-none flex items-center justify-center"
        style={{ width: `${rightPercent}%` }}
      >
        <span
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded rotate-90 whitespace-nowrap ${
            isRightValid
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
          }`}
        >
          Sağ: {marginRightMm} mm
        </span>
      </div>

      {/* Printable Body Content Simulation Area */}
      <div
        className="absolute overflow-hidden p-3 flex flex-col justify-between"
        style={{
          top: `${topPercent}%`,
          bottom: `${bottomPercent}%`,
          left: `${leftPercent}%`,
          right: `${rightPercent}%`,
          fontFamily: fontFamily || 'Times New Roman, serif',
        }}
      >
        <div className="space-y-2">
          {/* Simulated H1 Heading */}
          <div className="border-b pb-1 border-slate-200 dark:border-slate-700">
            <h1
              className="font-bold text-slate-800 dark:text-slate-100 leading-tight"
              style={{
                fontSize: `${Math.max(10, ((Number(fontSizePt) || 12) + 2) * 0.8)}px`,
              }}
            >
              1. BÖLÜM: GİRİŞ VE METODOLOJİ
            </h1>
          </div>

          {/* Simulated Paragraph Lines */}
          <div
            className="space-y-1.5 text-slate-600 dark:text-slate-300"
            style={{
              fontSize: `${Math.max(8, (Number(fontSizePt) || 12) * 0.75)}px`,
              lineHeight: Number(lineSpacing) || 1.5,
            }}
          >
            <p className="indent-4 text-justify">
              Bu simülasyon ekranında, belirlediğiniz kenar boşlukları ve tipografi kurallarının
              sayfa üzerindeki oranları birebir A4 oranlarında görselleştirilir.
            </p>
            <p className="indent-4 text-justify">
              Sol marj (cilt payı), sağ marj, üst ve alt bilgi alanları belirlenen kurallara uygun
              olduğunda yeşil rozetle doğrulanır.
            </p>
          </div>
        </div>

        {/* Page Numbering Simulation */}
        <div className="pt-2 flex justify-between items-center text-[9px] text-slate-400">
          <div
            className={`w-full flex ${
              pageNumPosition === 'bottom_right'
                ? 'justify-end'
                : pageNumPosition === 'bottom_left'
                ? 'justify-start'
                : 'justify-center'
            }`}
          >
            <span className="font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              1
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
