import React, { useState } from 'react';
import { ManualRuleFormState, HeadingFormDetail } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface HeadingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none transition-colors';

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
        label="Başlık kurallarını etkinleştir"
        description="H1–H4 başlıkları için punto, stil ve boşluk kontrolü."
        checked={form.headingsEnabled}
        onChange={(checked) => onChange({ headingsEnabled: checked })}
      />

      {form.headingsEnabled && currentHeading && (
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-3 space-y-2.5">
          {/* Düzey Sekmeleri */}
          <div className="grid grid-cols-4 gap-1 bg-zinc-200/70 dark:bg-zinc-800/80 p-0.5 rounded-md">
            {([1, 2, 3, 4] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`h-6 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                  selectedLevel === lvl
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-950 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                H{lvl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Boyut</span>
              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  min="6"
                  placeholder="14"
                  value={currentHeading.sizePt}
                  onChange={(e) => handleNumChange('sizePt', e.target.value)}
                  className={`${INPUT_CLS} pr-7 tabular-nums`}
                />
                <span className="absolute right-2 top-2 text-[11px] text-zinc-400">pt</span>
              </div>
            </div>

            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Sayfa Başı</span>
              <select
                value={toTriStateSelectVal(currentHeading.pageBreakBefore)}
                onChange={(e) =>
                  updateCurrentHeading({ pageBreakBefore: parseTriStateSelectVal(e.target.value) })
                }
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="true">Yeni Sayfadan Başla</option>
                <option value="false">Aynı Sayfada Devam</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Kalın</span>
              <select
                value={toTriStateSelectVal(currentHeading.bold)}
                onChange={(e) =>
                  updateCurrentHeading({ bold: parseTriStateSelectVal(e.target.value) })
                }
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="true">Kalın</option>
                <option value="false">Normal</option>
              </select>
            </div>

            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">İtalik</span>
              <select
                value={toTriStateSelectVal(currentHeading.italic)}
                onChange={(e) =>
                  updateCurrentHeading({ italic: parseTriStateSelectVal(e.target.value) })
                }
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="true">İtalik</option>
                <option value="false">Düz</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Hizalama</span>
              <select
                value={currentHeading.alignment}
                onChange={(e) => updateCurrentHeading({ alignment: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="left">Sola</option>
                <option value="center">Ortala</option>
                <option value="right">Sağa</option>
                <option value="justified">İki Yana</option>
              </select>
            </div>

            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Harf Düzeni</span>
              <select
                value={currentHeading.caseType}
                onChange={(e) => updateCurrentHeading({ caseType: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="uppercase">TÜMÜ BÜYÜK</option>
                <option value="title_case">Baş Harfler Büyük</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1.5 border-t border-zinc-200/60 dark:border-zinc-800">
            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Önce (pt)</span>
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="12"
                value={currentHeading.spaceBeforePt}
                onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
                className={`${INPUT_CLS} tabular-nums`}
              />
            </div>

            <div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-0.5 block">Sonra (pt)</span>
              <input
                type="number"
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
    </div>
  );
};
