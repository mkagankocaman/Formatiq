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
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
  onDownloadDocx?: () => void;
}

const iconBtnClass =
  'inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/75 dark:hover:bg-[#232D3F] hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer';

export const ViewerToolbar: React.FC<ViewerToolbarProps> = ({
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
  onResetZoom,
  onToggleFullscreen,
  onDownloadDocx,
}) => {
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

  return (
    <div
      role="toolbar"
      aria-label="Belge önizleme araç çubuğu"
      className="formatiq-viewer-toolbar flex items-center justify-between flex-nowrap h-11 px-1 xs:px-2 sm:px-3 gap-0.5 xs:gap-1.5 sm:gap-2 shrink-0 select-none bg-[#F3F5F8] dark:bg-[#161D2B] border-b border-slate-200/90 dark:border-[#232D3F] overflow-hidden"
    >
      {/* Left: Page Navigation */}
      <div className="flex items-center gap-0.5 xs:gap-1 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onPrevPage}
          disabled={!canNavigatePages || currentPage <= 1}
          title="Önceki Sayfa"
          aria-label="Önceki Sayfa"
          className={`${iconBtnClass} w-7 xs:w-8 h-8`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-0.5 sm:gap-1 h-8 px-1 xs:px-1.5 sm:px-2 rounded-md bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] focus-within:border-[#1E3A5F] dark:focus-within:border-[#6B93C6] transition-colors shrink-0">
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
            aria-label="Sayfa numarası"
            className="w-7 sm:w-9 bg-transparent text-center text-[16px] sm:text-[13px] font-medium tabular-nums text-slate-800 dark:text-slate-100 focus:outline-none disabled:opacity-50 leading-none"
          />
          <span className="text-[11px] xs:text-[12px] sm:text-[13px] text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
            / {totalPages > 0 ? totalPages : '–'}
          </span>
        </div>

        <button
          type="button"
          onClick={onNextPage}
          disabled={!canNavigatePages || currentPage >= totalPages}
          title="Sonraki Sayfa"
          aria-label="Sonraki Sayfa"
          className={`${iconBtnClass} w-7 xs:w-8 h-8`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Center: Smooth Zoom Controls */}
      <div className="flex items-center rounded-md bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] p-0.5 shrink-0">
        <button
          type="button"
          onClick={onZoomOut}
          disabled={disabled || roundedZoom <= minZoomPercent}
          title="Küçült"
          aria-label="Küçült"
          className={`${iconBtnClass} w-6 xs:w-7 sm:w-8 h-7`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onResetZoom}
          disabled={disabled}
          title="Genişliğe Sığdır"
          aria-label={`Yakınlaştırma %${roundedZoom}, Genişliğe Sığdır`}
          className="h-7 px-0.5 xs:px-1.5 min-w-[36px] xs:min-w-[44px] rounded text-[11px] xs:text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          {roundedZoom}%
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          disabled={disabled || roundedZoom >= maxZoomPercent}
          title="Büyüt"
          aria-label="Büyüt"
          className={`${iconBtnClass} w-6 xs:w-7 sm:w-8 h-7`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Right: Fullscreen & Optional Download */}
      <div className="flex items-center gap-0.5 xs:gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran'}
          aria-label={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran'}
          className={`${iconBtnClass} w-7 xs:w-8 h-8 bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F]`}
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
            title="Word Belgesini İndir (.docx)"
            aria-label="Word Belgesini İndir (.docx)"
            className="inline-flex items-center justify-center w-7 xs:w-8 h-8 rounded-md bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-[#284B7A] dark:hover:bg-[#315A91] text-white transition-colors shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
