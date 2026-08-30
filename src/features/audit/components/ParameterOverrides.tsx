import React from 'react';
import { Sliders } from 'lucide-react';

export interface ParameterOverridesProps {
  show: boolean;
  fontFamily: string;
  fontSizePt: number | '';
  lineSpacing: number | '';
  firstLineIndentCm: number | '';
  marginLeftMm: number | '';
  marginRightMm: number | '';
  marginTopMm: number | '';
  marginBottomMm: number | '';
  onFontFamilyChange: (val: string) => void;
  onFontSizePtChange: (val: number | '') => void;
  onLineSpacingChange: (val: number | '') => void;
  onFirstLineIndentCmChange: (val: number | '') => void;
  onMarginLeftMmChange: (val: number | '') => void;
  onMarginRightMmChange: (val: number | '') => void;
  onMarginTopMmChange: (val: number | '') => void;
  onMarginBottomMmChange: (val: number | '') => void;
}

export const ParameterOverrides: React.FC<ParameterOverridesProps> = ({
  show,
  fontFamily,
  fontSizePt,
  lineSpacing,
  firstLineIndentCm,
  marginLeftMm,
  marginRightMm,
  marginTopMm,
  marginBottomMm,
  onFontFamilyChange,
  onFontSizePtChange,
  onLineSpacingChange,
  onFirstLineIndentCmChange,
  onMarginLeftMmChange,
  onMarginRightMmChange,
  onMarginTopMmChange,
  onMarginBottomMmChange
}) => {
  if (!show) return null;

  return (
    <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          Değerleri Manuel Değiştir & Yeniden Denetle
        </span>
        <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-semibold px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
          Canlı Hesaplama
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-xs">
        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Yazı Tipi
          </label>
          <select
            value={fontFamily}
            onChange={(e) => onFontFamilyChange(e.target.value)}
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          >
            <option value="">-- Otomatik --</option>
            <option value="Times New Roman">Times New Roman</option>
            <option value="Arial">Arial</option>
            <option value="Calibri">Calibri</option>
            <option value="Cambria">Cambria</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Punto (pt)
          </label>
          <input
            type="number"
            step="0.5"
            placeholder="12"
            value={fontSizePt}
            onChange={(e) =>
              onFontSizePtChange(e.target.value === '' ? '' : parseFloat(e.target.value))
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Satır Aralığı
          </label>
          <input
            type="number"
            step="0.1"
            placeholder="1.5"
            value={lineSpacing}
            onChange={(e) =>
              onLineSpacingChange(e.target.value === '' ? '' : parseFloat(e.target.value))
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            İlk Satır Girintisi (cm)
          </label>
          <input
            type="number"
            step="0.05"
            placeholder="1.0"
            value={firstLineIndentCm}
            onChange={(e) =>
              onFirstLineIndentCmChange(
                e.target.value === '' ? '' : parseFloat(e.target.value)
              )
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Sol Kenar (mm)
          </label>
          <input
            type="number"
            step="1"
            placeholder="30"
            value={marginLeftMm}
            onChange={(e) =>
              onMarginLeftMmChange(e.target.value === '' ? '' : parseFloat(e.target.value))
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Sağ Kenar (mm)
          </label>
          <input
            type="number"
            step="1"
            placeholder="25"
            value={marginRightMm}
            onChange={(e) =>
              onMarginRightMmChange(
                e.target.value === '' ? '' : parseFloat(e.target.value)
              )
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Üst Kenar (mm)
          </label>
          <input
            type="number"
            step="1"
            placeholder="30"
            value={marginTopMm}
            onChange={(e) =>
              onMarginTopMmChange(e.target.value === '' ? '' : parseFloat(e.target.value))
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block mb-1">
            Alt Kenar (mm)
          </label>
          <input
            type="number"
            step="1"
            placeholder="25"
            value={marginBottomMm}
            onChange={(e) =>
              onMarginBottomMmChange(
                e.target.value === '' ? '' : parseFloat(e.target.value)
              )
            }
            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
    </div>
  );
};
