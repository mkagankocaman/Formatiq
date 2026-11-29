import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface PageSetupRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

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
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Kağıt Boyutu
          </label>
          <select
            value={form.paperSize}
            onChange={(e) => onChange({ paperSize: e.target.value as any })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">(Belirtilmedi)</option>
            <option value="A4">A4 (210 × 297 mm)</option>
            <option value="Letter">Letter (8.5 × 11 in)</option>
            <option value="A5">A5 (148 × 210 mm)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Yönlendirme
          </label>
          <select
            value={form.orientation}
            onChange={(e) => onChange({ orientation: e.target.value as any })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">(Belirtilmedi)</option>
            <option value="portrait">Dikey (Portrait)</option>
            <option value="landscape">Yatay (Landscape)</option>
          </select>
        </div>
      </div>

      {/* Kenar Boşlukları (Margins mm) */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Kenar Boşlukları (mm)
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Sol (İç / Cilt)</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="Örn: 30"
                value={form.marginLeftMm}
                onChange={(e) => handleNumChange('marginLeftMm', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
              <span className="absolute right-2.5 top-2 text-xs text-slate-400">mm</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Sağ (Dış)</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="Örn: 25"
                value={form.marginRightMm}
                onChange={(e) => handleNumChange('marginRightMm', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
              <span className="absolute right-2.5 top-2 text-xs text-slate-400">mm</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Üst</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="Örn: 30"
                value={form.marginTopMm}
                onChange={(e) => handleNumChange('marginTopMm', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
              <span className="absolute right-2.5 top-2 text-xs text-slate-400">mm</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Alt</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="Örn: 25"
                value={form.marginBottomMm}
                onChange={(e) => handleNumChange('marginBottomMm', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
              <span className="absolute right-2.5 top-2 text-xs text-slate-400">mm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cilt Payı ve Üst/Alt Bilgi Mesafeleri */}
      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/60">
        <div>
          <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block truncate" title="Cilt Payı">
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
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 pr-7 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-slate-400">mm</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block truncate" title="Üst Bilgi Mesafesi">
            Üst Bilgi
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="15"
              value={form.marginHeaderMm}
              onChange={(e) => handleNumChange('marginHeaderMm', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 pr-7 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-slate-400">mm</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block truncate" title="Alt Bilgi Mesafesi">
            Alt Bilgi
          </span>
          <div className="relative">
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="15"
              value={form.marginFooterMm}
              onChange={(e) => handleNumChange('marginFooterMm', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 pr-7 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
            <span className="absolute right-1.5 top-2 text-[10px] text-slate-400">mm</span>
          </div>
        </div>
      </div>

      {/* İlk Sayfa (Kapak) Koruması */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60">
        <SwitchToggle
          id="protectFirstPage"
          label="İlk Sayfayı (Kapağı) Koru"
          description="Kapak sayfasındaki özel kenar boşlukları ve düzeni denetim/düzeltmede korur."
          checked={form.protectFirstPage}
          onChange={(checked) => onChange({ protectFirstPage: checked })}
        />
      </div>
    </div>
  );
};
