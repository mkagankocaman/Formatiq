import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { FontSizePair, ManualRuleFormState } from '../../../types/document';
import {
  normalizeFontSizePairsFromForm,
  syncTypographyFieldsFromPairs,
} from '../../../core/rules/ruleCompiler';
import { pickLang, useLanguage } from '../../../i18n';

interface TypographyRulesProps {
  form: ManualRuleFormState;
  onChange: (patch: Partial<ManualRuleFormState>) => void;
}

const COMMON_FONTS = [
  'Times New Roman',
  'Calibri',
  'Arial',
  'Aptos',
  'Georgia',
  'Cambria',
];

const INPUT_CLS =
  'w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] px-3 text-base text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors';

function buildPairSignature(pairs: FontSizePair[]): string {
  return JSON.stringify(
    pairs.map((p) => ({
      f: p.fontFamily.trim().toLowerCase(),
      s: p.sizePt,
    }))
  );
}

export const TypographyRules: React.FC<TypographyRulesProps> = ({ form, onChange }) => {
  const { resolvedLanguage: lang, t } = useLanguage();
  const initialPairs = normalizeFontSizePairsFromForm(form);
  const [rows, setRows] = useState<FontSizePair[]>(() =>
    initialPairs.length > 0 ? initialPairs : [{ fontFamily: '', sizePt: '' }]
  );
  const [activeRowIdx, setActiveRowIdx] = useState(0);
  const lastEmittedSigRef = useRef<string>(buildPairSignature(initialPairs));

  // Re-sync local rows when external actions (presets, AI import, reset) update the form
  useEffect(() => {
    const incomingPairs = normalizeFontSizePairsFromForm(form);
    const incomingSig = buildPairSignature(incomingPairs);
    if (incomingSig !== lastEmittedSigRef.current) {
      setRows(incomingPairs.length > 0 ? incomingPairs : [{ fontFamily: '', sizePt: '' }]);
      setActiveRowIdx(0);
      lastEmittedSigRef.current = incomingSig;
    }
  }, [form.fontSizePairs, form.allowedFonts, form.fontSizePt]);

  const commitRows = (nextRows: FontSizePair[]) => {
    const safeRows: FontSizePair[] =
      nextRows.length > 0 ? nextRows : [{ fontFamily: '', sizePt: '' }];
    setRows(safeRows);
    const synced = syncTypographyFieldsFromPairs(safeRows);
    lastEmittedSigRef.current = buildPairSignature(
      normalizeFontSizePairsFromForm(synced)
    );
    onChange(synced);
  };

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

  const safeActiveIdx = Math.min(activeRowIdx, Math.max(0, rows.length - 1));
  const activeRowFont = rows[safeActiveIdx]?.fontFamily || '';

  const handleRowFontChange = (idx: number, val: string) => {
    const nextRows = rows.map((row, i) =>
      i === idx ? { ...row, fontFamily: val } : row
    );
    commitRows(nextRows);
  };

  const handleRowFontBlur = (idx: number) => {
    const current = rows[idx];
    if (!current) return;
    const trimmed = current.fontFamily.trim();
    if (trimmed !== current.fontFamily) {
      const nextRows = rows.map((row, i) =>
        i === idx ? { ...row, fontFamily: trimmed } : row
      );
      commitRows(nextRows);
    }
  };

  const handleRowSizeChange = (idx: number, val: string) => {
    let nextSize: number | '' = '';
    if (val !== '') {
      const parsed = parseFloat(val);
      if (isNaN(parsed)) return;
      nextSize = parsed;
    }
    const nextRows = rows.map((row, i) =>
      i === idx ? { ...row, sizePt: nextSize } : row
    );
    commitRows(nextRows);
  };

  const handleAddRow = () => {
    const nextRows = [...rows, { fontFamily: '', sizePt: '' as const }];
    setActiveRowIdx(nextRows.length - 1);
    commitRows(nextRows);
  };

  const handleRemoveOrClearRow = (idx: number) => {
    if (rows.length <= 1) {
      setActiveRowIdx(0);
      commitRows([{ fontFamily: '', sizePt: '' }]);
      return;
    }
    const nextRows = rows.filter((_, i) => i !== idx);
    setActiveRowIdx((prev) =>
      prev >= nextRows.length ? nextRows.length - 1 : prev
    );
    commitRows(nextRows);
  };

  const handleQuickFontPick = (font: string) => {
    const nextRows = rows.map((row, i) =>
      i === safeActiveIdx ? { ...row, fontFamily: font } : row
    );
    commitRows(nextRows);
  };

  return (
    <div className="space-y-4">
      {/* Font–Size Pairing Rows */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            {pickLang(lang, 'Yazı Tipi ve Punto Eşleşmeleri', 'Font & Size Pairs')}
          </label>
          {rows.length > 1 && (
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
              {pickLang(lang, `${rows.length} eşleşme`, `${rows.length} pairs`)}
            </span>
          )}
        </div>

        <div className="space-y-2">
          {rows.map((row, idx) => {
            const hasRowValue = row.fontFamily.trim() !== '' || row.sizePt !== '';
            const isSelectedRow = rows.length > 1 && idx === safeActiveIdx;

            return (
              <div
                key={idx}
                className={`flex items-center gap-2 rounded-md transition-colors ${
                  isSelectedRow
                    ? 'ring-1 ring-[#1E3A5F]/25 dark:ring-[#6B93C6]/35 p-1 -m-1 bg-[#F3F5F8]/60 dark:bg-[#161D2B]/40'
                    : ''
                }`}
              >
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    aria-label={pickLang(lang, `Yazı Tipi ${idx + 1}`, `Font Family ${idx + 1}`)}
                    placeholder={
                      idx === 0
                        ? pickLang(lang, 'Örn: Times New Roman', 'e.g. Times New Roman')
                        : pickLang(lang, 'Alternatif yazı tipi', 'Alternative font family')
                    }
                    value={row.fontFamily}
                    onFocus={() => setActiveRowIdx(idx)}
                    onChange={(e) => handleRowFontChange(idx, e.target.value)}
                    onBlur={() => handleRowFontBlur(idx)}
                    className={INPUT_CLS}
                  />
                </div>

                <div className="relative w-24 shrink-0">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="1"
                    aria-label={pickLang(lang, `Punto ${idx + 1}`, `Font Size ${idx + 1}`)}
                    placeholder={idx === 0 ? '12' : '11'}
                    value={row.sizePt}
                    onFocus={() => setActiveRowIdx(idx)}
                    onChange={(e) => handleRowSizeChange(idx, e.target.value)}
                    className={`${INPUT_CLS} pr-8 tabular-nums`}
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                    pt
                  </span>
                </div>

                {rows.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveOrClearRow(idx)}
                    title={pickLang(lang, 'Satırı sil', 'Remove row')}
                    aria-label={pickLang(
                      lang,
                      `Eşleşme satırı ${idx + 1} sil`,
                      `Remove font–size pair ${idx + 1}`
                    )}
                    className="w-9 h-11 shrink-0 flex items-center justify-center rounded-md border border-slate-200/90 dark:border-[#232D3F] text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:border-rose-900/50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : hasRowValue ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveOrClearRow(idx)}
                    title={pickLang(lang, 'Satırı temizle', 'Clear row')}
                    aria-label={pickLang(
                      lang,
                      'Yazı tipi ve punto satırını temizle',
                      'Clear font and size row'
                    )}
                    className="w-9 h-11 shrink-0 flex items-center justify-center rounded-md border border-slate-200/90 dark:border-[#232D3F] text-slate-400 hover:text-slate-600 hover:bg-[#F3F5F8] dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-[#161D2B] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Quick Font Picker */}
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {COMMON_FONTS.map((font) => {
            const active = activeRowFont.trim().toLowerCase() === font.toLowerCase();
            return (
              <button
                key={font}
                type="button"
                onClick={() => handleQuickFontPick(font)}
                className={`h-8 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white'
                    : 'bg-[#F3F5F8] text-slate-600 hover:bg-slate-200/70 dark:bg-[#161D2B] dark:text-slate-300 dark:hover:bg-[#1E283A] border border-slate-200/90 dark:border-[#232D3F]'
                }`}
              >
                {font}
              </button>
            );
          })}
        </div>

        {/* Add Alternative Font–Size Pair */}
        <button
          type="button"
          onClick={handleAddRow}
          className="w-full h-9 rounded-md border border-dashed border-slate-300 dark:border-[#2B374C] text-xs font-medium text-[#1E3A5F] dark:text-[#7BA3D6] hover:bg-[#F3F5F8] dark:hover:bg-[#161D2B] hover:border-[#1E3A5F]/50 dark:hover:border-[#6B93C6]/60 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{pickLang(lang, 'Alternatif Font–Punto Ekle', 'Add Alternative Font–Size Pair')}</span>
        </button>

        {rows.length > 1 && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-snug">
            {pickLang(
              lang,
              'Birden fazla eşleşme tanımlandığında belge gövdesinde tek bir geçerli çiftin tutarlı kullanımı denetlenir.',
              'When multiple pairs are defined, the document body is audited for consistent use of a single valid pair.'
            )}
          </p>
        )}
      </div>

      {/* Line Spacing */}
      <div>
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          {pickLang(lang, 'Satır Aralığı', 'Line Spacing')}
        </label>
        <select
          value={form.lineSpacing}
          onChange={(e) => handleNumChange('lineSpacing', e.target.value)}
          className={INPUT_CLS}
        >
          <option value="">{t.common.unspecified}</option>
          <option value="1">{pickLang(lang, '1.0 (Tek)', '1.0 (Single)')}</option>
          <option value="1.15">1.15</option>
          <option value="1.5">1.5</option>
          <option value="2">{pickLang(lang, '2.0 (Çift)', '2.0 (Double)')}</option>
        </select>
      </div>

      {/* Paragraph Spacing & Indent */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            {pickLang(lang, 'Önce', 'Before')}
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="0"
              value={form.spaceBeforePt}
              onChange={(e) => handleNumChange('spaceBeforePt', e.target.value)}
              className={`${INPUT_CLS} pr-8 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
          </div>
        </div>

        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            {pickLang(lang, 'Sonra', 'After')}
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="6"
              value={form.spaceAfterPt}
              onChange={(e) => handleNumChange('spaceAfterPt', e.target.value)}
              className={`${INPUT_CLS} pr-8 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block truncate">
            {pickLang(lang, 'Girinti', 'First Indent')}
          </span>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              step="0.05"
              min="0"
              placeholder="1.25"
              value={form.firstLineIndentCm}
              onChange={(e) => handleNumChange('firstLineIndentCm', e.target.value)}
              className={`${INPUT_CLS} pr-9 tabular-nums`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">cm</span>
          </div>
        </div>
      </div>

      {/* Paragraph Alignment */}
      <div>
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          {pickLang(lang, 'Paragraf Hizalama', 'Paragraph Alignment')}
        </label>
        <select
          value={form.alignment}
          onChange={(e) => onChange({ alignment: e.target.value as any })}
          className={INPUT_CLS}
        >
          <option value="">{t.common.unspecified}</option>
          <option value="justified">{pickLang(lang, 'İki Yana Yasla', 'Justified')}</option>
          <option value="left">{pickLang(lang, 'Sola Hizala', 'Align Left')}</option>
          <option value="center">{pickLang(lang, 'Ortala', 'Center')}</option>
          <option value="right">{pickLang(lang, 'Sağa Hizala', 'Align Right')}</option>
        </select>
        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
          {pickLang(
            lang,
            'Kısa imza ve tarih satırları zorla iki yana yaslanmaz.',
            'Short signature and date lines are never force-justified.'
          )}
        </p>
      </div>

      {/* Footnote Formatting */}
      <div className="pt-3 border-t border-slate-100 dark:border-[#1D2636]">
        <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          {pickLang(lang, 'Dipnot Biçimi', 'Footnote Formatting')}
        </span>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
              {pickLang(lang, 'Yazı Boyutu', 'Font Size')}
            </span>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="6"
                placeholder="10"
                value={form.footnoteFontSizePt}
                onChange={(e) => handleNumChange('footnoteFontSizePt', e.target.value)}
                className={`${INPUT_CLS} pr-9 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">pt</span>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
              {pickLang(lang, 'Satır Aralığı', 'Line Spacing')}
            </span>
            <select
              value={form.footnoteLineSpacing}
              onChange={(e) => handleNumChange('footnoteLineSpacing', e.target.value)}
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
    </div>
  );
};
