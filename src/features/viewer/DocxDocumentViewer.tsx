import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import * as docx from 'docx-preview';
import { DocumentNameModal, ViewerToolbar, ViewerPagesWrapper } from './components';

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  onClose?: () => void;
  isActive?: boolean;
}

export const DocxDocumentViewer: React.FC<DocxDocumentViewerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Tez_Belgesi.docx',
  className = '',
  onDownloadDocx,
  onClose,
  isActive = true
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const previewHostRef = useRef<HTMLDivElement>(null);
  const renderSeqRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [userZoomMultiplier, setUserZoomMultiplier] = useState(1);
  const [autoFitScale, setAutoFitScale] = useState(1);
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);

  // Auto-fit calculation
  const updateAutoFitScale = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const availableWidth = el.clientWidth;
    const standardPageWidth = 794; // approx A4 width in px at 96 DPI

    if (availableWidth < standardPageWidth + 48) {
      const calculated = Math.max(0.35, Math.min(1.0, (availableWidth - 32) / standardPageWidth));
      setAutoFitScale(calculated);
    } else {
      setAutoFitScale(1.0);
    }
  }, []);

  useEffect(() => {
    updateAutoFitScale();
    const handleResize = () => updateAutoFitScale();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [updateAutoFitScale, isFullscreen]);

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

  // Render docx-preview
  const renderDocx = useCallback(async () => {
    const currentSeq = ++renderSeqRef.current;
    const host = previewHostRef.current;
    if (!host || !fileOrUrlOrBuffer || !isActive) return;

    setLoading(true);
    setError(null);
    host.innerHTML = '';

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

      await docx.renderAsync(arrayBuffer, host, undefined, {
        className: 'docx-page-rendered',
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        experimental: true,
        useBase64URL: true
      });

      if (currentSeq === renderSeqRef.current) {
        updateAutoFitScale();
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
  }, [fileOrUrlOrBuffer, isActive, updateAutoFitScale]);

  useEffect(() => {
    renderDocx();
  }, [renderDocx]);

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

  const viewerContent = (
    <div
      className={`bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl overflow-hidden shadow-xs flex flex-col ${
        isFullscreen
          ? 'fixed inset-0 z-[90] rounded-none border-none shadow-2xl h-screen w-screen'
          : className
      }`}
    >
      <ViewerToolbar
        fileName={fileName}
        effectiveScale={effectiveScale}
        isFullscreen={isFullscreen}
        onOpenNameModal={() => setIsNameModalOpen(true)}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onToggleFullscreen={() => setIsFullscreen(!isFullscreen)}
        onDownloadDocx={onDownloadDocx}
        onClose={isFullscreen ? () => setIsFullscreen(false) : onClose}
      />

      <ViewerPagesWrapper
        containerRef={containerRef}
        previewHostRef={previewHostRef}
        loading={loading}
        error={error}
        effectiveScale={effectiveScale}
        isFullscreen={isFullscreen}
        onRetry={renderDocx}
      />

      <DocumentNameModal
        isOpen={isNameModalOpen}
        onClose={() => setIsNameModalOpen(false)}
        fileName={fileName}
      />
    </div>
  );

  if (isFullscreen && typeof document !== 'undefined') {
    return createPortal(viewerContent, document.body);
  }

  return viewerContent;
};
