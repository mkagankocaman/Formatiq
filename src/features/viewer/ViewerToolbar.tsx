import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
} from 'lucide-react';
import { pickLang, useLanguage } from '../../i18n';
import { parseAndClampPageInput } from './viewerDomUtils';

export interface ViewerToolbarProps {
  currentPage: number;
  totalPages: number;
  zoomPercent: number;
  minZoomPercent: number;
  maxZoomPercent: number;
  isFullscreen: boolean;
  disabled?: boolean;
  onPrevPage: () => void;
  onNextPage: () => void;
  onGoToPage: (page: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleFullscreen: () => void;
  onDownloadDocx?: () => void;
}

const iconBtnClass =
  'inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/75 dark:hover:bg-[#232D3F] hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer';

const ViewerToolbarComponent: React.FC<ViewerToolbarProps> = ({
  currentPage,
  totalPages,
  zoomPercent,
  minZoomPercent,
  maxZoomPercent,
  isFullscreen,
  disabled = false,
  onPrevPage,
  onNextPage,
  onGoToPage,
  onZoomIn,
  onZoomOut,
  onToggleFullscreen,
  onDownloadDocx,
}) => {
  const { resolvedLanguage: lang, t } = useLanguage();
  const [draft, setDraft] = useState<string>(() =>
    totalPages > 0 ? String(currentPage) : ''
  );
  const isFocusedRef = useRef(false);
  const skipNextBlurCommitRef = useRef(false);

  // Sync draft to currentPage ONLY when the input is unfocused so the user
  // can freely clear (`""`) and type multi-digit page numbers without interruption.
  useEffect(() => {
    if (!isFocusedRef.current) {
      setDraft(totalPages > 0 ? String(currentPage) : '');
    }
  }, [currentPage, totalPages]);

  const commitDraft = () => {
    const parsed = parseAndClampPageInput(draft, totalPages);
    if (parsed !== null) {
      setDraft(String(parsed));
      if (parsed !== currentPage) {
        onGoToPage(parsed);
      }
    } else {
      setDraft(totalPages > 0 ? String(currentPage) : '');
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    skipNextBlurCommitRef.current = false;
    e.currentTarget.select();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    if (next === '' || /^\d*$/.test(next)) {
      setDraft(next);
    }
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    if (skipNextBlurCommitRef.current) {
      skipNextBlurCommitRef.current = false;
      return;
    }
    commitDraft();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      skipNextBlurCommitRef.current = true;
      isFocusedRef.current = false;
      commitDraft();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      skipNextBlurCommitRef.current = true;
      isFocusedRef.current = false;
      setDraft(totalPages > 0 ? String(currentPage) : '');
      e.currentTarget.blur();
    }
  };

  const roundedZoom = Math.round(zoomPercent);
  const canNavigatePages = !disabled && totalPages > 0;
  const fullscreenLabel = isFullscreen
    ? pickLang(lang, 'Tam Ekrandan Çık (ESC)', 'Exit Fullscreen (ESC)')
    : t.viewer.fullscreenEnter;
  const downloadLabel = pickLang(
    lang,
    'Word Belgesini İndir (.docx)',
    'Download Word Document (.docx)'
  );

  const btnSizeClass = 'w-8 @[326px]:w-9 @[360px]:w-10 h-10';

  return (
    <div className="@container w-full shrink-0">
      <div
        role="toolbar"
        aria-label={pickLang(lang, 'Belge önizleme araç çubuğu', 'Document preview toolbar')}
        className="formatiq-viewer-toolbar flex items-center justify-between flex-nowrap h-12 px-1 @[326px]:px-1.5 @[520px]:px-3 gap-0.5 @[326px]:gap-1 @[520px]:gap-2 shrink-0 select-none bg-[#F3F5F8] dark:bg-[#161D2B] border-b border-slate-200/90 dark:border-[#232D3F] overflow-hidden"
      >
        {/* Left: Page Navigation */}
        <div className="flex items-center gap-0 @[326px]:gap-0.5 @[520px]:gap-1 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onPrevPage}
            disabled={!canNavigatePages || currentPage <= 1}
            title={t.viewer.prevPage}
            aria-label={t.viewer.prevPage}
            className={`${iconBtnClass} ${btnSizeClass}`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-0.5 @[520px]:gap-1 h-10 px-1 @[326px]:px-1.5 @[520px]:px-2 rounded-md bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] focus-within:border-[#1E3A5F] dark:focus-within:border-[#6B93C6] transition-colors shrink-0">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={draft}
              disabled={!canNavigatePages}
              onFocus={handleFocus}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              aria-label={t.viewer.pageInputAria}
              className="w-6 @[326px]:w-7 @[520px]:w-9 bg-transparent text-center text-[16px] @[520px]:text-[13px] font-medium tabular-nums text-slate-800 dark:text-slate-100 focus:outline-none disabled:opacity-50 leading-none"
            />
            <span className="text-[11px] @[326px]:text-[12px] @[520px]:text-[13px] text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
              / {totalPages > 0 ? totalPages : '–'}
            </span>
          </div>

          <button
            type="button"
            onClick={onNextPage}
            disabled={!canNavigatePages || currentPage >= totalPages}
            title={t.viewer.nextPage}
            aria-label={t.viewer.nextPage}
            className={`${iconBtnClass} ${btnSizeClass}`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Smooth Zoom Controls */}
        <div className="bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] rounded-md flex items-center overflow-hidden shrink-0">
          <button
            type="button"
            onClick={onZoomOut}
            disabled={disabled || roundedZoom <= minZoomPercent}
            title={t.viewer.zoomOut}
            aria-label={t.viewer.zoomOut}
            className={`${iconBtnClass} rounded-none ${btnSizeClass}`}
          >
            <Minus className="w-4 h-4" />
          </button>

          <span aria-hidden="true" className="w-px h-5 bg-slate-200 dark:bg-[#232D3F] shrink-0" />

          <button
            type="button"
            onClick={onZoomIn}
            disabled={disabled || roundedZoom >= maxZoomPercent}
            title={t.viewer.zoomIn}
            aria-label={t.viewer.zoomIn}
            className={`${iconBtnClass} rounded-none ${btnSizeClass}`}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Fullscreen & Optional Download */}
        <div className="flex items-center gap-0.5 @[326px]:gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={fullscreenLabel}
            aria-label={fullscreenLabel}
            className={`${iconBtnClass} ${btnSizeClass} bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F]`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {onDownloadDocx && (
            <button
              type="button"
              onClick={onDownloadDocx}
              title={downloadLabel}
              aria-label={downloadLabel}
              className={`inline-flex items-center justify-center ${btnSizeClass} rounded-md bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-[#284B7A] dark:hover:bg-[#315A91] text-white transition-colors shrink-0 cursor-pointer`}
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const ViewerToolbar = React.memo(ViewerToolbarComponent);
ViewerToolbar.displayName = 'ViewerToolbar';
