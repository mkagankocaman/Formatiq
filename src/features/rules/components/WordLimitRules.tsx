import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface WordLimitRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

export const WordLimitRules: React.FC<WordLimitRulesProps> = ({ form, onChange }) => {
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
    <div className="space-y-4">
      <SwitchToggle
        id="wordLimitEnabled"
        label="Toplam Kelime Sınırını Denetle"
        description="Belgenin toplam kelime sayısının belirlenen alt/üst sınırlara uygunluğunu kontrol eder."
        checked={form.wordLimitEnabled}
        onChange={(checked) => onChange({ wordLimitEnabled: checked })}
      />

      {form.wordLimitEnabled && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 dark:border-slate-700/80 dark:bg-slate-800/40">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Minimum Kelime</span>
              <input
                type="number"
                min="0"
                step="50"
                placeholder="Örn: 2000"
                value={form.minWords}
                onChange={(e) => handleNumChange('minWords', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Maksimum Kelime</span>
              <input
                type="number"
                min="0"
                step="50"
                placeholder="Örn: 10000"
                value={form.maxWords}
                onChange={(e) => handleNumChange('maxWords', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
