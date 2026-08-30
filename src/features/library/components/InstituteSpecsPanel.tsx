import React from 'react';
import { Check, FileText, AlignLeft, Layers, Hash, ListOrdered } from 'lucide-react';
import { InstituteRules } from '../../../types/thesis';

export interface InstituteSpecsPanelProps {
  activeRules: InstituteRules;
  onSelectInstitute: (rules: InstituteRules) => void;
  detailsRef: React.RefObject<HTMLDivElement | null>;
}

export const InstituteSpecsPanel: React.FC<InstituteSpecsPanelProps> = ({
  activeRules,
  onSelectInstitute,
  detailsRef
}) => {
  const meta = activeRules.institute_metadata;
  const margins = activeRules.page_setup.margins_mm;
  const typography = activeRules.typography;
  const headings = activeRules.heading_system;
  const pageNumbering = activeRules.page_numbering;
  const visual = activeRules.visual_elements;
  const bibliography = activeRules.bibliography_formatting;
  const constraints = activeRules.content_constraints;

  return (
    <div className="lg:col-span-8 space-y-6">
      <div
        ref={detailsRef}
        id="institute-guide-details"
        className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-4 sm:p-6 shadow-sm space-y-6 scroll-mt-20"
      >
        {/* Header / Active Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-white">
              {meta.university}
            </h2>
            <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 font-medium">
              {meta.institute}
            </p>
            {meta.version_year && (
              <span className="inline-block mt-1 text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                Kılavuz Yılı: {meta.version_year}
              </span>
            )}
          </div>

          <button
            onClick={() => onSelectInstitute(activeRules)}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600 text-white font-bold text-xs transition-colors shadow-xs shadow-blue-500/20 flex items-center justify-center space-x-2 flex-shrink-0 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Bu Kılavuzu Denetleyiciye Aktar</span>
          </button>
        </div>

        {/* Spec Section 1: Page Setup & Margins */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400 border-b border-slate-200 dark:border-slate-800 pb-1 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>1. Sayfa Düzeni ve Kenar Boşlukları (Margins)</span>
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Sol Kenar (Left)
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                {margins.left.exact !== null
                  ? `${margins.left.exact} mm (${(margins.left.exact / 10).toFixed(1)} cm)`
                  : 'Belirtilmedi'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Üst Kenar (Top)
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                {margins.top.exact !== null
                  ? `${margins.top.exact} mm (${(margins.top.exact / 10).toFixed(1)} cm)`
                  : 'Belirtilmedi'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Sağ Kenar (Right)
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                {margins.right.exact !== null
                  ? `${margins.right.exact} mm (${(margins.right.exact / 10).toFixed(1)} cm)`
                  : 'Belirtilmedi'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Alt Kenar (Bottom)
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                {margins.bottom.exact !== null
                  ? `${margins.bottom.exact} mm (${(margins.bottom.exact / 10).toFixed(1)} cm)`
                  : 'Belirtilmedi'}
              </span>
            </div>
          </div>
          {(margins.footer.exact !== null || margins.header.exact !== null) && (
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 text-xs">
              {margins.footer.exact !== null && (
                <div className="bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                    Altbilgi (Footer) Mesafesi
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {margins.footer.exact} mm ({(margins.footer.exact / 10).toFixed(1)} cm)
                  </span>
                </div>
              )}
              {margins.header.exact !== null && (
                <div className="bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                    Üstbilgi (Header) Mesafesi
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {margins.header.exact} mm ({(margins.header.exact / 10).toFixed(1)} cm)
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Spec Section 2: Typography */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400 border-b border-slate-200 dark:border-slate-800 pb-1 flex items-center gap-1.5">
            <AlignLeft className="w-3.5 h-3.5" />
            <span>2. Tipografi ve Metin Özellikleri</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                İzin Verilen Fontlar
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.allowed_font_families?.join(', ') || 'Times New Roman'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Metin Boyutu (Punto)
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.body_text.size_pt.exact !== null
                  ? `${typography.body_text.size_pt.exact} pt`
                  : 'Belirtilmedi'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Satır Aralığı
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.body_text.line_spacing_value.exact || '1.5'} Satır
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[9px]">
                Önce Boşluk
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.body_text.space_before_pt.exact !== null
                  ? `${typography.body_text.space_before_pt.exact} pt`
                  : '0 pt'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[9px]">
                Sonra Boşluk
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.body_text.space_after_pt.exact !== null
                  ? `${typography.body_text.space_after_pt.exact} pt`
                  : '0 pt'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[9px]">
                İlk Satır Girintisi
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.body_text.first_line_indent_cm.exact !== null
                  ? `${typography.body_text.first_line_indent_cm.exact} cm`
                  : 'Girintisiz'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[9px]">
                Dipnot Boyutu
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {typography.footnotes.size_pt.exact
                  ? `${typography.footnotes.size_pt.exact} pt`
                  : '10 pt'}
              </span>
            </div>
          </div>
        </div>

        {/* Spec Section 3: Headings System */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400 border-b border-slate-200 dark:border-slate-800 pb-1 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>3. Başlık Hiyerarşisi (Levels 1 - 4)</span>
          </h4>
          <div className="space-y-2 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-bold text-blue-900 dark:text-blue-300">
                  1. Düzey (Ana Bölüm Başlığı):
                </span>
                <span className="text-slate-700 dark:text-slate-300 ml-2">
                  {headings.levels.level_1.size_pt.exact
                    ? `${headings.levels.level_1.size_pt.exact}pt, `
                    : ''}
                  {headings.levels.level_1.case.allowed?.includes('uppercase')
                    ? 'TAMAMI BÜYÜK HARF, '
                    : ''}
                  {headings.levels.level_1.alignment.allowed?.includes('center')
                    ? 'Ortalı, '
                    : 'Sola Yaslı, '}
                  Kalın (Bold)
                </span>
              </div>
              {headings.levels.level_1.page_break_before.exact && (
                <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold px-2 py-0.5 rounded self-start sm:self-auto">
                  Yeni Sayfadan Başlar
                </span>
              )}
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="font-bold text-blue-900 dark:text-blue-300">
                2. Düzey Alt Başlık:
              </span>
              <span className="text-slate-700 dark:text-slate-300 ml-2">
                {headings.levels.level_2.size_pt.exact
                  ? `${headings.levels.level_2.size_pt.exact}pt, `
                  : ''}
                {headings.levels.level_2.case.allowed?.includes('title_case')
                  ? 'Baş Harfleri Büyük, '
                  : ''}
                Kalın (Bold), Sola Yaslı
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="font-bold text-blue-900 dark:text-blue-300">
                3. & 4. Düzey Alt Başlıklar:
              </span>
              <span className="text-slate-700 dark:text-slate-300 ml-2">
                {headings.levels.level_3.size_pt.exact
                  ? `${headings.levels.level_3.size_pt.exact}pt `
                  : ''}
                {headings.levels.level_4.italic.exact ? '(4. Düzey İtalik)' : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Spec Section 4: Page Numbering & Visuals */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400 border-b border-slate-200 dark:border-slate-800 pb-1 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5" />
            <span>4. Sayfa Numaralandırma ve Görsel Ögeler</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-300 block">
                Sayfa Numaralandırma:
              </span>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Konum: {pageNumbering?.position?.allowed?.join(', ') || 'Sayfa Altı Ortalı'}
                <br />
                Ön Kısımlar: Romen Rakamı (i, ii, iii) | Ana Metin: Arap Rakamı (1, 2, 3...)
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-300 block">
                Tablo ve Şekil Başlıkları:
              </span>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Tablo Başlığı:{' '}
                {visual.tables.caption_position.allowed?.includes('above')
                  ? 'Tablo Üstünde'
                  : 'Tablo Altında'}
                <br />
                Şekil Başlığı:{' '}
                {visual.figures.caption_position.allowed?.includes('below')
                  ? 'Şekil Altında'
                  : 'Şekil Üstünde'}
              </p>
            </div>
          </div>
        </div>

        {/* Spec Section 5: Content Limits */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400 border-b border-slate-200 dark:border-slate-800 pb-1 flex items-center gap-1.5">
            <ListOrdered className="w-3.5 h-3.5" />
            <span>5. İçerik, Kelime ve Kaynakça Standartları</span>
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Özet Kelime Sınırı
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {constraints.abstract_words.max
                  ? `Max ${constraints.abstract_words.max} Kelime`
                  : 'Standart Özet'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Anahtar Kelimeler
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {constraints.keywords_count.min || 3} - {constraints.keywords_count.max || 6} Adet
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/90 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                Kaynakça Girintisi
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {bibliography?.hanging_indent_cm?.exact
                  ? `${bibliography.hanging_indent_cm.exact} cm Asılı`
                  : '1.25 cm Asılı'}
              </span>
            </div>
          </div>

          {(constraints.master_thesis_words?.min || constraints.doctorate_thesis_words?.min) && (
            <div className="bg-blue-50 dark:bg-blue-950/40 p-3 rounded-lg border border-blue-200 dark:border-blue-800/60 text-xs text-blue-950 dark:text-blue-200">
              <span className="font-bold block mb-1">Tez Kelime Hacmi Sınırları:</span>
              {constraints.master_thesis_words?.min && (
                <p className="text-[11px]">
                  Yüksek Lisans: {constraints.master_thesis_words.min.toLocaleString('tr-TR')} -{' '}
                  {constraints.master_thesis_words.max?.toLocaleString('tr-TR')} kelime
                </p>
              )}
              {constraints.doctorate_thesis_words?.min && (
                <p className="text-[11px]">
                  Doktora: {constraints.doctorate_thesis_words.min.toLocaleString('tr-TR')} -{' '}
                  {constraints.doctorate_thesis_words.max?.toLocaleString('tr-TR')} kelime
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
