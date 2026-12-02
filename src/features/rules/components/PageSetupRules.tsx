import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface PageSetupRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

export const PageSetupRules: React.FC<PageSetupRulesProps> = ({ form, onChange }) => {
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

  return (
    <div className="space-y-4">
      {/* Kağıt Boyutu ve Yönlendirme */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Kağıt Boyutu
          </label>
          <select
            value={form.paperSize}
            onChange={(e) => onChange({ paperSize: e.target.value as any })}
            className={INPUT_CLS}
          >
            <option value="">Belirtilmedi</option>
            <option value="A4">A4 (210 × 297 mm)</option>
            <option value="Letter">Letter</option>
            <option value="A5">A5 (148 × 210 mm)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Yönlendirme
          </label>
          <select
            value={form.orientation}
            onChange={(e) => onChange({ orientation: e.target.value as any })}
            className={INPUT_CLS}
          >
            <option value="">Belirtilmedi</option>
            <option value="portrait">Dikey</option>
            <option value="landscape">Yatay</option>
          </select>
        </div>
      </div>

      {/* Kenar Boşlukları */}
      <div>
        <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          Kenar Boşlukları (mm)
        </span>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Sol</span>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                placeholder="30"
                value={form.marginLeftMm}
                onChange={(e) => handleNumChange('marginLeftMm', e.target.value)}
                className={`${INPUT_CLS} pr-9 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Sağ</span>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                placeholder="25"
                value={form.marginRightMm}
                onChange={(e) => handleNumChange('marginRightMm', e.target.value)}
                className={`${INPUT_CLS} pr-9 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Üst</span>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                placeholder="30"
                value={form.marginTopMm}
                onChange={(e) => handleNumChange('marginTopMm', e.target.value)}
                className={`${INPUT_CLS} pr-9 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Alt</span>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                placeholder="25"
                value={form.marginBottomMm}
                onChange={(e) => handleNumChange('marginBottomMm', e.target.value)}
                className={`${INPUT_CLS} pr-9 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cilt Payı ve Üst/Alt Bilgi Mesafeleri */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2.5 border-t border-slate-100 dark:border-[#1D2636]">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            Cilt Payı
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="0"
              value={form.marginGutterMm}
              onChange={(e) => handleNumChange('marginGutterMm', e.target.value)}
              className={`${INPUT_CLS} pr-9 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            Üstbilgi
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="15"
              value={form.marginHeaderMm}
              onChange={(e) => handleNumChange('marginHeaderMm', e.target.value)}
              className={`${INPUT_CLS} pr-9 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            Altbilgi
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="15"
              value={form.marginFooterMm}
              onChange={(e) => handleNumChange('marginFooterMm', e.target.value)}
              className={`${INPUT_CLS} pr-9 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">mm</span>
          </div>
        </div>
      </div>

      {/* İlk Sayfa Koruması */}
      <div className="pt-2 border-t border-slate-100 dark:border-[#1D2636]">
        <SwitchToggle
          id="protectFirstPage"
          label="İlk sayfayı (kapağı) koru"
          description="Kapak sayfasının kenar boşluklarını ve düzenini korur."
          checked={form.protectFirstPage}
          onChange={(checked) => onChange({ protectFirstPage: checked })}
        />
      </div>
    </div>
  );
};
