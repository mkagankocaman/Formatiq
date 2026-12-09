import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { ManualRuleFormState } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';
import {
  AcademicPresetId,
  PresetPaperStandard,
  buildAcademicPresetForm,
  detectMatchingAcademicPreset,
  getAcademicPresets,
} from '../presets/academicPresets';

interface AcademicPresetsPanelProps {
  currentForm: ManualRuleFormState;
  onApplyPreset: (form: ManualRuleFormState) => void;
}

export const AcademicPresetsPanel: React.FC<AcademicPresetsPanelProps> = ({
  currentForm,
  onApplyPreset,
}) => {
  const { resolvedLanguage } = useLanguage();
  const presets = useMemo(
    () => getAcademicPresets(resolvedLanguage),
    [resolvedLanguage]
  );

  const matchedPreset = useMemo(
    () => detectMatchingAcademicPreset(currentForm),
    [currentForm]
  );

  const [paperStandard, setPaperStandard] = useState<PresetPaperStandard>(
    () => matchedPreset?.paperStandard ?? 'A4'
  );
  const [lastApplied, setLastApplied] = useState<{
    presetId: AcademicPresetId;
    name: string;
    paperStandard: PresetPaperStandard;
  } | null>(null);

  const handleApply = (presetId: AcademicPresetId, name: string) => {
    const nextForm = buildAcademicPresetForm(presetId, paperStandard);
    onApplyPreset(nextForm);
    setLastApplied({ presetId, name, paperStandard });
  };

  const paperStandardLabel = pickLang(
    resolvedLanguage,
    'Kağıt Standardı',
    'Paper Standard'
  );

  return (
    <div className="space-y-3">
      {/* Paper Standard Segment Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {paperStandardLabel}
          </span>
          <div
            role="group"
            aria-label={paperStandardLabel}
            className="inline-flex rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8] dark:bg-[#161D2B] p-0.5"
          >
            {(['A4', 'Letter'] as const).map((standard) => {
              const active = paperStandard === standard;
              return (
                <button
                  key={standard}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPaperStandard(standard)}
                  className={`h-7 px-2.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1E3A5F] text-white dark:bg-[#284B7A] dark:text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#141A23] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {standard === 'A4' ? 'A4' : 'US Letter'}
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-snug">
          {pickLang(
            resolvedLanguage,
            'Şablon uygulanırken önceki kurallar sıfırlanır; IEEE marjları kağıt seçimine göre uyarlanır.',
            'Applying a preset resets previous rules; IEEE margins adapt to the selected paper size.'
          )}
        </p>
      </div>

      {/* Confirmation Banner */}
      {lastApplied &&
        matchedPreset &&
        matchedPreset.presetId === lastApplied.presetId &&
        matchedPreset.paperStandard === lastApplied.paperStandard && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-lg border border-emerald-200/90 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300"
          >
            <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="leading-snug">
              <strong className="font-semibold">
                {lastApplied.name} ({lastApplied.paperStandard === 'A4' ? 'A4' : 'US Letter'})
              </strong>{' '}
              {pickLang(resolvedLanguage, 'şablonu uygulandı.', 'preset applied.')}
            </span>
          </div>
        )}

      {/* Preset Cards */}
      <div className="space-y-2.5">
        {presets.map((preset) => {
          const isExactActive =
            matchedPreset?.presetId === preset.id &&
            matchedPreset.paperStandard === paperStandard;
          const isOtherPaperActive =
            matchedPreset?.presetId === preset.id &&
            matchedPreset.paperStandard !== paperStandard;
          const summaryItems = preset.getSummaryItems(paperStandard);

          return (
            <div
              key={preset.id}
              title={preset.description}
              className={`rounded-lg border p-3 transition-colors ${
                isExactActive
                  ? 'border-[#1E3A5F]/60 dark:border-[#6B93C6]/60 bg-[#F3F5F8]/90 dark:bg-[#161D2B]'
                  : 'border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/55 dark:bg-[#161D2B]/65 hover:border-slate-300 dark:hover:border-[#2F3D54]'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm font-semibold text-[#141A23] dark:text-[#E6ECF5] leading-tight">
                      {preset.name}
                    </h3>
                    <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-white dark:bg-[#111620] text-[#1E3A5F] dark:text-[#7BA3D6] border border-slate-200/90 dark:border-[#232D3F]">
                      {preset.editionBadge}
                    </span>
                    {isOtherPaperActive && matchedPreset && (
                      <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/50">
                        {pickLang(
                          resolvedLanguage,
                          matchedPreset.paperStandard === 'A4' ? 'A4 aktif' : 'Letter aktif',
                          matchedPreset.paperStandard === 'A4' ? 'A4 active' : 'Letter active'
                        )}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {preset.domainLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleApply(preset.id, preset.name)}
                  aria-label={pickLang(
                    resolvedLanguage,
                    `${preset.name} (${paperStandard === 'A4' ? 'A4' : 'US Letter'}) şablonunu uygula`,
                    `Apply ${preset.name} (${paperStandard === 'A4' ? 'A4' : 'US Letter'}) preset`
                  )}
                  className={`h-8 px-3 rounded-md text-xs font-medium shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isExactActive
                      ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white'
                      : 'bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-[#284B7A] dark:hover:bg-[#315A91] text-white'
                  }`}
                >
                  {isExactActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {isExactActive
                      ? pickLang(resolvedLanguage, 'Uygulandı', 'Applied')
                      : pickLang(resolvedLanguage, 'Uygula', 'Apply')}
                  </span>
                </button>
              </div>

              <ul className="mt-2 pt-2 border-t border-slate-200/70 dark:border-[#232D3F]/80 space-y-1">
                {summaryItems.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-snug"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1 w-1 rounded-full shrink-0 bg-[#1E3A5F]/60 dark:bg-[#7BA3D6]/70"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
};
