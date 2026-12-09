import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';
import { SwitchToggle } from './SwitchToggle';
import { AnimatedSubPanel } from './CollapsibleSection';

interface WordLimitRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors tabular-nums';

export const WordLimitRules: React.FC<WordLimitRulesProps> = ({ form, onChange }) => {
  const { resolvedLanguage: lang } = useLanguage();

  const handleNumChange = (field: keyof ManualRuleFormState, val: string) => {
    if (val === '') {
      onChange({ [field]: '' });
      return;
    }
    const num = parseInt(val, 10);
    if (!isNaN(num)) {
      onChange({ [field]: num });
    }
  };

  return (
    <div className="space-y-3">
      <SwitchToggle
        id="wordLimitEnabled"
        label={pickLang(lang, 'Kelime sınırını denetle', 'Audit word count limits')}
        description={pickLang(
          lang,
          'Toplam kelime sayısı alt ve üst limitlerini kontrol eder.',
          'Checks minimum and maximum total document word count.'
        )}
        checked={form.wordLimitEnabled}
        onChange={(checked) => onChange({ wordLimitEnabled: checked })}
      />

      <AnimatedSubPanel isOpen={form.wordLimitEnabled}>
        <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/80 dark:bg-[#161D2B]/55 p-3.5 grid grid-cols-2 gap-3">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
              {pickLang(lang, 'En Az', 'Minimum')}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="50"
              placeholder="2000"
              value={form.minWords}
              onChange={(e) => handleNumChange('minWords', e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
              {pickLang(lang, 'En Fazla', 'Maximum')}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="50"
              placeholder="10000"
              value={form.maxWords}
              onChange={(e) => handleNumChange('maxWords', e.target.value)}
              className={INPUT_CLS}
            />
          </div>
        </div>
      </AnimatedSubPanel>
    </div>
  );
};
