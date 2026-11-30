import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface PageSetupRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none transition-colors';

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
    <div className="space-y-3.5">
      {/* Kağıt Boyutu ve Yönlendirme */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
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
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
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
        <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
          Kenar Boşlukları (mm)
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Sol</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="30"
                value={form.marginLeftMm}
                onChange={(e) => handleNumChange('marginLeftMm', e.target.value)}
                className={`${INPUT_CLS} pr-8 tabular-nums`}
              />
              <span className="absolute right-2.5 top-2 text-[11px] text-zinc-400">mm</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Sağ</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="25"
                value={form.marginRightMm}
                onChange={(e) => handleNumChange('marginRightMm', e.target.value)}
                className={`${INPUT_CLS} pr-8 tabular-nums`}
              />
              <span className="absolute right-2.5 top-2 text-[11px] text-zinc-400">mm</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Üst</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="30"
                value={form.marginTopMm}
                onChange={(e) => handleNumChange('marginTopMm', e.target.value)}
                className={`${INPUT_CLS} pr-8 tabular-nums`}
              />
              <span className="absolute right-2.5 top-2 text-[11px] text-zinc-400">mm</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Alt</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="25"
                value={form.marginBottomMm}
                onChange={(e) => handleNumChange('marginBottomMm', e.target.value)}
                className={`${INPUT_CLS} pr-8 tabular-nums`}
              />
              <span className="absolute right-2.5 top-2 text-[11px] text-zinc-400">mm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cilt Payı ve Üst/Alt Bilgi Mesafeleri */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-900">
        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block truncate">
            Cilt Payı
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="0"
              value={form.marginGutterMm}
              onChange={(e) => handleNumChange('marginGutterMm', e.target.value)}
              className={`${INPUT_CLS} px-2 pr-7 tabular-nums`}
            />
            <span className="absolute right-2 top-2 text-[10px] text-zinc-400">mm</span>
          </div>
        </div>

        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block truncate">
            Üstbilgi
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="15"
              value={form.marginHeaderMm}
              onChange={(e) => handleNumChange('marginHeaderMm', e.target.value)}
              className={`${INPUT_CLS} px-2 pr-7 tabular-nums`}
            />
            <span className="absolute right-2 top-2 text-[10px] text-zinc-400">mm</span>
          </div>
        </div>

        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block truncate">
            Altbilgi
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="15"
              value={form.marginFooterMm}
              onChange={(e) => handleNumChange('marginFooterMm', e.target.value)}
              className={`${INPUT_CLS} px-2 pr-7 tabular-nums`}
            />
            <span className="absolute right-2 top-2 text-[10px] text-zinc-400">mm</span>
          </div>
        </div>
      </div>

      {/* İlk Sayfa Koruması */}
      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-900">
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
