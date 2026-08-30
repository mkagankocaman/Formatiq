import React from 'react';
import { InstituteRules, AuditIssue } from '../../../types/thesis';

export interface SimulatedPaperProps {
  rules?: InstituteRules | null;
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
  scale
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
        transformOrigin: 'top center'
      }}
    >
      {/* Top Margin Indicator Zone */}
      <div
        className={`absolute top-0 left-0 right-0 border-b border-dashed flex items-center justify-center text-[10px] font-bold ${
          isTopValid
            ? 'bg-blue-500/10 border-blue-400 text-blue-800 dark:text-blue-300'
            : 'bg-red-500/15 border-red-500 text-red-700 dark:text-red-300'
        }`}
        style={{ height: `${topPercent}%` }}
      >
        <span>
          Üst: {marginTopMm} mm {!isTopValid && `(Beklenen: ${reqTop} mm)`}
        </span>
      </div>

      {/* Bottom Margin Indicator Zone */}
      <div
        className={`absolute bottom-0 left-0 right-0 border-t border-dashed flex items-center justify-center text-[10px] font-bold ${
          isBottomValid
            ? 'bg-blue-500/10 border-blue-400 text-blue-800 dark:text-blue-300'
            : 'bg-red-500/15 border-red-500 text-red-700 dark:text-red-300'
        }`}
        style={{ height: `${bottomPercent}%` }}
      >
        <span>
          Alt: {marginBottomMm} mm {!isBottomValid && `(Beklenen: ${reqBottom} mm)`}
        </span>
      </div>

      {/* Left Margin Indicator Zone */}
      <div
        className={`absolute top-0 bottom-0 left-0 border-r border-dashed flex items-center justify-center text-[10px] font-bold ${
          isLeftValid
            ? 'bg-blue-500/10 border-blue-400 text-blue-800 dark:text-blue-300'
            : 'bg-red-500/15 border-red-500 text-red-700 dark:text-red-300'
        }`}
        style={{
          width: `${leftPercent}%`,
          top: `${topPercent}%`,
          bottom: `${bottomPercent}%`
        }}
      >
        <span className="transform -rotate-90 whitespace-nowrap">
          Sol (Cilt): {marginLeftMm} mm {!isLeftValid && `(${reqLeft}mm)`}
        </span>
      </div>

      {/* Right Margin Indicator Zone */}
      <div
        className={`absolute top-0 bottom-0 right-0 border-l border-dashed flex items-center justify-center text-[10px] font-bold ${
          isRightValid
            ? 'bg-blue-500/10 border-blue-400 text-blue-800 dark:text-blue-300'
            : 'bg-red-500/15 border-red-500 text-red-700 dark:text-red-300'
        }`}
        style={{
          width: `${rightPercent}%`,
          top: `${topPercent}%`,
          bottom: `${bottomPercent}%`
        }}
      >
        <span className="transform rotate-90 whitespace-nowrap">
          Sağ: {marginRightMm} mm {!isRightValid && `(${reqRight}mm)`}
        </span>
      </div>

      {/* Printable Body Content Area */}
      <div
        className="absolute bg-white dark:bg-[#0f172a] shadow-inner p-3.5 flex flex-col justify-between overflow-hidden"
        style={{
          top: `${topPercent}%`,
          bottom: `${bottomPercent}%`,
          left: `${leftPercent}%`,
          right: `${rightPercent}%`
        }}
      >
        {/* Simulated Document Typography Content */}
        <div className="space-y-2">
          {/* Simulated H1 Heading */}
          <div className="text-center pb-1 border-b border-slate-200 dark:border-slate-700">
            <span
              className="font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 block truncate"
              style={{
                fontFamily: fontFamily || 'Times New Roman',
                fontSize: `${Math.max(10, (Number(fontSizePt) || 12) + 2)}px`
              }}
            >
              1. BÖLÜM: GİRİŞ VE KURAMSAL ÇERÇEVE
            </span>
          </div>

          {/* Simulated H2 Subheading */}
          <div className="pt-1">
            <span
              className="font-bold text-slate-700 dark:text-slate-200 block truncate"
              style={{
                fontFamily: fontFamily || 'Times New Roman',
                fontSize: `${Math.max(9, (Number(fontSizePt) || 12))}px`
              }}
            >
              1.1. Araştırmanın Amacı ve Önemi
            </span>
          </div>

          {/* Simulated Paragraph Text Blocks */}
          <div
            className="text-justify text-slate-600 dark:text-slate-300 space-y-1.5"
            style={{
              fontFamily: fontFamily || 'Times New Roman',
              fontSize: `${Math.max(8, (Number(fontSizePt) || 12) - 3)}px`,
              lineHeight: `${Number(lineSpacing) || 1.5}`
            }}
          >
            <p className="indent-4 leading-relaxed">
              Bu çalışma, yükseköğretim kurumlarında hazırlanan lisansüstü tez belgelerinin enstitü format kılavuzlarına tam uyumluluğunu sağlamak amacıyla geliştirilen otomatik denetim mimarisini modellemektedir. Belge kenar boşlukları, yazı tipi ailesi ve satır aralıkları simüle edilmiştir.
            </p>
            <p className="indent-4 leading-relaxed">
              Akademik yazım standartlarında belirlenen sol kenar (cilt payı), sağ, üst ve alt marjların milimetrik hassasiyette korunması, tez basım ve ciltleme aşamalarında metin kayıplarını engellemektedir.
            </p>
          </div>

          {/* Simulated APA Table */}
          <div className="pt-2">
            <div className="text-[8px] font-bold text-slate-700 dark:text-slate-300 pb-0.5">
              Tablo 1.1. Enstitü Biçim Parametreleri Kıyaslama Özeti
            </div>
            <div className="border-t-2 border-b-2 border-slate-700 dark:border-slate-300 py-1 text-[7px] grid grid-cols-3 text-center font-mono">
              <span className="font-bold">Parametre</span>
              <span className="font-bold">Uygulanan</span>
              <span className="font-bold">Kılavuz</span>
            </div>
            <div className="border-b-2 border-slate-700 dark:border-slate-300 py-1 text-[7px] grid grid-cols-3 text-center font-mono text-slate-600 dark:text-slate-400">
              <span>Sol Marj</span>
              <span>{marginLeftMm} mm</span>
              <span>{reqLeft} mm</span>
            </div>
          </div>
        </div>

        {/* Page Number Position Badge */}
        <div
          className={`text-[9px] font-mono font-bold text-slate-500 dark:text-slate-400 pt-2 flex ${
            pageNumPosition === 'top_right'
              ? 'justify-end order-first pb-2 pt-0'
              : pageNumPosition === 'bottom_right'
              ? 'justify-end'
              : 'justify-center'
          }`}
        >
          <span>- 1 -</span>
        </div>
      </div>
    </div>
  );
};
