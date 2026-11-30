import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { SwitchToggle } from './SwitchToggle';

interface VisualsRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-11 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-base text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none transition-colors';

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
    <div className="space-y-3">
      <SwitchToggle
        id="visualsEnabled"
        label="Tablo, şekil ve alıntı kuralları"
        description="Tablo kenarlığı, punto, başlık konumu ve blok alıntı ayarları."
        checked={form.visualsEnabled}
        onChange={(checked) => onChange({ visualsEnabled: checked })}
      />

      {form.visualsEnabled && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-3.5 space-y-3">
          <div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">
              Tablo Dikey Kenarlıkları
            </span>
            <select
              value={form.tableVerticalBorders}
              onChange={(e) => onChange({ tableVerticalBorders: e.target.value as any })}
              className={INPUT_CLS}
            >
              <option value="">Belirtilmedi</option>
              <option value="forbid">Yasakla (Dikey Çizgisiz / APA)</option>
              <option value="allow">Zorunlu Tut (Tam Kenarlıklı)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-200/60 dark:border-zinc-800">
            <div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">Tablo Puntosu</span>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="6"
                  placeholder="10"
                  value={form.tableFontSizePt}
                  onChange={(e) => handleNumChange('tableFontSizePt', e.target.value)}
                  className={`${INPUT_CLS} pr-8 tabular-nums`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 pointer-events-none">pt</span>
              </div>
            </div>

            <div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">Başlık Puntosu</span>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="6"
                  placeholder="11"
                  value={form.captionFontSizePt}
                  onChange={(e) => handleNumChange('captionFontSizePt', e.target.value)}
                  className={`${INPUT_CLS} pr-8 tabular-nums`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 pointer-events-none">pt</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-200/60 dark:border-zinc-800">
            <div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">Tablo Başlığı</span>
              <select
                value={form.tableCaptionPosition}
                onChange={(e) => onChange({ tableCaptionPosition: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="above">Tablo Üstünde</option>
                <option value="below">Tablo Altında</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">Şekil Başlığı</span>
              <select
                value={form.figureCaptionPosition}
                onChange={(e) => onChange({ figureCaptionPosition: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">Belirtilmedi</option>
                <option value="below">Şekil Altında</option>
                <option value="above">Şekil Üstünde</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-200/60 dark:border-zinc-800">
            <div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">Alıntı Puntosu</span>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="6"
                  placeholder="11"
                  value={form.blockQuoteFontSizePt}
                  onChange={(e) => handleNumChange('blockQuoteFontSizePt', e.target.value)}
                  className={`${INPUT_CLS} pr-8 tabular-nums`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 pointer-events-none">pt</span>
              </div>
            </div>

            <div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 block">Alıntı Girintisi</span>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="1.25"
                  value={form.blockQuoteLeftIndentCm}
                  onChange={(e) => handleNumChange('blockQuoteLeftIndentCm', e.target.value)}
                  className={`${INPUT_CLS} pr-9 tabular-nums`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 pointer-events-none">cm</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
