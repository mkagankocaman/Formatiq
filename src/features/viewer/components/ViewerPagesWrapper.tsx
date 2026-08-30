import React from 'react';
import { Loader2, AlertCircle, FileText } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ViewerPagesWrapperProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  previewHostRef: React.RefObject<HTMLDivElement | null>;
  loading: boolean;
  error: string | null;
  effectiveScale: number;
  isFullscreen: boolean;
  onRetry?: () => void;
}

export const ViewerPagesWrapper: React.FC<ViewerPagesWrapperProps> = ({
  containerRef,
  previewHostRef,
  loading,
  error,
  effectiveScale,
  isFullscreen,
  onRetry
}) => {
  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-auto p-3 sm:p-6 bg-slate-100 dark:bg-slate-950 flex flex-col items-center custom-viewer-scroll transition-all ${
        isFullscreen ? 'h-full min-h-0 flex-1' : 'min-h-[420px] max-h-[75vh]'
      }`}
      style={{
        touchAction: 'pan-x pan-y',
        WebkitOverflowScrolling: 'touch'
      }}
    >
      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 space-y-3">
          <Loader2 className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-spin" />
          <div className="text-center">
            <span className="font-bold text-slate-800 dark:text-slate-200 text-xs block">
              Word Belgesi İşleniyor...
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              OpenXML yapısı ve sayfa marjları render ediliyor
            </span>
          </div>
        </div>
      )}

      {/* Error View */}
      {error && !loading && (
        <div className="my-auto max-w-md bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center space-y-3 shadow-xs">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <div className="space-y-1">
            <h4 className="font-bold text-red-800 dark:text-red-300 text-sm">
              Önizleme Oluşturulamadı
            </h4>
            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">{error}</p>
          </div>
          {onRetry && (
            <Button variant="secondary" size="xs" onClick={onRetry}>
              <span>Tekrar Dene</span>
            </Button>
          )}
        </div>
      )}

      {/* Scaled Preview Host Container */}
      <div
        className="w-full min-w-fit flex flex-col items-center transition-transform duration-100 ease-out origin-top pb-12"
        style={{
          transform: `scale(${effectiveScale})`,
          transformOrigin: 'top center',
          marginBottom: effectiveScale < 1 ? `-${Math.round((1 - effectiveScale) * 100)}%` : '0px'
        }}
      >
        <div
          ref={previewHostRef}
          className="docx-render-host w-full flex flex-col items-center space-y-6"
        />
      </div>
    </div>
  );
};
