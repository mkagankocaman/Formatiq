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

  const [isStarted, setIsStarted] = useState(autoStart);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [userZoomMultiplier, setUserZoomMultiplier] = useState(1);
  const [autoFitScale, setAutoFitScale] = useState(1);
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);

  const lastWidthRef = useRef<number>(0);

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

  // ResizeObserver for reliable dimension tracking across tabs and fullscreen with inactivity suspension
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

  // Fullscreen In-App Pinch-to-Zoom (Touch Gesture & Desktop Trackpad Wheel)
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isFullscreen) return;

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
  }, [isFullscreen, userZoomMultiplier]);

  // Render docx-preview using Detached Offscreen DOM to eliminate layout thrashing and prevent tab freeze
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
        const response = await fetch(fileOrUrlOrBuffer);
        if (!response.ok) {
          throw new Error(`Belge indirilemedi (${response.status})`);
        }
        arrayBuffer = await response.arrayBuffer();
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

      // If user switched tabs or stopped preview during parsing, discard safely without freezing UI
      if (currentSeq !== renderSeqRef.current) return;
      if (!isActive || !isStarted) return;

      // Atomic swap to live DOM host in a single frame
      host.innerHTML = '';
      while (detachedHost.firstChild) {
        host.appendChild(detachedHost.firstChild);
      }

      lastRenderedSourceRef.current = fileOrUrlOrBuffer;
      requestAnimationFrame(() => updateAutoFitScale());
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
  }, [fileOrUrlOrBuffer, isStarted, updateAutoFitScale]);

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

  const outerWrapperRef = useRef<HTMLDivElement>(null);
  const [placeholderHeight, setPlaceholderHeight] = useState<number | null>(null);

  const handleToggleFullscreen = () => {
    if (!isFullscreen && outerWrapperRef.current) {
      setPlaceholderHeight(outerWrapperRef.current.getBoundingClientRect().height);
    }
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
      ref={outerWrapperRef}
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
          onOpenNameModal={() => setIsNameModalOpen(true)}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onToggleFullscreen={handleToggleFullscreen}
          onDownloadDocx={onDownloadDocx}
          onStartPreview={handleStart}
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
      </motion.div>
    </div>
  );
};
