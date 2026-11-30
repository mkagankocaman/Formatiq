import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface NumberingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const SELECT_CLS =
  'w-full h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none transition-colors';

export const NumberingRules: React.FC<NumberingRulesProps> = ({ form, onChange }) => {
  const hideFirstVal =
    form.hideFirstPageNumber === true
      ? 'true'
      : form.hideFirstPageNumber === false
      ? 'false'
      : '';

  return (
    <div className="space-y-3">
      <SwitchToggle
        id="pageNumberingEnabled"
        label="Sayfa numaralandırmasını denetle"
        description="Numara konumu, sayı biçimi ve ilk sayfa görünürlüğü."
        checked={form.pageNumberingEnabled}
        onChange={(checked) => onChange({ pageNumberingEnabled: checked })}
      />

      {form.pageNumberingEnabled && (
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Konum</span>
              <select
                value={form.pageNumberPosition}
                onChange={(e) => onChange({ pageNumberPosition: e.target.value as any })}
                className={SELECT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="bottom_center">Alt Orta</option>
                <option value="bottom_right">Alt Sağ</option>
                <option value="bottom_left">Alt Sol</option>
                <option value="top_right">Üst Sağ</option>
                <option value="top_center">Üst Orta</option>
                <option value="top_left">Üst Sol</option>
              </select>
            </div>

            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Biçim</span>
              <select
                value={form.pageNumberStyle}
                onChange={(e) => onChange({ pageNumberStyle: e.target.value as any })}
                className={SELECT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="arabic">Arapça (1, 2, 3)</option>
                <option value="roman_lowercase">Küçük Roma (i, ii, iii)</option>
                <option value="roman_uppercase">Büyük Roma (I, II, III)</option>
              </select>
            </div>
          </div>

          <div className="pt-1.5 border-t border-zinc-200/60 dark:border-zinc-800">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">İlk Sayfada Görünürlük</span>
            <select
              value={hideFirstVal}
              onChange={(e) => {
                const v = e.target.value;
                onChange({
                  hideFirstPageNumber: v === 'true' ? true : v === 'false' ? false : '',
                });
              }}
              className={SELECT_CLS}
            >
              <option value="">Belirtilmedi</option>
              <option value="true">İlk Sayfada Gizle</option>
              <option value="false">İlk Sayfada Göster</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
