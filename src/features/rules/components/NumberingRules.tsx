import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface NumberingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

export const NumberingRules: React.FC<NumberingRulesProps> = ({ form, onChange }) => {
  const hideFirstVal =
    form.hideFirstPageNumber === true
      ? 'true'
      : form.hideFirstPageNumber === false
      ? 'false'
      : '';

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
                <option value="bottom_center">Alt Orta</option>
                <option value="bottom_right">Alt Sağ</option>
                <option value="bottom_left">Alt Sol</option>
                <option value="top_right">Üst Sağ</option>
                <option value="top_center">Üst Orta</option>
                <option value="top_left">Üst Sol</option>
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
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">İlk Sayfada Sayfa Numarası</span>
            <select
              value={hideFirstVal}
              onChange={(e) => {
                const v = e.target.value;
                onChange({
                  hideFirstPageNumber: v === 'true' ? true : v === 'false' ? false : '',
                });
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="">(Belirtilmedi)</option>
              <option value="true">İlk Sayfada Gizle</option>
              <option value="false">İlk Sayfada Göster</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
