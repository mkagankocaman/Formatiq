import React from 'react';
import { ManualRuleFormState } from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';
import { SwitchToggle } from './SwitchToggle';
import { AnimatedSubPanel } from './CollapsibleSection';

interface VisualsRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const INPUT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

export const VisualsRules: React.FC<VisualsRulesProps> = ({ form, onChange }) => {
  const { resolvedLanguage: lang, t } = useLanguage();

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
        label={pickLang(lang, 'Tablo, şekil ve alıntı kuralları', 'Table, figure & quote rules')}
        description={pickLang(
          lang,
          'Tablo kenarlığı, ayrı başlık puntoları, başlık konumları ve blok alıntı ayarları.',
          'Checks table borders, caption sizes & positions, and block quote formatting.'
        )}
        checked={form.visualsEnabled}
        onChange={(checked) => onChange({ visualsEnabled: checked })}
      />

      <AnimatedSubPanel isOpen={form.visualsEnabled}>
        <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/80 dark:bg-[#161D2B]/55 p-3.5 space-y-3.5">
          {/* Subgroup 1: Table Rules */}
          <div className="space-y-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {pickLang(lang, 'Tablo', 'Tables')}
            </span>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Tablo Dikey Kenarlıkları', 'Table Vertical Borders')}
              </span>
              <select
                value={form.tableVerticalBorders}
                onChange={(e) => onChange({ tableVerticalBorders: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="forbid">
                  {pickLang(lang, 'Yasakla (Dikey Çizgisiz / APA)', 'Forbid (No Vertical Lines / APA)')}
                </option>
                <option value="allow">
                  {pickLang(lang, 'Zorunlu Tut (Tam Kenarlıklı)', 'Require (Full Grid Borders)')}
                </option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                  {pickLang(lang, 'Tablo İçi Punto', 'Table Cell Size')}
                </span>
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
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                    pt
                  </span>
                </div>
              </div>

              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                  {pickLang(lang, 'Başlık Puntosu', 'Caption Size')}
                </span>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="6"
                    placeholder="11"
                    value={form.tableCaptionFontSizePt}
                    onChange={(e) => handleNumChange('tableCaptionFontSizePt', e.target.value)}
                    className={`${INPUT_CLS} pr-8 tabular-nums`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                    pt
                  </span>
                </div>
              </div>
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Tablo Başlığı Konumu', 'Table Caption Position')}
              </span>
              <select
                value={form.tableCaptionPosition}
                onChange={(e) => onChange({ tableCaptionPosition: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="above">{pickLang(lang, 'Tablo Üstünde', 'Above Table')}</option>
                <option value="below">{pickLang(lang, 'Tablo Altında', 'Below Table')}</option>
              </select>
            </div>
          </div>

          {/* Subgroup 2: Figure / Image Rules */}
          <div className="space-y-3 pt-3 border-t border-slate-200/70 dark:border-[#232D3F]">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {pickLang(lang, 'Şekil / Görsel', 'Figures / Images')}
            </span>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                  {pickLang(lang, 'Başlık Puntosu', 'Caption Size')}
                </span>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="6"
                    placeholder="11"
                    value={form.figureCaptionFontSizePt}
                    onChange={(e) => handleNumChange('figureCaptionFontSizePt', e.target.value)}
                    className={`${INPUT_CLS} pr-8 tabular-nums`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                    pt
                  </span>
                </div>
              </div>

              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                  {pickLang(lang, 'Başlık Konumu', 'Caption Position')}
                </span>
                <select
                  value={form.figureCaptionPosition}
                  onChange={(e) => onChange({ figureCaptionPosition: e.target.value as any })}
                  className={INPUT_CLS}
                >
                  <option value="">{t.common.unspecified}</option>
                  <option value="below">{pickLang(lang, 'Şekil Altında', 'Below Figure')}</option>
                  <option value="above">{pickLang(lang, 'Şekil Üstünde', 'Above Figure')}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Subgroup 3: Block Quote Rules */}
          <div className="space-y-3 pt-3 border-t border-slate-200/70 dark:border-[#232D3F]">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {pickLang(lang, 'Blok Alıntı', 'Block Quotes')}
            </span>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                  {pickLang(lang, 'Alıntı Puntosu', 'Quote Font Size')}
                </span>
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
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                    pt
                  </span>
                </div>
              </div>

              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                  {pickLang(lang, 'Sol Girinti', 'Left Indent')}
                </span>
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
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                    cm
                  </span>
                </div>
              </div>
            </div>

            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
                {pickLang(lang, 'Satır Aralığı', 'Line Spacing')}
              </span>
              <select
                value={form.blockQuoteLineSpacing}
                onChange={(e) => handleNumChange('blockQuoteLineSpacing', e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">{t.common.unspecified}</option>
                <option value="1">{pickLang(lang, '1.0 (Tek)', '1.0 (Single)')}</option>
                <option value="1.15">1.15</option>
                <option value="1.5">1.5</option>
                <option value="2">{pickLang(lang, '2.0 (Çift)', '2.0 (Double)')}</option>
              </select>
            </div>
          </div>
        </div>
      </AnimatedSubPanel>
    </div>
  );
};
