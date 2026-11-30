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
  'w-full h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none transition-colors';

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
    <div className="space-y-3.5">
      {/* Birincil Yazı Tipi */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
          Birincil Yazı Tipi
        </label>
        <input
          type="text"
          placeholder="Örn: Times New Roman"
          value={primaryFont}
          onChange={(e) => handlePrimaryFontChange(e.target.value)}
          className={INPUT_CLS}
        />

        <div className="flex flex-wrap gap-1 pt-0.5">
          {COMMON_FONTS.map((font) => {
            const active = primaryFont.toLowerCase() === font.toLowerCase();
            return (
              <button
                key={font}
                type="button"
                onClick={() => handlePrimaryFontChange(font)}
                className={`h-6 rounded px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-800'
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
        <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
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
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
            Yazı Boyutu
          </label>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="1"
              placeholder="12"
              value={form.fontSizePt}
              onChange={(e) => handleNumChange('fontSizePt', e.target.value)}
              className={`${INPUT_CLS} pr-7 tabular-nums`}
            />
            <span className="absolute right-2.5 top-2 text-[11px] text-zinc-400">pt</span>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
            Satır Aralığı
          </label>
          <select
            value={form.lineSpacing}
            onChange={(e) => handleNumChange('lineSpacing', e.target.value)}
            className={INPUT_CLS}
          >
            <option value="">Belirtilmedi</option>
            <option value="1.0">1.0 (Tek)</option>
            <option value="1.15">1.15</option>
            <option value="1.5">1.5</option>
            <option value="2.0">2.0 (Çift)</option>
          </select>
        </div>
      </div>

      {/* Paragraf Boşlukları & Girinti */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block truncate">
            Önce
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="0"
              value={form.spaceBeforePt}
              onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
              className={`${INPUT_CLS} px-2 pr-6 tabular-nums`}
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-zinc-400">pt</span>
          </div>
        </div>

        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block truncate">
            Sonra
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="6"
              value={form.spaceAfterPt}
              onChange={(e) => handleNumChange('spaceAfterPt', e.target.value)}
              className={`${INPUT_CLS} px-2 pr-6 tabular-nums`}
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-zinc-400">pt</span>
          </div>
        </div>

        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block truncate">
            Girinti
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.05"
              min="0"
              placeholder="1.25"
              value={form.firstLineIndentCm}
              onChange={(e) => handleNumChange('firstLineIndentCm', e.target.value)}
              className={`${INPUT_CLS} px-2 pr-6 tabular-nums`}
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-zinc-400">cm</span>
          </div>
        </div>
      </div>

      {/* Paragraf Hizalama */}
      <div>
        <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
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
        <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
          Kısa imza ve tarih satırları zorla iki yana yaslanmaz.
        </p>
      </div>

      {/* Dipnot Tipografisi */}
      <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-900">
        <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
          Dipnot Biçimi
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Yazı Boyutu</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="6"
                placeholder="10"
                value={form.footnoteFontSizePt}
                onChange={(e) => handleNumChange('footnoteFontSizePt', e.target.value)}
                className={`${INPUT_CLS} pr-7 tabular-nums`}
              />
              <span className="absolute right-2.5 top-2 text-[11px] text-zinc-400">pt</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Satır Aralığı</span>
            <select
              value={form.footnoteLineSpacing}
              onChange={(e) => handleNumChange('footnoteLineSpacing', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Belirtilmedi</option>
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
