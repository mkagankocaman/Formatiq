import React, { useState, useEffect } from 'react';
import {
  FileText,
  Info,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  EyeOff,
  Play,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ViewerToolbarProps {
  fileName: string;
  effectiveScale: number;
  isFullscreen: boolean;
  isStarted?: boolean;
  fileSizeMB?: number | null;
  currentPage?: number;
  totalPages?: number;
  renderProgress?: { current: number; total: number } | null;
  onOpenNameModal: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
  onDownloadDocx?: () => void;
  onStartPreview?: () => void;
  onStopPreview?: () => void;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onGoToPage?: (pageNumber: number) => void;
  onClose?: () => void;
}

export const ViewerToolbar: React.FC<ViewerToolbarProps> = ({
  fileName,
  effectiveScale,
  isFullscreen,
  isStarted = true,
  fileSizeMB,
  currentPage = 1,
  totalPages = 1,
  renderProgress,
  onOpenNameModal,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen,
  onDownloadDocx,
  onStartPreview,
  onStopPreview,
  onPrevPage,
  onNextPage,
  onGoToPage,
  onClose
}) => {
  const [isEditingPage, setIsEditingPage] = useState(false);
  const [pageInputVal, setPageInputVal] = useState(String(currentPage));

  useEffect(() => {
    setPageInputVal(String(currentPage));
  }, [currentPage]);

  const handlePageInputSubmit = () => {
    setIsEditingPage(false);
    const parsed = parseInt(pageInputVal, 10);
    if (!isNaN(parsed) && onGoToPage && totalPages > 0) {
      const clamped = Math.max(1, Math.min(totalPages, parsed));
      onGoToPage(clamped);
      setPageInputVal(String(clamped));
    } else {
      setPageInputVal(String(currentPage));
    }
  };

  const handlePageKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handlePageInputSubmit();
    } else if (e.key === 'Escape') {
      setIsEditingPage(false);
      setPageInputVal(String(currentPage));
    }
  };

  // Size badge styling based on 15MB and 30MB thresholds
  const renderSizeBadge = () => {
    if (!fileSizeMB) return null;
    const isOver30 = fileSizeMB >= 30;
    const isOver15 = fileSizeMB >= 15;

    let badgeClass = 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700';
    if (isOver30) {
      badgeClass = 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800';
    } else if (isOver15) {
      badgeClass = 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800';
    }

    return (
      <span
        className={`hidden xs:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${badgeClass} shrink-0 tabular-nums`}
        title={`Dosya boyutu: ${fileSizeMB.toFixed(1)} MB`}
      >
        {fileSizeMB.toFixed(1)} MB
      </span>
    );
  };

  // Calculate progress percentage
  const progressPercent = renderProgress && renderProgress.total > 0
    ? Math.round((renderProgress.current / renderProgress.total) * 100)
    : null;

  return (
    <div
      role="toolbar"
      aria-label="Word Belge Önizleme Araç Çubuğu"
      className="relative px-2 sm:px-4 py-2 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 select-none"
    >
      {/* Dynamic Top Progress Bar */}
      {progressPercent !== null && progressPercent < 100 && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-100 dark:bg-blue-950/60 overflow-hidden">
          <div
            className="viewer-progress-bar h-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}

      {/* Left Section: Document Info, Size Badge & Dynamic Start/Stop Button */}
      <div className="flex items-center space-x-1 sm:space-x-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenNameModal}
          className="group flex items-center space-x-1 max-w-[85px] xs:max-w-[120px] sm:max-w-[200px] md:max-w-[260px] px-1.5 sm:px-2 py-1 rounded-lg bg-slate-200/60 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 border border-slate-300/60 dark:border-slate-700 transition-colors text-left cursor-pointer shrink"
          title={`Tam Belge Adı: ${fileName}`}
          aria-label={`Tam Belge Adı: ${fileName}`}
        >
          <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 group-hover:scale-105 transition-transform" />
          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate">
            {fileName}
          </span>
          <Info className="w-3 h-3 text-slate-400 dark:text-slate-500 group-hover:text-blue-500 shrink-0 ml-0.5" />
        </button>

        {renderSizeBadge()}

        {/* Dynamic Start / Stop Preview Button */}
        {!isFullscreen && (
          <>
            {!isStarted && onStartPreview ? (
              <Button
                variant="primary"
                size="xs"
                onClick={onStartPreview}
                title="Canlı Word Önizlemesini Başlat"
                aria-label="Canlı Word Önizlemesini Başlat"
                leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
                className="shrink-0 px-2 sm:px-3 shadow-xs"
              >
                <span className="hidden sm:inline text-[11px] font-bold">Önizlemeyi Başlat</span>
              </Button>
            ) : isStarted && onStopPreview ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={onStopPreview}
                title="Önizlemeyi Durdur ve Belleği Boşalt"
                aria-label="Önizlemeyi Durdur ve Belleği Boşalt"
                leftIcon={<EyeOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                className="text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/60 shrink-0 px-2"
              >
                <span className="hidden sm:inline text-[11px] font-medium">Önizlemeyi Durdur</span>
              </Button>
            ) : null}
          </>
        )}
      </div>

      {/* Center Section: Page Navigation Controls (When preview is started & multiple pages exist) */}
      {isStarted && totalPages > 0 && (
        <div
          role="group"
          aria-label="Sayfa Gezintisi"
          className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700 shrink-0"
        >
          <button
            type="button"
            onClick={onPrevPage}
            disabled={currentPage <= 1}
            aria-label="Önceki Sayfa"
            className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all"
            title="Önceki Sayfa"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <div
            className="px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 tabular-nums"
            aria-live="polite"
          >
            {isEditingPage ? (
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageInputVal}
                onChange={(e) => setPageInputVal(e.target.value)}
                onBlur={handlePageInputSubmit}
                onKeyDown={handlePageKeyDown}
                autoFocus
                className="w-9 h-5 px-1 text-center bg-white dark:bg-slate-900 border border-blue-500 rounded text-[11px] font-bold text-slate-900 dark:text-white focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingPage(true)}
                title="Sayfaya atlamak için tıklayın"
                className="px-1 py-0.5 rounded hover:bg-white/80 dark:hover:bg-slate-700 cursor-pointer transition-colors font-bold text-blue-600 dark:text-blue-400"
              >
                {currentPage}
              </button>
            )}
            <span className="text-slate-400 dark:text-slate-500">/</span>
            <span className="text-slate-500 dark:text-slate-400">{totalPages}</span>
          </div>

          <button
            type="button"
            onClick={onNextPage}
            disabled={currentPage >= totalPages}
            aria-label="Sonraki Sayfa"
            className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all"
            title="Sonraki Sayfa"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Right Section: Zoom Controls, Download, Fullscreen at Far Right */}
      <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0">
        {/* Zoom Controls */}
        {isStarted && (
          <div
            role="group"
            aria-label="Yakınlaştırma kontrolleri"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Küçült"
              className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer active:scale-95 transition-all"
              title="Küçült (Ctrl + -)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            {/* Clickable Reset Percentage Badge */}
            <button
              type="button"
              onClick={onResetZoom}
              aria-label={`Ölçek: %${Math.round(effectiveScale * 100)}. Sıfırlamak için tıklayın.`}
              className="px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white/60 dark:hover:bg-slate-700/60 rounded cursor-pointer min-w-[34px] text-center tabular-nums transition-colors"
              title="Ölçeği Sıfırla (Ctrl + 0)"
            >
              %{Math.round(effectiveScale * 100)}
            </button>

            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Büyüt"
              className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer active:scale-95 transition-all"
              title="Büyüt (Ctrl + +)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Download Button */}
        {onDownloadDocx && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onDownloadDocx}
            title="Word Belgesini İndir (.docx)"
            aria-label="Word Belgesini İndir (.docx)"
          >
            <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          </Button>
        )}

        {/* Fullscreen Toggle Button */}
        {isStarted && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Tam Ekrandan Çık (F11 / ESC)' : 'Tam Ekran Büyüt (F11)'}
            aria-label={isFullscreen ? 'Tam Ekrandan Çık (F11 / ESC)' : 'Tam Ekran Büyüt (F11)'}
            className="hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </Button>
        )}

        {/* Close Button: Only shown if custom onClose provided AND NOT in fullscreen */}
        {!isFullscreen && onClose && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onClose}
            title="Kapat"
            aria-label="Kapat"
            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
};

