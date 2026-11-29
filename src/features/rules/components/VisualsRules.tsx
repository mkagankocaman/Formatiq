import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface VisualsRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

export const VisualsRules: React.FC<VisualsRulesProps> = ({ form, onChange }) => {
  const handleNumChange = (field: keyof ManualRuleFormState, val: string) => {
    if (val === '') {
      onChange({ [field]: '' });
      return;
    }
    const num = parseFloat(val);
    if (!isNaN(num)) {
      onChange({ [field]: num });
    }
  };

  return (
    <div className="space-y-4">
      <SwitchToggle
        id="visualsEnabled"
        label="Tablo & Şekil Kurallarını Denetle"
        description="Tablo kenarlıkları, yazı boyutu ve görsel başlık konumlarını denetler."
        checked={form.visualsEnabled}
        onChange={(checked) => onChange({ visualsEnabled: checked })}
      />

      {form.visualsEnabled && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 dark:border-slate-700/80 dark:bg-slate-800/40">
          {/* Tablo Dikey Kenarlık Yasağı */}
          <div>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.tableVerticalBorders === 'forbid'}
                onChange={(e) =>
                  onChange({ tableVerticalBorders: e.target.checked ? 'forbid' : '' })
                }
                className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
              />
              <div>
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block">
                  Tablolarda Dikey Kenarlıkları Yasakla (APA Formatı)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Tablolarda yalnızca yatay başlık ve alt çizgilere izin verilir.
                </span>
              </div>
            </label>
          </div>

          {/* Tablo Yazı Boyutu */}
          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
            <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Tablo İçi Yazı Boyutu</span>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="6"
                placeholder="Örn: 10"
                value={form.tableFontSizePt}
                onChange={(e) => handleNumChange('tableFontSizePt', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 pr-8 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              />
              <span className="absolute right-2.5 top-1.5 text-xs text-slate-400">pt</span>
            </div>
          </div>

          {/* Başlık Konumları */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Tablo Başlığı</span>
              <select
                value={form.tableCaptionPosition}
                onChange={(e) => onChange({ tableCaptionPosition: e.target.value as any })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="above">Tablonun Üstünde</option>
                <option value="below">Tablonun Altında</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400 mb-0.5 block">Şekil/Resim Başlığı</span>
              <select
                value={form.figureCaptionPosition}
                onChange={(e) => onChange({ figureCaptionPosition: e.target.value as any })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">(Belirtilmedi)</option>
                <option value="below">Şeklin Altında</option>
                <option value="above">Şeklin Üstünde</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
