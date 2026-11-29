import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { DocumentRules, AuditIssue } from '../../types/document';
import { SimulatorToolbar, SimulatedPaper, SimulatorSpecsSummary } from './components';

export interface PageLayoutSimulatorProps {
  rules?: DocumentRules | null;
  marginLeftMm?: number;
  marginRightMm?: number;
  marginTopMm?: number;
  marginBottomMm?: number;
  fontFamily?: string;
  fontSizePt?: number | '';
  lineSpacing?: number | '';
  issues?: AuditIssue[];
  hasFile?: boolean;
}

export const PageLayoutSimulator: React.FC<PageLayoutSimulatorProps> = ({
  rules,
  marginLeftMm = 30.0,
  marginRightMm = 25.0,
  marginTopMm = 30.0,
  marginBottomMm = 25.0,
  fontFamily = 'Times New Roman',
  fontSizePt = 12.0,
  lineSpacing = 1.5,
  issues = [],
  hasFile = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [userZoomMultiplier, setUserZoomMultiplier] = useState(1);
  const [autoFitScale, setAutoFitScale] = useState(0.9);

  const updateAutoFitScale = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const availableWidth = el.clientWidth;
    if (availableWidth <= 0) return;

    const baseWidth = 420;

    if (availableWidth < baseWidth + 48) {
      const calculated = Math.max(0.45, Math.min(1.0, (availableWidth - 32) / baseWidth));
      setAutoFitScale(calculated);
    } else {
      setAutoFitScale(0.9);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    updateAutoFitScale();

    const resizeObserver = new ResizeObserver(() => {
      updateAutoFitScale();
    });

    resizeObserver.observe(el);

    const handleResize = () => updateAutoFitScale();
    window.addEventListener('resize', handleResize);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [updateAutoFitScale, isFullscreen]);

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

  const effectiveScale = Math.round(autoFitScale * userZoomMultiplier * 100) / 100;

  const handleZoomIn = () => {
    setUserZoomMultiplier((prev) => Math.min(2.0, Math.round((prev + 0.15) * 100) / 100));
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

  const simulatorContent = (
    <div className="space-y-4 w-full">
      <SimulatorToolbar
        scale={effectiveScale}
        isFullscreen={isFullscreen}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {/* Scaled Interactive Canvas Area */}
      <div
        ref={containerRef}
        className="w-full bg-slate-100 dark:bg-slate-950/80 rounded-xl p-4 sm:p-8 flex items-center justify-center overflow-x-auto min-h-[460px]"
      >
        <SimulatedPaper
          rules={rules}
          marginLeftMm={marginLeftMm}
          marginRightMm={marginRightMm}
          marginTopMm={marginTopMm}
          marginBottomMm={marginBottomMm}
          fontFamily={fontFamily}
          fontSizePt={fontSizePt}
          lineSpacing={lineSpacing}
          issues={issues}
          hasFile={hasFile}
          scale={effectiveScale}
        />
      </div>

      {/* Specs Summary Grid */}
      <SimulatorSpecsSummary
        rules={rules}
        marginLeftMm={marginLeftMm}
        marginRightMm={marginRightMm}
        marginTopMm={marginTopMm}
        marginBottomMm={marginBottomMm}
        fontFamily={fontFamily}
        fontSizePt={fontSizePt}
        lineSpacing={lineSpacing}
      />
    </div>
  );

  if (isFullscreen && typeof document !== 'undefined') {
    return createPortal(
      <AnimatePresence>
        <motion.div
          key="simulator-fullscreen-portal"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] bg-white dark:bg-[#0f172a] p-3 sm:p-6 overflow-y-auto h-[100dvh] w-full max-w-none text-slate-800 dark:text-slate-100 will-change-transform"
        >
          <div className="max-w-7xl mx-auto h-full flex flex-col justify-start">
            {simulatorContent}
          </div>
        </motion.div>
      </AnimatePresence>,
      document.body
    );
  }

  return (
    <div className="w-full">
      {simulatorContent}
    </div>
  );
};
