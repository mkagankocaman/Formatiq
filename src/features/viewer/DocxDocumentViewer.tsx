import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'motion/react';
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
  const abortControllerRef = useRef<AbortController | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const [isStarted, setIsStarted] = useState(autoStart);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [userZoomMultiplier, setUserZoomMultiplier] = useState(1);
  const [autoFitScale, setAutoFitScale] = useState(1);
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);

  // Large document metrics & Progressive state
  const [fileSizeMB, setFileSizeMB] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [renderProgress, setRenderProgress] = useState<{ current: number; total: number } | null>(null);

  const lastWidthRef = useRef<number>(0);

  // Calculate file size synchronously if File, Blob or ArrayBuffer
  useEffect(() => {
    if (fileOrUrlOrBuffer instanceof File || fileOrUrlOrBuffer instanceof Blob) {
      setFileSizeMB(fileOrUrlOrBuffer.size / (1024 * 1024));
    } else if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
      setFileSizeMB(fileOrUrlOrBuffer.byteLength / (1024 * 1024));
    } else {
      setFileSizeMB(null);
    }
  }, [fileOrUrlOrBuffer]);

  // Auto-fit calculation based on container clientWidth (optimized for mobile 360px-430px up to 4K)
  const updateAutoFitScale = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const availableWidth = el.clientWidth;
    if (availableWidth <= 0) return; // Skip calculation if tab is hidden (width is 0)
    if (Math.abs(availableWidth - lastWidthRef.current) < 4) return;
    lastWidthRef.current = availableWidth;

    const standardPageWidth = 794; // approx A4 width in px at 96 DPI
    const isMobile = availableWidth < 640;
    const horizontalMargin = isMobile ? 16 : 48;

    if (availableWidth < standardPageWidth + horizontalMargin) {
      const availableContentWidth = availableWidth - (isMobile ? 16 : 32);
      const calculated = Math.max(0.25, Math.min(1.0, availableContentWidth / standardPageWidth));
      setAutoFitScale(calculated);
    } else {
      setAutoFitScale(1.0);
    }
  }, []);

  // ResizeObserver for reliable dimension tracking across tabs and fullscreen
  useEffect(() => {
    if (!isActive || !isStarted) return;
    const el = containerRef.current;
    if (!el) return;

    requestAnimationFrame(() => {
      updateAutoFitScale();
    });

    const resizeObserver = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        updateAutoFitScale();
      });
    });

    resizeObserver.observe(el);

    const handleWindowResize = () => {
      requestAnimationFrame(() => {
        updateAutoFitScale();
      });
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [updateAutoFitScale, isFullscreen, isActive, isStarted]);

  // Fullscreen ESC handler & Body Scroll Lock for Mobile
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    if (isFullscreen) {
      const originalBodyOverflow = document.body.style.overflow;
      const originalHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';

      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = originalBodyOverflow;
        document.documentElement.style.overflow = originalHtmlOverflow;
      };
    }

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Universal In-App Pinch-to-Zoom (Touch Gestures & Desktop Trackpad/Ctrl+Wheel in both Normal & Fullscreen)
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isActive || !isStarted) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartDistRef.current = dist;
        pinchStartZoomRef.current = userZoomMultiplier;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
        // Prevent default browser viewport pinch-to-zoom
        if (e.cancelable) {
          e.preventDefault();
        }
        const currentDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (pinchStartDistRef.current > 0) {
          const factor = currentDist / pinchStartDistRef.current;
          const newZoom = Math.max(0.35, Math.min(2.5, Math.round(pinchStartZoomRef.current * factor * 100) / 100));
          setUserZoomMultiplier(newZoom);
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDistRef.current = null;
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        // Prevent browser page zoom from trackpad pinch or Ctrl+Wheel
        if (e.cancelable) {
          e.preventDefault();
        }
        setUserZoomMultiplier((prev) => {
          const delta = -e.deltaY * 0.005;
          return Math.max(0.35, Math.min(2.5, Math.round((prev + delta) * 100) / 100));
        });
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    el.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
      el.removeEventListener('wheel', handleWheel);
    };
  }, [isActive, isStarted, userZoomMultiplier]);

  // Setup IntersectionObserver for real-time page index tracking
  const setupPageObserver = useCallback(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }

    const host = previewHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    const sections = Array.from(host.querySelectorAll('section.docx')) as HTMLElement[];
    if (sections.length === 0) return;

    setTotalPages(sections.length);

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIndex = -1;
        let maxRatio = 0;

        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio > maxRatio) {
            maxRatio = entry.intersectionRatio;
            const idx = sections.indexOf(entry.target as HTMLElement);
            if (idx !== -1) {
              bestIndex = idx + 1;
            }
          }
        });

        if (bestIndex !== -1) {
          setCurrentPage(bestIndex);
        }
      },
      {
        root: container,
        threshold: [0.15, 0.4, 0.7]
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    observerRef.current = observer;
  }, []);

  // Smooth scroll to target page number (1-based index)
  const scrollToPage = useCallback((targetPage: number) => {
    const host = previewHostRef.current;
    if (!host) return;

    const sections = host.querySelectorAll('section.docx');
    if (sections.length === 0) return;

    const clamped = Math.max(1, Math.min(sections.length, targetPage));
    const targetEl = sections[clamped - 1];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setCurrentPage(clamped);
    }
  }, []);

  const handlePrevPage = useCallback(() => {
    scrollToPage(currentPage - 1);
  }, [currentPage, scrollToPage]);

  const handleNextPage = useCallback(() => {
    scrollToPage(currentPage + 1);
  }, [currentPage, scrollToPage]);

  // Zoom control handlers
  const handleZoomIn = useCallback(() => {
    setUserZoomMultiplier((prev) => Math.min(2.5, Math.round((prev + 0.15) * 100) / 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    setUserZoomMultiplier((prev) => Math.max(0.4, Math.round((prev - 0.15) * 100) / 100));
  }, []);

  const handleResetZoom = useCallback(() => {
    setUserZoomMultiplier(1);
    updateAutoFitScale();
  }, [updateAutoFitScale]);

  const handleToggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
    requestAnimationFrame(() => {
      updateAutoFitScale();
    });
  }, [updateAutoFitScale]);

  // Comprehensive Keyboard Shortcuts: Zoom, Page Navigation, and Fullscreen
  useEffect(() => {
    if (!isActive || !isStarted) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      // Skip shortcuts if user is typing inside an input or textarea
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      // Zoom In: Ctrl/Cmd + Plus or Equal
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        handleZoomIn();
        return;
      }

      // Zoom Out: Ctrl/Cmd + Minus
      if ((e.ctrlKey || e.metaKey) && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        handleZoomOut();
        return;
      }

      // Zoom Reset: Ctrl/Cmd + 0
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        handleResetZoom();
        return;
      }

      // Fullscreen Toggle: F11
      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }

      // Home: First Page
      if (e.key === 'Home') {
        e.preventDefault();
        scrollToPage(1);
        return;
      }

      // End: Last Page
      if (e.key === 'End') {
        e.preventDefault();
        scrollToPage(totalPages);
        return;
      }

      // PageUp: Previous Page
      if (e.key === 'PageUp') {
        e.preventDefault();
        handlePrevPage();
        return;
      }

      // PageDown: Next Page
      if (e.key === 'PageDown') {
        e.preventDefault();
        handleNextPage();
        return;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [
    isActive,
    isStarted,
    totalPages,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    handleToggleFullscreen,
    scrollToPage,
    handlePrevPage,
    handleNextPage
  ]);

  // Render docx-preview with Progressive Batch DOM Transfer & Detached DOM
  const renderDocx = useCallback(async (force = false) => {
    const host = previewHostRef.current;
    if (!host || !fileOrUrlOrBuffer || !isActive || !isStarted) return;

    // Cache check: If source hasn't changed and DOM has rendered content, avoid costly re-render
    const isSameSource = lastRenderedSourceRef.current === fileOrUrlOrBuffer;
    const hasRenderedContent = host.children.length > 0;

    if (!force && isSameSource && hasRenderedContent) {
      requestAnimationFrame(() => updateAutoFitScale());
      return;
    }

    // Cancel any ongoing fetch operation
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const currentSeq = ++renderSeqRef.current;
    setLoading(true);
    setError(null);
    setRenderProgress(null);

    // Yield to browser event loop to let GPU compositor start spinner animation
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (currentSeq !== renderSeqRef.current) return;

    try {
      let arrayBuffer: ArrayBuffer;

      if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
        arrayBuffer = fileOrUrlOrBuffer;
      } else if (fileOrUrlOrBuffer instanceof Blob || fileOrUrlOrBuffer instanceof File) {
        arrayBuffer = await fileOrUrlOrBuffer.arrayBuffer();
      } else if (typeof fileOrUrlOrBuffer === 'string') {
        const response = await fetch(fileOrUrlOrBuffer, { signal: abortController.signal });
        if (!response.ok) {
          throw new Error(`Belge indirilemedi (${response.status})`);
        }
        arrayBuffer = await response.arrayBuffer();
        setFileSizeMB(arrayBuffer.byteLength / (1024 * 1024));
      } else {
        throw new Error('Geçersiz belge veri formatı.');
      }

      if (currentSeq !== renderSeqRef.current) return;

      // Render into a detached in-memory DOM container (0 reflow on live DOM tree)
      const detachedHost = document.createElement('div');
      detachedHost.className = 'w-full flex flex-col items-center space-y-6';

      await docx.renderAsync(arrayBuffer, detachedHost, detachedHost, {
        className: 'docx-page-rendered',
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        experimental: false,
        useBase64URL: true
      });

      if (currentSeq !== renderSeqRef.current) return;
      if (!isActive || !isStarted) return;

      // Count pages
      const totalPagesDetected = detachedHost.querySelectorAll('section.docx').length || detachedHost.children.length || 1;
      setTotalPages(totalPagesDetected);
      setCurrentPage(1);

      // Progressive Rendering: Transfer initial batch instantly so user sees pages right away
      host.innerHTML = '';
      const initialBatch = Math.min(5, detachedHost.children.length);
      for (let i = 0; i < initialBatch; i++) {
        if (detachedHost.firstChild) {
          host.appendChild(detachedHost.firstChild);
        }
      }

      // If remaining pages exist, transfer in chunks via requestIdleCallback / setTimeout
      if (detachedHost.children.length > 0) {
        setRenderProgress({ current: initialBatch, total: totalPagesDetected });

        const appendRemainingPages = () => {
          if (currentSeq !== renderSeqRef.current || !previewHostRef.current) return;

          const batchSize = 10;
          let added = 0;
          while (detachedHost.firstChild && added < batchSize) {
            previewHostRef.current.appendChild(detachedHost.firstChild);
            added++;
          }

          const currentSectionsCount = previewHostRef.current.querySelectorAll('section.docx').length;
          setRenderProgress({ current: Math.min(currentSectionsCount, totalPagesDetected), total: totalPagesDetected });

          if (detachedHost.firstChild) {
            if (typeof requestIdleCallback !== 'undefined') {
              requestIdleCallback(() => appendRemainingPages(), { timeout: 100 });
            } else {
              setTimeout(appendRemainingPages, 16);
            }
          } else {
            // Done loading all pages
            setRenderProgress(null);
            setupPageObserver();
            requestAnimationFrame(() => updateAutoFitScale());
          }
        };

        if (typeof requestIdleCallback !== 'undefined') {
          requestIdleCallback(() => appendRemainingPages(), { timeout: 100 });
        } else {
          setTimeout(appendRemainingPages, 16);
        }
      } else {
        setRenderProgress(null);
        setupPageObserver();
        requestAnimationFrame(() => updateAutoFitScale());
      }

      lastRenderedSourceRef.current = fileOrUrlOrBuffer;
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (currentSeq === renderSeqRef.current) {
        console.error('Docx preview render error:', err);
        setError(err?.message || 'Word belgesi önizlenirken bir hata oluştu.');
      }
    } finally {
      if (currentSeq === renderSeqRef.current) {
        setLoading(false);
      }
    }
  }, [fileOrUrlOrBuffer, isStarted, isActive, updateAutoFitScale, setupPageObserver]);

  useEffect(() => {
    if (isStarted) {
      renderDocx();
    }
  }, [renderDocx, isStarted]);

  // Clean up observer and ongoing fetch on unmount
  useEffect(() => {
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const effectiveScale = Math.round(autoFitScale * userZoomMultiplier * 100) / 100;

  const handleStart = () => {
    setIsStarted(true);
  };

  const handleStop = () => {
    setIsStarted(false);
    setIsFullscreen(false);
    lastRenderedSourceRef.current = null;
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (previewHostRef.current) {
      previewHostRef.current.innerHTML = '';
    }
    setCurrentPage(1);
    setTotalPages(1);
    setRenderProgress(null);
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${className}`}
    >
      <motion.div
        animate={
          isFullscreen
            ? {
                scale: [0.94, 1],
                opacity: [0.85, 1]
              }
            : {
                scale: [0.98, 1],
                opacity: [0.9, 1]
              }
        }
        transition={{
          duration: 0.28,
          ease: [0.16, 1, 0.3, 1]
        }}
        onAnimationComplete={() => {
          updateAutoFitScale();
        }}
        className={`bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 overflow-hidden shadow-xs flex flex-col will-change-transform ${
          isFullscreen
            ? 'fixed inset-0 z-[100] rounded-none border-none shadow-2xl h-[100dvh] w-full max-w-none bg-slate-900'
            : 'rounded-2xl w-full h-full'
        }`}
      >
        <ViewerToolbar
          fileName={fileName}
          effectiveScale={effectiveScale}
          isFullscreen={isFullscreen}
          isStarted={isStarted}
          fileSizeMB={fileSizeMB}
          currentPage={currentPage}
          totalPages={totalPages}
          renderProgress={renderProgress}
          onOpenNameModal={() => setIsNameModalOpen(true)}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onToggleFullscreen={handleToggleFullscreen}
          onDownloadDocx={onDownloadDocx}
          onStartPreview={handleStart}
          onStopPreview={handleStop}
          onPrevPage={handlePrevPage}
          onNextPage={handleNextPage}
          onGoToPage={scrollToPage}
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
          fileSizeMB={fileSizeMB}
          renderProgress={renderProgress}
          onStartPreview={handleStart}
          onRetry={() => renderDocx(true)}
        />

        <DocumentNameModal
          isOpen={isNameModalOpen}
          onClose={() => setIsNameModalOpen(false)}
          fileName={fileName}
        />
      </motion.div>
    </div>
  );
};

