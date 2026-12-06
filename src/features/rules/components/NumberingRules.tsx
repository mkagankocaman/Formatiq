import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';
import { AnimatedSubPanel } from './CollapsibleSection';

interface NumberingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const SELECT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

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

      <AnimatedSubPanel isOpen={form.pageNumberingEnabled}>
        <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/80 dark:bg-[#161D2B]/55 p-3.5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Konum</span>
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
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Biçim</span>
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

          <div className="pt-2 border-t border-slate-200/70 dark:border-[#232D3F]">
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">İlk Sayfada Görünürlük</span>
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
      </AnimatedSubPanel>
    </div>
  );
};
