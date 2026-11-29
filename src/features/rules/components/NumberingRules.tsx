import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface NumberingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

export const NumberingRules: React.FC<NumberingRulesProps> = ({ form, onChange }) => {
  return (
    <div className="space-y-4">
      <SwitchToggle
        id="pageNumberingEnabled"
        label="Sayfa Numaralandırmasını Denetle"
        description="Sayfa numaralarının konumu, biçimi ve ilk sayfada gizleme ayarlarını etkinleştirir."
        checked={form.pageNumberingEnabled}
        onChange={(checked) => onChange({ pageNumberingEnabled: checked })}
      />

      {form.pageNumberingEnabled && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 dark:border-slate-700/80 dark:bg-slate-800/40">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Konum</span>
              <select
                value={form.pageNumberPosition}
                onChange={(e) => onChange({ pageNumberPosition: e.target.value as any })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="bottom_center">Alt Orta (Bottom Center)</option>
                <option value="bottom_right">Alt Sağ (Bottom Right)</option>
                <option value="top_right">Üst Sağ (Top Right)</option>
                <option value="top_center">Üst Orta (Top Center)</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Numara Stili</span>
              <select
                value={form.pageNumberStyle}
                onChange={(e) => onChange({ pageNumberStyle: e.target.value as any })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="arabic">Arapça (1, 2, 3...)</option>
                <option value="roman_lowercase">Küçük Roma (i, ii, iii...)</option>
                <option value="roman_uppercase">Büyük Roma (I, II, III...)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.hideFirstPageNumber)}
                onChange={(e) => onChange({ hideFirstPageNumber: e.target.checked })}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
              />
              <span className="text-xs text-slate-700 dark:text-slate-300">
                İlk Sayfada Gizle
              </span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
