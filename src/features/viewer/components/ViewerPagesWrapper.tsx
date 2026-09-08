import React from 'react';
import { AlertCircle, AlertTriangle, FileText, Play, Sparkles } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ViewerPagesWrapperProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  previewHostRef: React.RefObject<HTMLDivElement | null>;
  loading: boolean;
  error: string | null;
  effectiveScale: number;
  isFullscreen: boolean;
  isStarted: boolean;
  fileName?: string;
  fileSizeMB?: number | null;
  renderProgress?: { current: number; total: number } | null;
  onStartPreview?: () => void;
  onRetry?: () => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

export const ViewerPagesWrapper: React.FC<ViewerPagesWrapperProps> = ({
  containerRef,
  previewHostRef,
  loading,
  error,
  effectiveScale,
  isFullscreen,
  isStarted,
  fileName = 'Tez_Belgesi.docx',
  fileSizeMB,
  renderProgress,
  onStartPreview,
  onRetry,
  onScroll
}) => {
  const isOver30MB = (fileSizeMB ?? 0) >= 30;
  const isOver15MB = (fileSizeMB ?? 0) >= 15;

  return (
    <div
      ref={containerRef}
      onScroll={onScroll}
      className={`relative w-full overflow-auto p-2 sm:p-6 bg-slate-100 dark:bg-slate-950 flex flex-col items-center custom-viewer-scroll transition-all ${
        isFullscreen ? 'h-full min-h-0 flex-1' : 'min-h-[380px] sm:min-h-[420px] max-h-[75vh]'
      }`}
      style={{
        touchAction: 'pan-x pan-y',
        WebkitOverflowScrolling: 'touch'
      }}
    >
      {/* Unstarted / Manual Trigger Card with Size Warning System */}
      {!isStarted && !loading && !error && (
        <div className="my-auto max-w-md w-full">
          {isOver30MB ? (
            /* 30MB+ Red Warning Card */
            <div className="bg-red-50/90 dark:bg-red-950/50 border border-red-200 dark:border-red-900/80 rounded-2xl p-5 sm:p-7 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-red-100 dark:bg-red-900/60 border border-red-200 dark:border-red-800 flex items-center justify-center text-red-600 dark:text-red-400">
                <AlertCircle className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-200/80 dark:bg-red-900/90 text-red-800 dark:text-red-200 mb-1">
                  Çok Büyük Belge ({fileSizeMB?.toFixed(1)} MB)
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-base">
                  Yüksek Bellek ve İşlem Uyarısı
                </h4>
                <p className="text-xs text-red-700 dark:text-red-300/90 leading-relaxed">
                  Bu tez belgesi 30MB üzerinde ve çok sayıda yüksek çözünürlüklü görsel veya sayfa içeriyor olabilir. Önizleme başlatıldığında tarayıcınızda kısa süreli takılma yaşanabilir.
                </p>
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={onStartPreview}
                  leftIcon={<Play className="w-4 h-4 fill-current" />}
                  className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white shadow-md"
                >
                  <span>Yine de Önizlemeyi Başlat</span>
                </Button>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 pt-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Sayfa sanallaştırma ve aşamalı yükleme devrededir</span>
              </div>
            </div>
          ) : isOver15MB ? (
            /* 15MB - 30MB Yellow Warning Card */
            <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 rounded-2xl p-5 sm:p-7 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200/80 dark:bg-amber-900/90 text-amber-900 dark:text-amber-200 mb-1">
                  Büyük Belge ({fileSizeMB?.toFixed(1)} MB)
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-base">
                  Önizleme Biraz Zaman Alabilir
                </h4>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  Belgenizin boyutu 15MB üzerinde. Sayfalar hazırlanırken ilk bölümler öncelikli yüklenecektir.
                </p>
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={onStartPreview}
                  leftIcon={<Play className="w-4 h-4 fill-current" />}
                  className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white shadow-md"
                >
                  <span>Önizlemeyi Başlat</span>
                </Button>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 pt-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Sayfalar akıcı bir şekilde sırayla görüntülenecektir</span>
              </div>
            </div>
          ) : (
            /* Normal Unstarted Card */
            <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800/80 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs">
                <FileText className="w-6 h-6 sm:w-7 sm:h-7" />
              </div>

              <div className="space-y-1.5">
                {fileSizeMB ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 mb-1">
                    {fileSizeMB.toFixed(1)} MB
                  </span>
                ) : null}
                <h4 className="font-bold text-slate-900 dark:text-white text-base">
                  Canlı Word (.docx) Önizleme
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Belgenizin orijinal OpenXML sayfa düzeni, kenar boşlukları ve tipografisi tarayıcınızda canlı işlenir. Akıcı bir deneyim için istediğiniz an başlatabilirsiniz.
                </p>
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={onStartPreview}
                  leftIcon={<Play className="w-4 h-4 fill-current" />}
                  className="w-full sm:w-auto shadow-md"
                >
                  <span>Önizlemeyi Başlat</span>
                </Button>
              </div>

              <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5 pt-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Sayfa sanallaştırma ve bellek optimizasyonu etkindir</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Progressive Loading & Skeleton Overlay */}
      {loading && (
        <div className="absolute inset-0 z-20 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 space-y-4 select-none">
          <div className="relative flex items-center justify-center">
            {/* Native Screen Refresh Rate GPU Accelerated Spinner */}
            <div className="gpu-spinner" />
            <div className="absolute w-6 h-6 rounded-full bg-blue-500/10 dark:bg-blue-400/10" />
          </div>

          <div className="text-center space-y-1 max-w-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200 text-xs block tracking-tight">
              Word Belgesi İşleniyor...
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              {renderProgress && renderProgress.total > 0
                ? `Sayfalar aktarılıyor: ${renderProgress.current} / ${renderProgress.total}`
                : 'OpenXML yapısı ve A4 sayfaları arka planda hazırlanıyor'}
            </span>
            {renderProgress && renderProgress.total > 0 && (
              <div className="w-48 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mx-auto overflow-hidden mt-2">
                <div
                  className="h-full bg-blue-600 transition-all duration-150"
                  style={{
                    width: `${Math.round((renderProgress.current / renderProgress.total) * 100)}%`
                  }}
                />
              </div>
            )}
          </div>

          {/* Subtle A4 Skeleton Preview in background */}
          <div className="hidden sm:flex flex-col items-center gap-3 opacity-25 pointer-events-none mt-2">
            <div className="w-40 h-56 bg-slate-300 dark:bg-slate-700 rounded shadow-md animate-pulse p-3 space-y-2">
              <div className="h-2.5 bg-slate-400 dark:bg-slate-600 rounded w-3/4 mx-auto" />
              <div className="h-1.5 bg-slate-400 dark:bg-slate-600 rounded w-full mt-4" />
              <div className="h-1.5 bg-slate-400 dark:bg-slate-600 rounded w-5/6" />
              <div className="h-1.5 bg-slate-400 dark:bg-slate-600 rounded w-4/5" />
            </div>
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
        className={`w-full min-w-fit flex flex-col items-center origin-top pb-12 ${
          !isStarted ? 'hidden' : ''
        }`}
        style={{
          transform: `scale(${effectiveScale})`,
          transformOrigin: 'top center',
          willChange: 'transform'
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

