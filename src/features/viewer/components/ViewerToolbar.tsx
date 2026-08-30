import React from 'react';
import {
  FileText,
  Info,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  X
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ViewerToolbarProps {
  fileName: string;
  effectiveScale: number;
  isFullscreen: boolean;
  onOpenNameModal: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
  onDownloadDocx?: () => void;
  onClose?: () => void;
}

export const ViewerToolbar: React.FC<ViewerToolbarProps> = ({
  fileName,
  effectiveScale,
  isFullscreen,
  onOpenNameModal,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen,
  onDownloadDocx,
  onClose
}) => {
  return (
    <div className="px-3 sm:px-4 py-2 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between gap-2 shrink-0 select-none">
      {/* Document Info and Clickable Name Button */}
      <div className="flex items-center space-x-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenNameModal}
          className="group flex items-center space-x-1.5 max-w-[200px] sm:max-w-[280px] md:max-w-[340px] px-2 py-1 rounded-lg bg-slate-200/60 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 border border-slate-300/60 dark:border-slate-700 transition-colors text-left cursor-pointer"
          title="Tam Belge Adını Görüntüle"
        >
          <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 group-hover:scale-105 transition-transform" />
          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate">
            {fileName}
          </span>
          <Info className="w-3 h-3 text-slate-400 dark:text-slate-500 group-hover:text-blue-500 shrink-0 ml-0.5" />
        </button>

        <span className="hidden sm:inline-flex text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-200/50 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700/60">
          Word (.docx) Sayfa Düzeni
        </span>
      </div>

      {/* Action and Zoom Controls */}
      <div className="flex items-center space-x-1.5 shrink-0">
        {/* Zoom Controls */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700">
          <button
            type="button"
            onClick={onZoomOut}
            className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
            title="Küçült"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetZoom}
            className="px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
            title="Ölçeği Sıfırla"
          >
            %{Math.round(effectiveScale * 100)}
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
            title="Büyüt"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Fullscreen Button */}
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Önizleme'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </Button>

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

        {/* Close Button (if custom modal/fullscreen close requested) */}
        {onClose && (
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
