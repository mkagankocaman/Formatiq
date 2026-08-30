import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as docx from 'docx-preview';
import { DocumentNameModal, ViewerToolbar, ViewerPagesWrapper } from './components';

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
  fileName = 'Tez_Belgesi.docx',
  className = '',
  onDownloadDocx,
  onClose,
  isActive = true,
  autoStart = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const previewHostRef = useRef<HTMLDivElement>(null);
  const renderSeqRef = useRef(0);
  const lastRenderedSourceRef = useRef<File | Blob | string | ArrayBuffer | null>(null);

  const [isStarted, setIsStarted] = useState(autoStart);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [userZoomMultiplier, setUserZoomMultiplier] = useState(1);
  const [autoFitScale, setAutoFitScale] = useState(1);
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);

  // Auto-fit calculation based on container clientWidth
  const updateAutoFitScale = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const availableWidth = el.clientWidth;
    if (availableWidth <= 0) return; // Skip calculation if tab is hidden (width is 0)

    const standardPageWidth = 794; // approx A4 width in px at 96 DPI

    if (availableWidth < standardPageWidth + 48) {
      const calculated = Math.max(0.35, Math.min(1.0, (availableWidth - 32) / standardPageWidth));
      setAutoFitScale(calculated);
    } else {
      setAutoFitScale(1.0);
    }
  }, []);

  // ResizeObserver for reliable dimension tracking across tabs and fullscreen
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    updateAutoFitScale();

    const resizeObserver = new ResizeObserver(() => {
      updateAutoFitScale();
    });

    resizeObserver.observe(el);

    const handleWindowResize = () => updateAutoFitScale();
    window.addEventListener('resize', handleWindowResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [updateAutoFitScale, isFullscreen, isActive, isStarted]);

  // Fullscreen ESC handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Render docx-preview with smart caching, async micro-task yielding, and style isolation
  const renderDocx = useCallback(async (force = false) => {
    const host = previewHostRef.current;
    if (!host || !fileOrUrlOrBuffer || !isActive || !isStarted) return;

    // Cache check: If source hasn't changed and DOM has rendered content, avoid costly re-render
    const isSameSource = lastRenderedSourceRef.current === fileOrUrlOrBuffer;
    const hasRenderedContent = host.children.length > 0;

    if (!force && isSameSource && hasRenderedContent) {
      // Just recalculate scale, don't re-render
      requestAnimationFrame(() => updateAutoFitScale());
      return;
    }

    const currentSeq = ++renderSeqRef.current;
    setLoading(true);
    setError(null);
    host.innerHTML = '';

    // Yield to browser event loop to let loading spinner render at 60 FPS before heavy OpenXML parse
    await new Promise((resolve) => setTimeout(resolve, 60));
    if (currentSeq !== renderSeqRef.current) return;

    try {
      let arrayBuffer: ArrayBuffer;

      if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
        arrayBuffer = fileOrUrlOrBuffer;
      } else if (fileOrUrlOrBuffer instanceof Blob || fileOrUrlOrBuffer instanceof File) {
        arrayBuffer = await fileOrUrlOrBuffer.arrayBuffer();
      } else if (typeof fileOrUrlOrBuffer === 'string') {
        const response = await fetch(fileOrUrlOrBuffer);
        if (!response.ok) {
          throw new Error(`Belge indirilemedi (${response.status})`);
        }
        arrayBuffer = await response.arrayBuffer();
      } else {
        throw new Error('Geçersiz belge veri formatı.');
      }

      if (currentSeq !== renderSeqRef.current) return;

      // Pass host as styleContainer (3rd argument) to isolate document styles and prevent <head> pollution
      await docx.renderAsync(arrayBuffer, host, host, {
        className: 'docx-page-rendered',
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        experimental: false,
        useBase64URL: true
      });

      if (currentSeq === renderSeqRef.current) {
        lastRenderedSourceRef.current = fileOrUrlOrBuffer;
        requestAnimationFrame(() => updateAutoFitScale());
      }
    } catch (err: any) {
      if (currentSeq === renderSeqRef.current) {
        console.error('Docx preview render error:', err);
        setError(err?.message || 'Word belgesi önizlenirken bir hata oluştu.');
      }
    } finally {
      if (currentSeq === renderSeqRef.current) {
        setLoading(false);
      }
    }
  }, [fileOrUrlOrBuffer, isActive, isStarted, updateAutoFitScale]);

  useEffect(() => {
    if (isStarted) {
      renderDocx();
    }
  }, [renderDocx, isStarted]);

  const effectiveScale = Math.round(autoFitScale * userZoomMultiplier * 100) / 100;

  const handleZoomIn = () => {
    setUserZoomMultiplier((prev) => Math.min(2.5, Math.round((prev + 0.15) * 100) / 100));
  };

  const handleZoomOut = () => {
    setUserZoomMultiplier((prev) => Math.max(0.4, Math.round((prev - 0.15) * 100) / 100));
  };

  const handleResetZoom = () => {
    setUserZoomMultiplier(1);
    updateAutoFitScale();
  };

  const handleToggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
    requestAnimationFrame(() => {
      updateAutoFitScale();
    });
  };

  const handleStart = () => {
    setIsStarted(true);
  };

  const handleStop = () => {
    setIsStarted(false);
    setIsFullscreen(false);
    lastRenderedSourceRef.current = null;
    if (previewHostRef.current) {
      previewHostRef.current.innerHTML = '';
    }
  };

  return (
    <div
      className={`bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl overflow-hidden shadow-xs flex flex-col transition-all duration-150 ${
        isFullscreen
          ? 'fixed inset-0 z-[100] rounded-none border-none shadow-2xl h-screen w-screen bg-slate-900'
          : className
      }`}
    >
      <ViewerToolbar
        fileName={fileName}
        effectiveScale={effectiveScale}
        isFullscreen={isFullscreen}
        isStarted={isStarted}
        onOpenNameModal={() => setIsNameModalOpen(true)}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onToggleFullscreen={handleToggleFullscreen}
        onDownloadDocx={onDownloadDocx}
        onStopPreview={handleStop}
        onClose={isFullscreen ? () => setIsFullscreen(false) : onClose}
      />

      <ViewerPagesWrapper
        containerRef={containerRef}
        previewHostRef={previewHostRef}
        loading={loading}
        error={error}
        effectiveScale={effectiveScale}
        isFullscreen={isFullscreen}
        isStarted={isStarted}
        fileName={fileName}
        onStartPreview={handleStart}
        onRetry={() => renderDocx(true)}
      />

      <DocumentNameModal
        isOpen={isNameModalOpen}
        onClose={() => setIsNameModalOpen(false)}
        fileName={fileName}
      />
    </div>
  );
};
