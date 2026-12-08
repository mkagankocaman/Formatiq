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
  'Cambria',
];

const INPUT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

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
      {/* Birincil Yazı Tipi */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
          Birincil Yazı Tipi
        </label>
        <input
          type="text"
          placeholder="Örn: Times New Roman"
          value={primaryFont}
          onChange={(e) => handlePrimaryFontChange(e.target.value)}
          className={INPUT_CLS}
        />

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {COMMON_FONTS.map((font) => {
            const active = primaryFont.toLowerCase() === font.toLowerCase();
            return (
              <button
                key={font}
                type="button"
                onClick={() => handlePrimaryFontChange(font)}
                className={`h-9 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white'
                    : 'bg-[#F3F5F8] text-slate-600 hover:bg-slate-200/70 dark:bg-[#161D2B] dark:text-slate-300 dark:hover:bg-[#1E283A] border border-slate-200/90 dark:border-[#232D3F]'
                }`}
              >
                {font}
              </button>
            );
          })}
        </div>
      </div>

      {/* İzin Verilen Tüm Fontlar */}
      <div>
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          İzin Verilen Fontlar (virgülle ayırın)
        </label>
        <input
          type="text"
          placeholder="Örn: Times New Roman, Arial"
          value={form.allowedFonts.join(', ')}
          onChange={(e) => handleAllowedFontsInputChange(e.target.value)}
          className={INPUT_CLS}
        />
      </div>

      {/* Yazı Boyutu ve Satır Aralığı */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Yazı Boyutu
          </label>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="1"
              placeholder="12"
              value={form.fontSizePt}
              onChange={(e) => handleNumChange('fontSizePt', e.target.value)}
              className={`${INPUT_CLS} pr-9 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Satır Aralığı
          </label>
          <select
            value={form.lineSpacing}
            onChange={(e) => handleNumChange('lineSpacing', e.target.value)}
            className={INPUT_CLS}
          >
            <option value="">Belirtilmedi</option>
            <option value="1">1.0 (Tek)</option>
            <option value="1.15">1.15</option>
            <option value="1.5">1.5</option>
            <option value="2">2.0 (Çift)</option>
          </select>
        </div>
      </div>

      {/* Paragraf Boşlukları & Girinti */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            Önce
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="0"
              value={form.spaceBeforePt}
              onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
              className={`${INPUT_CLS} pr-8 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            Sonra
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="6"
              value={form.spaceAfterPt}
              onChange={(e) => handleNumChange('spaceAfterPt', e.target.value)}
              className={`${INPUT_CLS} pr-8 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            Girinti
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.05"
              min="0"
              placeholder="1.25"
              value={form.firstLineIndentCm}
              onChange={(e) => handleNumChange('firstLineIndentCm', e.target.value)}
              className={`${INPUT_CLS} pr-9 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">cm</span>
          </div>
        </div>
      </div>

      {/* Paragraf Hizalama */}
      <div>
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          Paragraf Hizalama
        </label>
        <select
          value={form.alignment}
          onChange={(e) => onChange({ alignment: e.target.value as any })}
          className={INPUT_CLS}
        >
          <option value="">Belirtilmedi</option>
          <option value="justified">İki Yana Yasla</option>
          <option value="left">Sola Hizala</option>
          <option value="center">Ortala</option>
          <option value="right">Sağa Hizala</option>
        </select>
        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
          Kısa imza ve tarih satırları zorla iki yana yaslanmaz.
        </p>
      </div>

      {/* Dipnot Tipografisi */}
      <div className="pt-3 border-t border-slate-100 dark:border-[#1D2636]">
        <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          Dipnot Biçimi
        </span>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Yazı Boyutu</span>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="6"
                placeholder="10"
                value={form.footnoteFontSizePt}
                onChange={(e) => handleNumChange('footnoteFontSizePt', e.target.value)}
                className={`${INPUT_CLS} pr-9 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Satır Aralığı</span>
            <select
              value={form.footnoteLineSpacing}
              onChange={(e) => handleNumChange('footnoteLineSpacing', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Belirtilmedi</option>
              <option value="1">1.0 (Tek)</option>
              <option value="1.15">1.15</option>
              <option value="1.5">1.5</option>
              <option value="2">2.0 (Çift)</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
