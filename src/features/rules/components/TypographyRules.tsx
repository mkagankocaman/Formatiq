import React from 'react';
import { ManualRuleFormState } from '../../../types/document';

interface TypographyRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const COMMON_FONTS = [
  'Times New Roman',
  'Arial',
  'Calibri',
  'Aptos',
  'Georgia',
  'Book Antiqua',
  'Cambria',
];

export const TypographyRules: React.FC<TypographyRulesProps> = ({ form, onChange }) => {
  const handleNumChange = (field: keyof ManualRuleFormState, val: string) => {
    if (val === '') {
      onChange({ [field]: '' });
      return;
    }
    const num = parseFloat(val);
    if (!isNaN(num)) {
      onChange({ [field]: num });
    }
  };

  const primaryFont = form.allowedFonts[0] || '';

  const handlePrimaryFontChange = (font: string) => {
    const remaining = form.allowedFonts.filter(
      (f) => f.toLowerCase() !== font.toLowerCase()
    );
    onChange({
      allowedFonts: font.trim() ? [font.trim(), ...remaining] : remaining,
    });
  };

  const handleAllowedFontsInputChange = (val: string) => {
    const list = val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onChange({ allowedFonts: list });
  };

  return (
    <div className="space-y-4">
      {/* Birincil Yazı Tipi & İzin Verilen Alternatifler */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Birincil Yazı Tipi (Font)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Örn: Times New Roman"
            value={primaryFont}
            onChange={(e) => handlePrimaryFontChange(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Hızlı Seçim Butonları (Chips) */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {COMMON_FONTS.map((font) => (
            <button
              key={font}
              type="button"
              onClick={() => handlePrimaryFontChange(font)}
              className={`rounded-md px-2 py-0.5 text-xs font-medium transition ${
                primaryFont.toLowerCase() === font.toLowerCase()
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 ring-1 ring-indigo-500'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
              }`}
            >
              {font}
            </button>
          ))}
        </div>
      </div>

      {/* İzin Verilen Diğer Yazı Tipleri */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
          İzin Verilen Tüm Fontlar (Virgülle ayırın)
        </label>
        <input
          type="text"
          placeholder="Örn: Times New Roman, Arial, Calibri"
          value={form.allowedFonts.join(', ')}
          onChange={(e) => handleAllowedFontsInputChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        />
        <span className="text-[11px] text-slate-400 mt-0.5 block">
          Belirtilen yazı tipleri hata olarak işaretlenmez.
        </span>
      </div>

      {/* Yazı Boyutu ve Satır Aralığı */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Yazı Boyutu (pt)
          </label>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="1"
              placeholder="Örn: 12"
              value={form.fontSizePt}
              onChange={(e) => handleNumChange('fontSizePt', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-2.5 top-2 text-xs text-slate-400">pt</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Satır Aralığı
          </label>
          <select
            value={form.lineSpacing}
            onChange={(e) => handleNumChange('lineSpacing', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">(Belirtilmedi)</option>
            <option value="1.0">1.0 (Tek Satır)</option>
            <option value="1.15">1.15 Satır</option>
            <option value="1.5">1.5 Satır</option>
            <option value="2.0">2.0 (Çift Satır)</option>
          </select>
        </div>
      </div>

      {/* Paragraf Boşlukları & Girinti */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block truncate" title="Önceki Boşluk">
            Önceki (pt)
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="0"
              value={form.spaceBeforePt}
              onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 pr-7 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-slate-400">pt</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block truncate" title="Sonraki Boşluk">
            Sonraki (pt)
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="6"
              value={form.spaceAfterPt}
              onChange={(e) => handleNumChange('spaceAfterPt', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 pr-7 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-slate-400">pt</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block truncate" title="İlk Satır Girintisi">
            Girinti (cm)
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.05"
              min="0"
              placeholder="1.25"
              value={form.firstLineIndentCm}
              onChange={(e) => handleNumChange('firstLineIndentCm', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 pr-7 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-slate-400">cm</span>
          </div>
        </div>
      </div>

      {/* Paragraf Hizalama */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
          Paragraf Hizalaması
        </label>
        <select
          value={form.alignment}
          onChange={(e) => onChange({ alignment: e.target.value as any })}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">(Belirtilmedi)</option>
          <option value="justified">İki Yana Yasla (Justify)</option>
          <option value="left">Sola Hizala (Left)</option>
          <option value="center">Ortala (Center)</option>
          <option value="right">Sağa Hizala (Right)</option>
        </select>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Akıllı satır koruması: Kısa satır, imza veya tarihler otomatik korunur.</span>
        </div>
      </div>

      {/* Dipnot Tipografisi */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Dipnot Biçimi
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Yazı Boyutu</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="6"
                placeholder="Örn: 10"
                value={form.footnoteFontSizePt}
                onChange={(e) => handleNumChange('footnoteFontSizePt', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
              <span className="absolute right-2.5 top-1.5 text-xs text-slate-400">pt</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Satır Aralığı</span>
            <select
              value={form.footnoteLineSpacing}
              onChange={(e) => handleNumChange('footnoteLineSpacing', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="">(Belirtilmedi)</option>
              <option value="1.0">1.0 (Tek)</option>
              <option value="1.15">1.15</option>
              <option value="1.5">1.5</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
