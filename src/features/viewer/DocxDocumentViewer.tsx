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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const previewHostRef = useRef<HTMLDivElement>(null);
  const renderSeqRef = useRef(0);
  const lastRenderedSourceRef = useRef<File | Blob | string | ArrayBuffer | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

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

  // Auto-fit calculation based on wrapper clientWidth (optimized for mobile 360px-430px up to 4K)
  const updateAutoFitScale = useCallback(() => {
    const el = wrapperRef.current;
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
    const el = wrapperRef.current;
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
    const el = wrapperRef.current;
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

  // Real-time active reading page index calculation on scroll
  const handleContainerScroll = useCallback(() => {
    const scrollContainer = scrollContainerRef.current;
    const host = previewHostRef.current;
    if (!scrollContainer || !host) return;

    const sections = host.querySelectorAll('section.docx');
    if (sections.length === 0) return;

    const containerRect = scrollContainer.getBoundingClientRect();
    const triggerY = containerRect.top + 120;

    let activeIndex = 0;
    for (let i = 0; i < sections.length; i++) {
      const rect = sections[i].getBoundingClientRect();
      if (rect.top <= triggerY) {
        activeIndex = i;
      } else {
        break;
      }
    }
    setCurrentPage(activeIndex + 1);
  }, []);

  // Smooth scroll to target page number using exact delta scroll calculation
  const scrollToPage = useCallback((targetPage: number) => {
    const host = previewHostRef.current;
    const scrollContainer = scrollContainerRef.current;
    if (!host || !scrollContainer) return;

    const sections = host.querySelectorAll('section.docx');
    if (sections.length === 0) return;

    const clamped = Math.max(1, Math.min(sections.length, targetPage));
    const targetEl = sections[clamped - 1] as HTMLElement;
    if (targetEl) {
      const targetRect = targetEl.getBoundingClientRect();
      const containerRect = scrollContainer.getBoundingClientRect();
      const delta = targetRect.top - containerRect.top;
      const targetScrollTop = scrollContainer.scrollTop + delta - 20;

      scrollContainer.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth'
      });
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
        useBase64URL: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true
      });

      if (currentSeq !== renderSeqRef.current) return;
      if (!isActive || !isStarted) return;

      // Atomic swap to live DOM host in a single frame
      host.innerHTML = '';
      while (detachedHost.firstChild) {
        host.appendChild(detachedHost.firstChild);
      }

      // Live DOM page count detection
      const sections = host.querySelectorAll('section.docx');
      const detectedPages = sections.length > 0 ? sections.length : 1;
      setTotalPages(detectedPages);
      setCurrentPage(1);
      setRenderProgress(null);

      lastRenderedSourceRef.current = fileOrUrlOrBuffer;
      requestAnimationFrame(() => updateAutoFitScale());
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
  }, [fileOrUrlOrBuffer, isStarted, isActive, updateAutoFitScale]);

  useEffect(() => {
    if (isStarted) {
      renderDocx();
    }
  }, [renderDocx, isStarted]);

  // Clean up ongoing fetch on unmount
  useEffect(() => {
    return () => {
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
    if (previewHostRef.current) {
      previewHostRef.current.innerHTML = '';
    }
    setCurrentPage(1);
    setTotalPages(1);
    setRenderProgress(null);
  };

  return (
    <div
      ref={wrapperRef}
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
          containerRef={scrollContainerRef}
          onScroll={handleContainerScroll}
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

