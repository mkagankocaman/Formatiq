import React from 'react';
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
  X
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ViewerToolbarProps {
  fileName: string;
  effectiveScale: number;
  isFullscreen: boolean;
  isStarted?: boolean;
  onOpenNameModal: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
  onDownloadDocx?: () => void;
  onStartPreview?: () => void;
  onStopPreview?: () => void;
  onClose?: () => void;
}

export const ViewerToolbar: React.FC<ViewerToolbarProps> = ({
  fileName,
  effectiveScale,
  isFullscreen,
  isStarted = true,
  onOpenNameModal,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen,
  onDownloadDocx,
  onStartPreview,
  onStopPreview,
  onClose
}) => {
  return (
    <div className="px-2 sm:px-4 py-2 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 select-none">
      {/* Left Section: Document Info & Dynamic Start/Stop Button */}
      <div className="flex items-center space-x-1 sm:space-x-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenNameModal}
          className="group flex items-center space-x-1 max-w-[95px] xs:max-w-[130px] sm:max-w-[240px] md:max-w-[300px] px-1.5 sm:px-2 py-1 rounded-lg bg-slate-200/60 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 border border-slate-300/60 dark:border-slate-700 transition-colors text-left cursor-pointer shrink"
          title={`Tam Belge Adı: ${fileName}`}
        >
          <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 group-hover:scale-105 transition-transform" />
          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate">
            {fileName}
          </span>
          <Info className="w-3 h-3 text-slate-400 dark:text-slate-500 group-hover:text-blue-500 shrink-0 ml-0.5" />
        </button>

        {/* Dynamic Start / Stop Preview Button (Icon on mobile, text on desktop) */}
        {!isFullscreen && (
          <>
            {!isStarted && onStartPreview ? (
              <Button
                variant="primary"
                size="xs"
                onClick={onStartPreview}
                title="Canlı Word Önizlemesini Başlat"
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
                leftIcon={<EyeOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                className="text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/60 shrink-0 px-2"
              >
                <span className="hidden sm:inline text-[11px] font-medium">Önizlemeyi Durdur</span>
              </Button>
            ) : null}
          </>
        )}
      </div>

      {/* Right Section: Zoom Controls, Download, Fullscreen at Far Right */}
      <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0">
        {/* Zoom Controls (only active when preview is started) */}
        {isStarted && (
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700">
            <button
              type="button"
              onClick={onZoomOut}
              className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer active:scale-95 transition-all"
              title="Küçült"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            {/* Static Non-Clickable Percentage Badge */}
            <span
              className="px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 select-none pointer-events-none min-w-[34px] text-center tabular-nums"
              title={`Ölçek: %${Math.round(effectiveScale * 100)}`}
            >
              %{Math.round(effectiveScale * 100)}
            </span>

            <button
              type="button"
              onClick={onZoomIn}
              className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer active:scale-95 transition-all"
              title="Büyüt"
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
          >
            <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          </Button>
        )}

        {/* Fullscreen Toggle Button (Positioned at the far right) */}
        {isStarted && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Büyüt'}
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
            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
};
