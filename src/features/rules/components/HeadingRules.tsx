import React, { useState } from 'react';
import { ManualRuleFormState, HeadingFormDetail } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';
import { SwitchToggle } from './SwitchToggle';
import { AnimatedSubPanel } from './CollapsibleSection';

interface HeadingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

function toTriStateSelectVal(val: boolean | ''): '' | 'true' | 'false' {
  if (val === true) return 'true';
  if (val === false) return 'false';
  return '';
}

function parseTriStateSelectVal(val: string): boolean | '' {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return '';
}

export const HeadingRules: React.FC<HeadingRulesProps> = ({ form, onChange }) => {
  const { resolvedLanguage: lang, t } = useLanguage();
  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3 | 4>(1);

  const levelKey = `level_${selectedLevel}` as keyof ManualRuleFormState['headings'];
  const currentHeading = form.headings[levelKey];

  const updateCurrentHeading = (patch: Partial<HeadingFormDetail>) => {
    onChange({
      headings: {
        ...form.headings,
        [levelKey]: {
          ...currentHeading,
          ...patch,
        },
      },
    });
  };

  const handleNumChange = (field: keyof HeadingFormDetail, val: string) => {
    if (val === '') {
      updateCurrentHeading({ [field]: '' });
      return;
    }
    const num = parseFloat(val);
    if (!isNaN(num)) {
      updateCurrentHeading({ [field]: num });
    }
  };

  return (
    <div className="space-y-3">
      <SwitchToggle
        id="headingsEnabled"
        label={pickLang(lang, 'Başlık kurallarını etkinleştir', 'Enable heading rules')}
        description={pickLang(
          lang,
          'H1–H4 başlıkları için punto, stil ve boşluk kontrolü.',
          'Audit font size, style, alignment, and spacing for H1–H4 headings.'
        )}
        checked={form.headingsEnabled}
        onChange={(checked) => onChange({ headingsEnabled: checked })}
      />

      <AnimatedSubPanel isOpen={form.headingsEnabled && Boolean(currentHeading)}>
        {currentHeading && (
          <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/80 dark:bg-[#161D2B]/55 p-3.5 space-y-3.5">
          {/* Level Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-slate-200/70 dark:bg-[#0C1017]/80 p-1 rounded-md border border-slate-200/60 dark:border-[#232D3F]">
            {([1, 2, 3, 4] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`h-9 rounded text-sm font-medium transition-colors cursor-pointer ${
                  selectedLevel === lvl
                    ? 'bg-white text-[#1E3A5F] shadow-2xs dark:bg-[#1E2A3E] dark:text-[#E6ECF5]'
                    : 'text-slate-600 hover:text-[#141A23] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                H{lvl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Boyut', 'Font Size')}
              </span>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="6"
                  placeholder="14"
                  value={currentHeading.sizePt}
                  onChange={(e) => handleNumChange('sizePt', e.target.value)}
                  className={`${INPUT_CLS} pr-8 tabular-nums`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
              </div>
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Sayfa Başı', 'Page Break')}
              </span>
              <select
                value={toTriStateSelectVal(currentHeading.pageBreakBefore)}
                onChange={(e) =>
                  updateCurrentHeading({ pageBreakBefore: parseTriStateSelectVal(e.target.value) })
                }
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="true">{pickLang(lang, 'Yeni Sayfadan Başla', 'Start on New Page')}</option>
                <option value="false">{pickLang(lang, 'Aynı Sayfada Devam', 'Keep on Same Page')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Kalın', 'Bold')}
              </span>
              <select
                value={toTriStateSelectVal(currentHeading.bold)}
                onChange={(e) =>
                  updateCurrentHeading({ bold: parseTriStateSelectVal(e.target.value) })
                }
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="true">{pickLang(lang, 'Kalın', 'Bold')}</option>
                <option value="false">{pickLang(lang, 'Normal', 'Regular')}</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'İtalik', 'Italic')}
              </span>
              <select
                value={toTriStateSelectVal(currentHeading.italic)}
                onChange={(e) =>
                  updateCurrentHeading({ italic: parseTriStateSelectVal(e.target.value) })
                }
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="true">{pickLang(lang, 'İtalik', 'Italic')}</option>
                <option value="false">{pickLang(lang, 'Düz', 'Regular')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Hizalama', 'Alignment')}
              </span>
              <select
                value={currentHeading.alignment}
                onChange={(e) => updateCurrentHeading({ alignment: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="left">{pickLang(lang, 'Sola', 'Left')}</option>
                <option value="center">{pickLang(lang, 'Ortala', 'Center')}</option>
                <option value="right">{pickLang(lang, 'Sağa', 'Right')}</option>
                <option value="justified">{pickLang(lang, 'İki Yana', 'Justified')}</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Harf Düzeni', 'Letter Case')}
              </span>
              <select
                value={currentHeading.caseType}
                onChange={(e) => updateCurrentHeading({ caseType: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="uppercase">{pickLang(lang, 'TÜMÜ BÜYÜK', 'ALL CAPS')}</option>
                <option value="title_case">{pickLang(lang, 'Baş Harfler Büyük', 'Title Case')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-[#232D3F]">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Önce (pt)', 'Before (pt)')}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                placeholder="12"
                value={currentHeading.spaceBeforePt}
                onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
                className={`${INPUT_CLS} tabular-nums`}
              />
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Sonra (pt)', 'After (pt)')}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                placeholder="6"
                value={currentHeading.spaceAfterPt}
                onChange={(e) => handleNumChange('spaceAfterPt', e.target.value)}
                className={`${INPUT_CLS} tabular-nums`}
              />
            </div>
          </div>
          </div>
        )}
      </AnimatedSubPanel>
    </div>
  );
};
