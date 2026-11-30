import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  FileText,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import {
  DocxEditorViewer,
  useDocxEditor,
  setWasmSource,
  type ViewerZoomLevel,
} from '@extend-ai/react-docx';
import wasmUrl from '@extend-ai/react-docx/docx_wasm_bg.wasm?url';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../../components/ui/Button';

// Configure self-hosted WASM URL cleanly for both dev and Vite production bundles
if (typeof window !== 'undefined' && wasmUrl) {
  try {
    setWasmSource(new URL(wasmUrl, window.location.origin).href);
  } catch {
    setWasmSource(wasmUrl);
  }
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  onClose?: () => void;
  isActive?: boolean;
  autoStart?: boolean;
}

export const DocxDocumentViewer: React.FC<DocxDocumentViewerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Belge.docx',
  className = '',
  onDownloadDocx,
  isActive = true,
}) => {
  const { resolvedTheme } = useTheme();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<ViewerZoomLevel>('fit-width');
  const [resolvedZoomPct, setResolvedZoomPct] = useState<number>(100);
  const [pageCount, setPageCount] = useState<number>(1);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);
  const lastLoadedSourceRef = useRef<File | Blob | string | ArrayBuffer | null>(null);

  const editor = useDocxEditor({
    useWorker: true,
    initialFileName: fileName,
    initialDocumentTheme: resolvedTheme === 'dark' ? 'dark' : 'light',
  });

  // Sync viewer surface theme with application theme
  useEffect(() => {
    editor.setDocumentTheme(resolvedTheme === 'dark' ? 'dark' : 'light');
  }, [editor, resolvedTheme]);

  // Load or reload DOCX file into @extend-ai/react-docx whenever source changes
  const loadDocument = useCallback(
    async (force = false) => {
      if (!fileOrUrlOrBuffer || !isActive) return;
      if (!force && lastLoadedSourceRef.current === fileOrUrlOrBuffer) return;

      const seq = ++loadSeqRef.current;
      setLoadError(null);

      try {
        let targetFile: File;

        if (fileOrUrlOrBuffer instanceof File) {
          targetFile = fileOrUrlOrBuffer;
        } else if (fileOrUrlOrBuffer instanceof Blob) {
          targetFile = new File([fileOrUrlOrBuffer], fileName, {
            type: fileOrUrlOrBuffer.type || DOCX_MIME,
          });
        } else if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
          targetFile = new File([fileOrUrlOrBuffer], fileName, {
            type: DOCX_MIME,
          });
        } else if (typeof fileOrUrlOrBuffer === 'string') {
          const response = await fetch(fileOrUrlOrBuffer);
          if (!response.ok) {
            throw new Error(`Belge indirilemedi (${response.status})`);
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

        lastLoadedSourceRef.current = fileOrUrlOrBuffer;
      } catch (err: any) {
        if (seq === loadSeqRef.current) {
          console.error('react-docx import error:', err);
          setLoadError(err?.message || 'Word belgesi önizlenirken bir hata oluştu.');
        }
      }
    },
    [editor, fileName, fileOrUrlOrBuffer, isActive]
  );

  useEffect(() => {
    void loadDocument();
  }, [loadDocument]);

  // ESC key handler and body scroll lock for fullscreen mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    if (isFullscreen) {
      const prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = prevBodyOverflow;
      };
    }

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const handleZoomIn = () => {
    const next = Math.min(200, Math.round(resolvedZoomPct + 15));
    setZoomLevel(next);
  };

  const handleZoomOut = () => {
    const next = Math.max(40, Math.round(resolvedZoomPct - 15));
    setZoomLevel(next);
  };

  const handleResetZoom = () => {
    setZoomLevel('fit-width');
  };

  const combinedError = loadError || editor.importError?.message || null;
  const totalPages = Math.max(pageCount, editor.totalPages || 1);

  return (
    <div
      className={`bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 overflow-hidden shadow-xs flex flex-col ${
        isFullscreen
          ? 'fixed inset-0 z-[100] rounded-none border-none shadow-2xl h-[100dvh] w-full'
          : `rounded-2xl w-full ${className}`
      }`}
    >
      {/* Araç Çubuğu */}
      <div
        role="toolbar"
        aria-label="Word Belge Önizleme Araç Çubuğu"
        className="px-3 sm:px-4 py-2 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between gap-2 shrink-0 select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-200/60 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700 min-w-0 max-w-[180px] sm:max-w-[260px]">
            <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate">
              {fileName}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            {editor.currentPage || 1} / {totalPages} sayfa
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Yakınlaştırma */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700">
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Küçült"
              title="Küçült"
              className="w-6 h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              title="Genişliğe Sığdır"
              className="px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded cursor-pointer min-w-[38px] text-center tabular-nums"
            >
              {zoomLevel === 'fit-width' ? 'Sığdır' : `%${Math.round(resolvedZoomPct)}`}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Büyüt"
              title="Büyüt"
              className="w-6 h-6 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-white dark:hover:bg-slate-700 cursor-pointer transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {onDownloadDocx && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onDownloadDocx}
              title="Word Belgesini İndir (.docx)"
              aria-label="Word Belgesini İndir (.docx)"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Büyüt'}
            aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Büyüt'}
            className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {/* @extend-ai/react-docx Canlı Önizleme Alanı */}
      <div
        className={`relative w-full overflow-auto bg-slate-100/90 dark:bg-slate-950 ${
          isFullscreen ? 'flex-1 min-h-0' : 'h-[68vh] min-h-[460px]'
        }`}
      >
        {combinedError ? (
          <div className="h-full flex items-center justify-center p-6">
            <div className="max-w-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-2xl p-6 text-center space-y-3 shadow-xs">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <div className="space-y-1">
                <h4 className="font-bold text-rose-800 dark:text-rose-300 text-sm">
                  Belge Önizlenemedi
                </h4>
                <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
                  {combinedError}
                </p>
              </div>
              <Button
                variant="secondary"
                size="xs"
                onClick={() => void loadDocument(true)}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                <span>Tekrar Dene</span>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {editor.isImporting && (
              <div className="absolute inset-0 z-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 space-y-3">
                <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Word belgesi işleniyor...
                </span>
              </div>
            )}

            <DocxEditorViewer
              editor={editor}
              mode="read-only"
              zoom={zoomLevel}
              defaultZoom="fit-width"
              onZoomChange={(state) => setResolvedZoomPct(state.resolvedZoom)}
              onPageCountChange={(count) => setPageCount(count)}
              showTrackedChanges={false}
              pageGapBackgroundColor="transparent"
              className="w-full min-h-full"
              loadingState={
                <div className="flex items-center justify-center py-12 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Sayfalar hazırlanıyor...
                </div>
              }
            />
          </>
        )}
      </div>
    </div>
  );
};
