import React, { useState } from 'react';
import { ManualRuleFormState, HeadingFormDetail } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface HeadingRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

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
    <div className="space-y-4">
      <SwitchToggle
        id="headingsEnabled"
        label="Başlık Biçimlendirmesini Denetle"
        description="H1, H2, H3 ve H4 başlık düzeyleri için özel boyut, kalınlık, italik ve boşluk kurallarını etkinleştirir."
        checked={form.headingsEnabled}
        onChange={(checked) => onChange({ headingsEnabled: checked })}
      />

      {form.headingsEnabled && currentHeading && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 dark:border-slate-700/80 dark:bg-slate-800/40">
          {/* Düzey Seçim Sekmeleri */}
          <div className="flex gap-1 border-b border-slate-200 pb-2 dark:border-slate-700">
            {([1, 2, 3, 4] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedLevel === lvl
                    ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-700 dark:text-indigo-400'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                H{lvl}
              </button>
            ))}
          </div>

          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {selectedLevel}. Derece Başlık (H{selectedLevel}) Ayarları
          </div>

          {/* Boyut & Yeni Sayfadan Başla */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Boyut (pt)</span>
              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  min="6"
                  placeholder="Örn: 14"
                  value={currentHeading.sizePt}
                  onChange={(e) => handleNumChange('sizePt', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                />
                <span className="absolute right-2.5 top-1.5 text-xs text-slate-400">pt</span>
              </div>
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Sayfa Başı</span>
              <select
                value={toTriStateSelectVal(currentHeading.pageBreakBefore)}
                onChange={(e) =>
                  updateCurrentHeading({ pageBreakBefore: parseTriStateSelectVal(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="true">Yeni Sayfadan Başlasın</option>
                <option value="false">Aynı Sayfada Devam</option>
              </select>
            </div>
          </div>

          {/* Kalınlık ve İtalik (3 durumlu: Belirtilmedi / Evet / Hayır) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Kalın (Bold)</span>
              <select
                value={toTriStateSelectVal(currentHeading.bold)}
                onChange={(e) =>
                  updateCurrentHeading({ bold: parseTriStateSelectVal(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="true">Kalın (Bold)</option>
                <option value="false">Normal (Kalın Değil)</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">İtalik (Eğik)</span>
              <select
                value={toTriStateSelectVal(currentHeading.italic)}
                onChange={(e) =>
                  updateCurrentHeading({ italic: parseTriStateSelectVal(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="true">İtalik</option>
                <option value="false">Düz (İtalik Değil)</option>
              </select>
            </div>
          </div>

          {/* Hizalama ve Harf Düzeni */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Hizalama</span>
              <select
                value={currentHeading.alignment}
                onChange={(e) => updateCurrentHeading({ alignment: e.target.value as any })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="left">Sola</option>
                <option value="center">Ortala</option>
                <option value="right">Sağa</option>
                <option value="justified">İki Yana Yasla</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Büyük / Küçük Harf</span>
              <select
                value={currentHeading.caseType}
                onChange={(e) => updateCurrentHeading({ caseType: e.target.value as any })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="uppercase">TÜMÜ BÜYÜK (UPPERCASE)</option>
                <option value="title_case">Baş Harfler Büyük (Title Case)</option>
              </select>
            </div>
          </div>

          {/* Boşluklar */}
          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Önceki Boşluk (pt)</span>
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="12"
                value={currentHeading.spaceBeforePt}
                onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Sonraki Boşluk (pt)</span>
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="6"
                value={currentHeading.spaceAfterPt}
                onChange={(e) => handleNumChange('spaceAfterPt', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
