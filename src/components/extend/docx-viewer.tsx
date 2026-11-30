import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  PanelLeft,
  RotateCcw,
  AlertCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DocxEditorViewer,
  setWasmSource,
  useDocxEditor,
  useDocxPageThumbnails,
  useDocxPagination,
  type ViewerZoomLevel,
} from '@extend-ai/react-docx';
import wasmUrl from '@extend-ai/react-docx/docx_wasm_bg.wasm?url';

// Self-hosted WASM asset path configuration for Vite dev & production bundles
if (typeof window !== 'undefined' && wasmUrl) {
  try {
    setWasmSource(new URL(wasmUrl, window.location.origin).href);
  } catch {
    setWasmSource(wasmUrl);
  }
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface DocxViewerProps {
  source: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  defaultZoom?: ViewerZoomLevel;
  showThumbnails?: boolean;
  isActive?: boolean;
  onDownload?: () => void;
  toolbarActions?: React.ReactNode;
}

/**
 * Extend UI (@extend/docx-viewer) open-source DOCX preview shell powered by @extend-ai/react-docx.
 * Keeps paper rendering strictly in light/white mode even when the host app uses dark mode,
 * preventing Word paragraph shading (w:shd) from turning into dark grey boxes.
 */
export const DocxViewer: React.FC<DocxViewerProps> = ({
  source,
  fileName = 'Belge.docx',
  className = '',
  defaultZoom = 'fit-width',
  showThumbnails: initialShowThumbnails = false,
  isActive = true,
  onDownload,
  toolbarActions,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const lastLoadedSourceRef = useRef<File | Blob | string | ArrayBuffer | null>(null);
  const loadSeqRef = useRef(0);
  const savedScrollTopRef = useRef(0);

  const [zoomLevel, setZoomLevel] = useState<ViewerZoomLevel>(defaultZoom);
  const [resolvedZoomPct, setResolvedZoomPct] = useState<number>(100);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [thumbnailsOpen, setThumbnailsOpen] = useState<boolean>(initialShowThumbnails);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const editor = useDocxEditor({
    useWorker: true,
    initialFileName: fileName,
    // Force white paper semantics regardless of UI theme so shaded paragraphs never render as grey boxes
    initialDocumentTheme: 'light',
  });

  const { pagination } = useDocxPagination(editor);
  const { thumbnails } = useDocxPageThumbnails(editor, {
    resolution: 136,
    disabled: !thumbnailsOpen,
  });

  const loadSource = useCallback(
    async (force = false) => {
      if (!source) return;
      if (!force && lastLoadedSourceRef.current === source) return;

      const seq = ++loadSeqRef.current;
      setLoadError(null);

      try {
        let targetFile: File;
        if (source instanceof File) {
          targetFile = source;
        } else if (source instanceof Blob) {
          targetFile = new File([source], fileName, {
            type: source.type || DOCX_MIME,
          });
        } else if (source instanceof ArrayBuffer) {
          targetFile = new File([source], fileName, { type: DOCX_MIME });
        } else if (typeof source === 'string') {
          const response = await fetch(source);
          if (!response.ok) {
            throw new Error(`Belge yüklenemedi (${response.status})`);
          }
          const blob = await response.blob();
          targetFile = new File([blob], fileName, {
            type: blob.type || DOCX_MIME,
          });
        } else {
          throw new Error('Geçersiz belge veri formatı.');
        }

        if (seq !== loadSeqRef.current) return;

        await editor.importDocxFile(targetFile);
        if (seq !== loadSeqRef.current) return;

        // Guarantee paper stays white A4
        editor.setDocumentTheme('light');
        lastLoadedSourceRef.current = source;
      } catch (err: any) {
        if (seq === loadSeqRef.current) {
          console.error('DocxViewer import error:', err);
          setLoadError(err?.message || 'Word belgesi önizlenirken bir hata oluştu.');
        }
      }
    },
    [editor, fileName, source]
  );

  useEffect(() => {
    void loadSource();
  }, [loadSource]);

  // Preserve scroll offset across keep-alive tab switches
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    if (isActive && savedScrollTopRef.current > 0) {
      requestAnimationFrame(() => {
        if (viewportRef.current) {
          viewportRef.current.scrollTop = savedScrollTopRef.current;
        }
      });
    }
  }, [isActive]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const jumpToPage = useCallback((zeroBasedIndex: number) => {
    const container = viewportRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(totalPages - 1, zeroBasedIndex));
    const pageEl = container.querySelector(
      `[data-page-index="${clamped}"]`
    ) as HTMLElement | null;
    if (pageEl) {
      pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [totalPages]);

  const effectiveTotalPages = Math.max(1, totalPages, pagination.totalPages || 1);
  const currentPage = Math.max(1, Math.min(effectiveTotalPages, pagination.currentPage || 1));
  const combinedError = loadError || editor.importError?.message || null;

  return (
    <div
      className={`flex flex-col bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 overflow-hidden ${
        isFullscreen
          ? 'fixed inset-0 z-[100] h-[100dvh] w-full rounded-none border-none'
          : `rounded-lg w-full ${className}`
      }`}
    >
      {/* Extend UI Toolbar */}
      <div
        role="toolbar"
        aria-label="Belge Önizleme Araç Çubuğu"
        className="h-10 px-2.5 sm:px-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-900/90 flex items-center justify-between gap-2 shrink-0 select-none"
      >
        {/* Left: Thumbnails Toggle + File Name */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setThumbnailsOpen((prev) => !prev)}
            title="Sayfa Küçük Önizlemeleri"
            aria-label="Sayfa Küçük Önizlemeleri"
            aria-pressed={thumbnailsOpen}
            className={`inline-flex items-center justify-center w-7 h-7 rounded-md border text-xs transition-colors cursor-pointer shrink-0 ${
              thumbnailsOpen
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>

          <div className="hidden xs:flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-zinc-700 dark:text-zinc-300 min-w-0 max-w-[160px] sm:max-w-[240px]">
            <FileText className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
            <span className="font-medium truncate">{fileName}</span>
          </div>
        </div>

        {/* Center: Pagination */}
        <div className="flex items-center gap-1 text-xs tabular-nums">
          <button
            type="button"
            onClick={() => jumpToPage(currentPage - 2)}
            disabled={currentPage <= 1}
            aria-label="Önceki Sayfa"
            className="w-6 h-6 inline-flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
            <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">{currentPage}</strong> / {effectiveTotalPages}
          </span>
          <button
            type="button"
            onClick={() => jumpToPage(currentPage)}
            disabled={currentPage >= effectiveTotalPages}
            aria-label="Sonraki Sayfa"
            className="w-6 h-6 inline-flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Zoom + Custom Actions + Download + Fullscreen */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => setZoomLevel(Math.max(40, Math.round(resolvedZoomPct - 15)))}
              aria-label="Küçült"
              title="Küçült"
              className="w-6 h-6 inline-flex items-center justify-center rounded text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(zoomLevel === 'fit-width' ? 100 : 'fit-width')}
              title="Genişliğe Sığdır / %100"
              className="px-1.5 h-6 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded cursor-pointer tabular-nums min-w-[44px] text-center transition-colors"
            >
              {zoomLevel === 'fit-width' ? 'Sığdır' : `%${Math.round(resolvedZoomPct)}`}
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(Math.min(200, Math.round(resolvedZoomPct + 15)))}
              aria-label="Büyüt"
              title="Büyüt"
              className="w-6 h-6 inline-flex items-center justify-center rounded text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {toolbarActions}

          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              title="Word Belgesini İndir (.docx)"
              aria-label="Word Belgesini İndir (.docx)"
              className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran'}
            aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
            className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Content Area: Optional Thumbnails Rail + Real White A4 Viewer Canvas */}
      <div
        className={`relative flex w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${
          isFullscreen ? 'flex-1 min-h-0' : 'h-[70vh] min-h-[480px]'
        }`}
      >
        {/* Collapsible Page Thumbnails Rail */}
        {thumbnailsOpen && !combinedError && (
          <aside
            aria-label="Sayfa Önizlemeleri"
            className="w-36 sm:w-44 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-y-auto p-2.5 space-y-2.5"
          >
            {thumbnails.map((thumb) => {
              const isCurrent = thumb.pageNumber === currentPage;
              return (
                <button
                  key={thumb.pageIndex}
                  type="button"
                  onClick={() => jumpToPage(thumb.pageIndex)}
                  className={`w-full flex flex-col items-center gap-1 p-1.5 rounded-md border transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-zinc-900 bg-white dark:border-zinc-200 dark:bg-zinc-900 shadow-xs'
                      : 'border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-white/70 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="w-full bg-white border border-zinc-200 rounded-xs overflow-hidden flex items-center justify-center shadow-2xs">
                    <canvas
                      ref={thumb.canvasRef}
                      className="max-w-full h-auto block"
                    />
                  </div>
                  <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {thumb.pageNumber}
                  </span>
                </button>
              );
            })}
          </aside>
        )}

        {/* Document Page Canvas Viewport */}
        <div
          ref={viewportRef}
          onScroll={() => {
            if (isActive && viewportRef.current) {
              savedScrollTopRef.current = viewportRef.current.scrollTop;
            }
          }}
          className="relative flex-1 min-w-0 h-full overflow-auto"
        >
          {combinedError ? (
            <div className="h-full flex items-center justify-center p-6">
              <div className="max-w-sm bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 text-center space-y-3 shadow-xs">
                <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 mx-auto" />
                <div className="space-y-1">
                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                    Belge Önizlenemedi
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {combinedError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadSource(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tekrar Dene</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {editor.isImporting && (
                <div className="absolute inset-0 z-20 bg-zinc-100/80 dark:bg-zinc-900/80 backdrop-blur-[1px] flex flex-col items-center justify-center p-6 gap-2.5">
                  <div className="w-6 h-6 border-2 border-zinc-900 dark:border-zinc-100 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Belge hazırlanıyor...
                  </span>
                </div>
              )}

              <DocxEditorViewer
                editor={editor}
                mode="read-only"
                zoom={zoomLevel}
                onZoomChange={(state) => setResolvedZoomPct(state.resolvedZoom)}
                onPageCountChange={(count) => setTotalPages(count)}
                showTrackedChanges={false}
                pageBackgroundColor="#ffffff"
                pageGapBackgroundColor="transparent"
                pageVirtualization={{
                  enabled: true,
                  overscan: 2,
                  scrollElement: viewportRef.current,
                }}
                className="w-full min-h-full"
                loadingState={
                  <div className="flex items-center justify-center py-12 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Sayfalar hazırlanıyor...
                  </div>
                }
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
