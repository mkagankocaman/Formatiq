import React from 'react';
import { Sliders, ZoomIn, ZoomOut, Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface SimulatorToolbarProps {
  scale: number;
  isFullscreen: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
}

export const SimulatorToolbar: React.FC<SimulatorToolbarProps> = ({
  scale,
  isFullscreen,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200/90 dark:border-slate-700/80 pb-4 gap-3">
      <div>
        <div className="flex items-center space-x-2">
          <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">
            Canlı A4 Sayfa & Marj Simülasyonu
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          210 x 297 mm standart A4 sayfa üzerinde kenar boşluklarını, metin bloklarını ve başlık yerleşimini ölçekli olarak görselleştirin.
        </p>
      </div>

      <div className="flex items-center space-x-2 self-end sm:self-center">
        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">
          A4 (210 x 297 mm)
        </span>

        {/* Zoom Controls */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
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
            %{Math.round(scale * 100)}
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
          title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Görünüm'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </Button>
      </div>
    </div>
  );
};
