import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';
import { SwitchToggle } from './SwitchToggle';
import { AnimatedSubPanel } from './CollapsibleSection';

interface NumberingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const SELECT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

export const NumberingRules: React.FC<NumberingRulesProps> = ({ form, onChange }) => {
  const { resolvedLanguage: lang, t } = useLanguage();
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
        label={pickLang(lang, 'Sayfa numaralandırmasını denetle', 'Audit page numbering')}
        description={pickLang(
          lang,
          'Numara konumu, sayı biçimi ve ilk sayfa görünürlüğü.',
          'Checks page number position, numeral format, and first-page visibility.'
        )}
        checked={form.pageNumberingEnabled}
        onChange={(checked) => onChange({ pageNumberingEnabled: checked })}
      />

      <AnimatedSubPanel isOpen={form.pageNumberingEnabled}>
        <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/80 dark:bg-[#161D2B]/55 p-3.5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Konum', 'Position')}
              </span>
              <select
                value={form.pageNumberPosition}
                onChange={(e) => onChange({ pageNumberPosition: e.target.value as any })}
                className={SELECT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="bottom_center">{pickLang(lang, 'Alt Orta', 'Bottom Center')}</option>
                <option value="bottom_right">{pickLang(lang, 'Alt Sağ', 'Bottom Right')}</option>
                <option value="bottom_left">{pickLang(lang, 'Alt Sol', 'Bottom Left')}</option>
                <option value="top_right">{pickLang(lang, 'Üst Sağ', 'Top Right')}</option>
                <option value="top_center">{pickLang(lang, 'Üst Orta', 'Top Center')}</option>
                <option value="top_left">{pickLang(lang, 'Üst Sol', 'Top Left')}</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Biçim', 'Format')}
              </span>
              <select
                value={form.pageNumberStyle}
                onChange={(e) => onChange({ pageNumberStyle: e.target.value as any })}
                className={SELECT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="arabic">{pickLang(lang, 'Arapça (1, 2, 3)', 'Arabic (1, 2, 3)')}</option>
                <option value="roman_lowercase">
                  {pickLang(lang, 'Küçük Roma (i, ii, iii)', 'Lowercase Roman (i, ii, iii)')}
                </option>
                <option value="roman_uppercase">
                  {pickLang(lang, 'Büyük Roma (I, II, III)', 'Uppercase Roman (I, II, III)')}
                </option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/70 dark:border-[#232D3F]">
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
              {pickLang(lang, 'İlk Sayfada Görünürlük', 'First Page Visibility')}
            </span>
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
              <option value="">{t.common.unspecified}</option>
              <option value="true">{pickLang(lang, 'İlk Sayfada Gizle', 'Hide on First Page')}</option>
              <option value="false">{pickLang(lang, 'İlk Sayfada Göster', 'Show on First Page')}</option>
            </select>
          </div>
        </div>
      </AnimatedSubPanel>
    </div>
  );
};
